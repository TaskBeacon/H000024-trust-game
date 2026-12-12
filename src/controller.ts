import { PythonRandom } from "psyflow-web";

export interface PartnerProfile {
  label: string;
  return_ratio: number;
}

export interface PlannedTrustCondition {
  condition: string;
  partner_label: string;
  return_ratio: number;
  condition_id: string;
  trial_index: number;
}

export interface TrustOutcomeRecord {
  condition: string;
  partner_label: string;
  return_ratio: number;
  block_idx: number;
  trial_index: number;
  trusted: boolean;
  timed_out: boolean;
  endowment: number;
  invested: number;
  multiplied_amount: number;
  returned: number;
  earned: number;
  total_earned: number;
}

function uniform(rng: PythonRandom, low: number, high: number): number {
  return low + (high - low) * rng.random();
}

function pythonRound(value: number): number {
  const floor = Math.floor(value);
  const fraction = value - floor;
  if (fraction < 0.5) {
    return floor;
  }
  if (fraction > 0.5) {
    return floor + 1;
  }
  return floor % 2 === 0 ? floor : floor + 1;
}

export class Controller {
  readonly endowment: number;
  readonly transfer_multiplier: number;
  readonly return_noise_ratio: number;
  readonly seed: number;
  readonly enable_logging: boolean;

  private readonly rng: PythonRandom;
  private readonly returns: PythonRandom;
  private readonly profiles: Record<string, PartnerProfile>;
  private history: TrustOutcomeRecord[] = [];
  total_earned = 0;

  constructor(args: {
    partner_profiles: Record<string, Partial<PartnerProfile>>;
    endowment?: number;
    transfer_multiplier?: number;
    return_noise_ratio?: number;
    seed?: number;
    enable_logging?: boolean;
  }) {
    this.endowment = Number(args.endowment ?? 10);
    this.transfer_multiplier = Number(args.transfer_multiplier ?? 3.0);
    this.return_noise_ratio = Number(args.return_noise_ratio ?? 0);
    if (!Number.isInteger(this.endowment) || this.endowment <= 0
        || !Number.isFinite(this.transfer_multiplier) || this.transfer_multiplier <= 0
        || !(this.return_noise_ratio >= 0 && this.return_noise_ratio <= 1)) {
      throw new Error("Invalid endowment, transfer multiplier or return noise");
    }
    this.seed = Number(args.seed ?? 24024);
    this.enable_logging = args.enable_logging !== false;
    this.rng = new PythonRandom(this.seed);
    this.returns = new PythonRandom(this.seed + 1);
    this.profiles = this.build_profiles(args.partner_profiles);
  }

  static from_dict(config: Record<string, unknown>): Controller {
    const raw = config.partner_profiles;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      throw new Error("controller.partner_profiles must be a non-empty mapping");
    }
    return new Controller({
      partner_profiles: raw as Record<string, Partial<PartnerProfile>>,
      endowment: Number(config.endowment),
      transfer_multiplier: Number(config.transfer_multiplier ?? 3.0),
      return_noise_ratio: Number(config.return_noise_ratio ?? 0),
      seed: Number(config.seed ?? 24024),
      enable_logging: Boolean(config.enable_logging ?? true)
    });
  }

  private build_profiles(raw: Record<string, Partial<PartnerProfile>>): Record<string, PartnerProfile> {
    const profiles: Record<string, PartnerProfile> = {};
    for (const [key, value] of Object.entries(raw ?? {})) {
      if (typeof value.label !== "string" || !value.label.trim() ||
          typeof value.return_ratio !== "number" || !(value.return_ratio >= 0 && value.return_ratio <= 1)) {
        throw new Error("Invalid return ratio or partner label for " + key);
      }
      profiles[key] = { label: value.label, return_ratio: value.return_ratio };
    }
    if (Object.keys(profiles).length === 0) {
      throw new Error("controller.partner_profiles must be a non-empty mapping");
    }
    return profiles;
  }

  get_profile(condition: string): PartnerProfile {
    const key = String(condition);
    const profile = this.profiles[key];
    if (!profile) {
      throw new Error(`Unknown condition: ${key}`);
    }
    return profile;
  }

  prepare_block(args: { block_idx: number; n_trials: number; conditions: string[] }): string[] {
    const nTrials = args.n_trials;
    const validConditions = args.conditions;
    if (!validConditions.length || new Set(validConditions).size !== validConditions.length
        || validConditions.length !== Object.keys(this.profiles).length
        || validConditions.some(key => !Object.prototype.hasOwnProperty.call(this.profiles, key))
        || !Number.isInteger(nTrials) || nTrials <= 0 || nTrials % validConditions.length !== 0) {
      throw new Error("Trust blocks need equal counts for each configured profile");
    }

    const scheduled: string[] = [];
    for (let index = 0; index < nTrials; index += 1) {
      scheduled.push(validConditions[index % validConditions.length]);
    }
    this.rng.shuffle(scheduled);

    const planned: PlannedTrustCondition[] = [];
    scheduled.forEach((condition, index) => {
      const trialIndex = index + 1;
      const profile = this.get_profile(condition);
      const conditionId = `${condition}_r${String(Math.round(profile.return_ratio * 100)).padStart(
        2,
        "0"
      )}_t${String(trialIndex).padStart(3, "0")}`;
      planned.push({
        condition,
        partner_label: profile.label,
        return_ratio: profile.return_ratio,
        condition_id: conditionId,
        trial_index: trialIndex
      });
    });

    return planned.map((item) => JSON.stringify(item));
  }

  private sample_return(multiplied_amount: number, ratio: number): number {
    let expected = multiplied_amount * ratio;
    if (this.return_noise_ratio > 0) {
      const noiseSpan = multiplied_amount * this.return_noise_ratio;
      expected += uniform(this.returns, -noiseSpan, noiseSpan);
    }
    const rounded = pythonRound(expected);
    return Math.max(0, Math.min(multiplied_amount, rounded));
  }

  resolve_outcome(args: {
    condition: string;
    block_idx: number;
    trial_index: number;
    trusted: boolean;
    timed_out: boolean;
  }): TrustOutcomeRecord {
    if (args.trusted && args.timed_out) throw new Error("A timeout cannot invest");
    const profile = this.get_profile(args.condition);
    const invested = args.trusted ? this.endowment : 0;
    const multipliedAmount = pythonRound(invested * this.transfer_multiplier);
    const returned = this.sample_return(multipliedAmount, profile.return_ratio);
    const earned = this.endowment - invested + returned;
    this.total_earned += earned;

    const record: TrustOutcomeRecord = {
      condition: String(args.condition),
      partner_label: profile.label,
      return_ratio: profile.return_ratio,
      block_idx: Number(args.block_idx),
      trial_index: Number(args.trial_index),
      trusted: Boolean(args.trusted),
      timed_out: Boolean(args.timed_out),
      endowment: this.endowment,
      invested,
      multiplied_amount: multipliedAmount,
      returned,
      earned,
      total_earned: this.total_earned
    };
    this.history.push(record);
    return record;
  }

  get histories(): Record<string, TrustOutcomeRecord[]> {
    const grouped: Record<string, TrustOutcomeRecord[]> = {};
    for (const item of this.history) {
      if (!grouped[item.condition]) {
        grouped[item.condition] = [];
      }
      grouped[item.condition].push(item);
    }
    return grouped;
  }
}
