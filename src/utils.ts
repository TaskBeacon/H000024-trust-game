import type { ReducedTrialRow } from "psyflow-web";

import type { PlannedTrustCondition } from "./controller";

export function parse_trust_condition(condition: string): PlannedTrustCondition {
  const parsed = JSON.parse(condition) as PlannedTrustCondition;
  if (![parsed.condition, parsed.partner_label, parsed.condition_id].every(x => typeof x === "string" && x.trim())
      || !Number.isFinite(parsed.return_ratio) || parsed.return_ratio < 0 || parsed.return_ratio > 1
      || !Number.isInteger(parsed.trial_index) || parsed.trial_index < 1) {
    throw new Error("Invalid scheduled partner condition");
  }
  return parsed;
}

export function summarizeBlock(rows: ReducedTrialRow[], blockId: string): {
  trust_rate: string;
  block_earned: number;
  total_earned: number;
} {
  const blockRows = rows.filter((row) => String(row.block_id ?? "") === blockId);
  const answered = blockRows.filter(row => row.timed_out === false);
  const trustedN = answered.filter((row) => row.trusted === true).length;
  const blockEarned = blockRows.reduce((sum, row) => sum + Number(row.earned ?? 0), 0);
  const totalEarned = rows.length > 0 ? Number(rows[rows.length - 1].total_earned ?? 0) : 0;
  return {
    trust_rate: answered.length ? (100 * trustedN / answered.length).toFixed(1) + "%" : "—",
    block_earned: blockEarned,
    total_earned: totalEarned
  };
}

export function summarizeOverall(rows: ReducedTrialRow[]): {
  total_earned: number;
} {
  return {
    total_earned: rows.length > 0 ? Number(rows[rows.length - 1].total_earned ?? 0) : 0
  };
}
