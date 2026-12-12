import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import type { Advice, Engine, Features } from "./types.ts";

// Engine 1: plain rules over session features. No LLM, no training.
export const rulesEngine: Engine = {
  name: "rules",
  advise(f: Features): Advice {
    let rung = f.rung; const why: string[] = [];
    if (f.calls === 0) { rung = 1; why.push("first call: start cheap"); if (f.promptChars > 6000) { rung += 1; why.push("long task text"); } }
    // Only signals active THIS turn push up, so a persisting condition cannot ratchet the tier every turn.
    else if (f.signalsActive >= 1) { rung += 1; why.push(`${f.signalsActive} signal(s) active this turn`); }
    else if (f.cleanTurns >= 4) { rung -= 1; why.push("clean streak"); }
    return { rung: Math.max(0, Math.min(4, rung)), confidence: why.length > 1 ? 0.7 : 0.5, why: why.join("; ") || "hold" };
  },
};

// Engine 2: small logistic model over the same features. No LLM. Weights are hand set, not trained
// (see KNOWN_GAPS.md). It maps P(hard) to a rung, so it can disagree with the rules engine.
const here = dirname(fileURLToPath(import.meta.url));
const W = JSON.parse(readFileSync(join(here, "logistic_weights.json"), "utf8"));
const sig = (z: number) => 1 / (1 + Math.exp(-z));
export const logisticEngine: Engine = {
  name: "logistic",
  advise(f: Features): Advice {
    const x: Record<string, number> = {
      active_signals: Math.min(f.signalsActive, 4), failing_tests: Math.min(f.failingTests, 5) * 0.3, failed_commands: Math.min(f.failedCommands, 6) * 0.2,
      repeated_edits: Math.min(f.repeatedEdits, 6) * 0.2, no_progress: Math.min(f.noProgressTurns, 6) * 0.2,
      clean_turns: Math.min(f.cleanTurns, 8), log_prefix: Math.log10(1 + f.prefixTokens),
      long_prompt: f.promptChars > 6000 ? 1 : 0, calls_norm: Math.min(f.calls / 20, 1),
    };
    let z = W.bias; for (const k of Object.keys(x)) z += (W.w[k] ?? 0) * x[k];
    const p = sig(z);
    const rung = p < W.cuts[0] ? 0 : p < W.cuts[1] ? 1 : p < W.cuts[2] ? 2 : p < W.cuts[3] ? 3 : 4;
    return { rung, confidence: Math.abs(p - 0.5) * 2, why: `p_hard=${p.toFixed(3)}` };
  },
};
export const ENGINES: Record<string, Engine> = { rules: rulesEngine, logistic: logisticEngine };
