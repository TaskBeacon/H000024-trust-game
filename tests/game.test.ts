import { expect, test } from "vitest";
import { parsePsyflowConfig } from "psyflow-web";
import config from "../config/config.yaml?raw";
import { Controller } from "../src/controller";
import { parse_trust_condition, summarizeBlock } from "../src/utils";

test("reproduce the Python sequence and noisy returns, including after a timeout", () => {
  const parsed = parsePsyflowConfig(config, import.meta.url);
  const c = Controller.from_dict(parsed.controller_config);
  const returns: number[] = [];
  for (let block_idx = 0; block_idx < 3; block_idx++) {
    const plan = c.prepare_block({block_idx, n_trials:24, conditions:parsed.task_config.conditions as string[]});
    for (const spec of plan) {
      const { condition, trial_index } = parse_trust_condition(spec);
      const timed_out = !returns.length;
      const result = c.resolve_outcome({condition, block_idx, trial_index, trusted:!timed_out, timed_out});
      returns.push(result.returned);
      if (timed_out) expect(result.earned).toBe(10);
    }
  }
  expect(returns).toEqual([0, 5, 18, 19, 17, 11, 11, 11, 13, 17, 12, 18, 5, 11, 18, 19, 18, 7, 5, 13, 5, 7, 6, 5, 7, 7, 18, 12, 18, 6, 13, 5, 11, 13, 19, 17, 18, 17, 11, 6, 13, 7, 7, 11, 13, 6, 17, 19, 19, 18, 12, 13, 13, 7, 7, 18, 18, 7, 17, 13, 19, 5, 12, 11, 7, 12, 7, 13, 19, 18, 6, 5]);
  expect(() => parse_trust_condition("{}")).toThrow();
});

test("omit timeouts from the investment denominator", () => {
  const miss = { block_id:"b", timed_out:true, trusted:false, earned:10, total_earned:10 };
  const invest = { block_id:"b", timed_out:false, trusted:true, earned:18, total_earned:28 };
  expect(summarizeBlock([miss],"b").trust_rate).toBe("—");
  expect(summarizeBlock([miss, invest],"b")).toEqual({trust_rate:"100.0%",block_earned:28,total_earned:28});
});
