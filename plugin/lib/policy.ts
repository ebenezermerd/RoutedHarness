import { readFileSync } from "node:fs";
import type { Advice, Rung } from "./types.ts";

export const loadPolicy = (path: string) => JSON.parse(readFileSync(path, "utf8"));

export type Decision = {
  from_rung: number; to_rung: number; rule: string; applied: boolean; floor: number; floor_names: string[];
  engine_rung: number; trail: string[];
};

// The policy decides. The engine's rung is advice. Floors are applied last, so no engine answer
// and no text in the task can land below them.
export function decide(policy: any, adv: Advice, s: {
  cur: number; calls: number; signalsActive: number; cleanTurns: number; sensitive: string[];
  callsSinceSwitch: number; callsSinceRungChange: number; spentUsd: number; cacheWarm: boolean;
  priceCheck: (toRung: number) => { pays: boolean; extra: number; sameModel: boolean };
}): Decision {
  const L: Rung[] = policy.ladder; const trail: string[] = [];
  const floorNames: string[] = []; let floor = 0;
  for (const f of policy.floors) if (s.sensitive.includes(f.name)) { floor = Math.max(floor, f.min_rung); floorNames.push(f.name); }
  const d: Decision = { from_rung: s.cur, to_rung: s.cur, rule: "R_HOLD", applied: false, floor, floor_names: floorNames, engine_rung: adv.rung, trail };
  let want = Math.min(adv.rung, L.length - 1); trail.push(`engine advises rung ${adv.rung}`);

  // R_STEP_UP: enough signals from the run itself raise one rung even if the engine held.
  if (s.signalsActive >= policy.step_up.signals_needed && want <= s.cur) {
    want = Math.min(L.length - 1, s.cur + policy.step_up.rungs); d.rule = "R_STEP_UP"; trail.push(`${s.signalsActive} signals, step up`);
  }
  // R_STEP_DOWN: only one rung at a time, only after a clean streak, only when cheap to do.
  if (want < s.cur) {
    if (s.cleanTurns < policy.step_down.clean_turns_needed) { want = s.cur; trail.push("step down refused: streak too short"); }
    else {
      want = Math.max(want, s.cur - policy.step_down.rungs);
      const pc = s.priceCheck(want);
      if (policy.step_down.only_if_cache_cold_or_pays && !(pc.sameModel || !s.cacheWarm || pc.pays)) { want = s.cur; d.rule = "R_NO_SWITCH_PRICE"; trail.push("step down refused: warm cache and does not pay back"); }
      else d.rule = d.rule === "R_HOLD" ? "R_STEP_DOWN" : d.rule;
    }
  }
  if (want > s.cur && d.rule === "R_HOLD") d.rule = "R_ENGINE_UP";

  // R_FLOOR: applied after everything above, so it always wins.
  if (want < floor) { want = floor; d.rule = "R_FLOOR"; trail.push(`floor ${floorNames.join("+")} raises to rung ${floor}`); }

  if (want !== s.cur) {
    const pc = s.priceCheck(want);
    const forced = d.rule === "R_FLOOR" || d.rule === "R_STEP_UP";
    // R_COST_CEILING: no upward move once the task has spent its ceiling, unless a floor demands it.
    if (want > s.cur && s.spentUsd >= policy.cost_ceiling_usd_per_task && d.rule !== "R_FLOOR") { want = s.cur; d.rule = "R_COST_CEILING"; trail.push("cost ceiling reached"); }
    // R_NO_SWITCH: dwell time and payback, only for model changes. Effort changes are free.
    else if (d.rule !== "R_FLOOR" && s.callsSinceRungChange < policy.no_switch.min_calls_between_rung_changes) { want = s.cur; d.rule = "R_NO_SWITCH_DWELL"; trail.push("rung changed recently"); }
    else if (!pc.sameModel && !forced) {
      if (s.calls < policy.no_switch.never_switch_in_first_calls) { want = s.cur; d.rule = "R_NO_SWITCH_EARLY"; trail.push("too early to switch"); }
      else if (s.callsSinceSwitch < policy.no_switch.min_calls_between_model_switches) { want = s.cur; d.rule = "R_NO_SWITCH_DWELL"; trail.push("switched recently"); }
      else if (want < s.cur && policy.no_switch.block_model_switch_if_extra_cost_exceeds_savings && !pc.pays && s.cacheWarm) { want = s.cur; d.rule = "R_NO_SWITCH_PRICE"; trail.push("extra cost now exceeds horizon savings"); }
    }
  }
  d.to_rung = want; d.applied = want !== s.cur;
  if (!d.applied && d.rule === "R_ENGINE_UP") d.rule = "R_HOLD";
  return d;
}
