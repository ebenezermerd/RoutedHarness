# Design

## Engines and the shared interface

An engine is `advise(features) -> { rung, confidence, why }` (`lib/types.ts`). Features are session facts: current step, call count, failed commands, failing tests, repeated edits, turns without progress, clean turns, signals active this turn, prefix size and task text length. Two engines exist and neither calls an LLM. `rules` adds one step when a signal is active this turn and removes one after a clean streak. `logistic` computes P(hard) from the same features with hand set weights (not trained, see `KNOWN_GAPS.md`) and cuts it into steps. Swapping is `ROUTER_ENGINE=rules|logistic`. The policy code does not change, and a unit test checks that a floor holds against both.

## Levels of routing

**Level 1, between calls.** After every call the plugin reads the usage, updates signals, asks the engine, and lets the policy decide the next call's step. The model receives Pi's own history unchanged. It costs what the switch estimate says, logged before the call.

**Level 2, sub-tasks.** The `delegate` tool starts a fresh `pi` process with only a written spec. It has no history and no extensions, so its cache is cold and the switch is free, and it cannot route again. The spec is the only context it gets. Its usage and cost are written to the trace as a `subtask` decision. In my runs the main agent never chose to call it (see `FAILURES.md`).

## Switch cost model

`lib/cost.ts` prices the next call both ways from the live model object. Warm cache: staying reads the prefix at the cache read price. A different model cannot read that cache, so it pays to write the prefix (the cache write price, or the input price when the provider bills no write premium, which is what Pi's registry shows for Google). Cold cache: both pay to write. Then it adds expected new tokens and output. It also computes the steady state saving per call and multiplies by a payback horizon of six calls. A switch "pays" when that saving covers the extra cost now. Expected new and output tokens are running means. After each call the actual cost is logged next to the estimate. In my one multi switch local run, on an earlier Gemini Flash pool, the model change was estimated at 0.00168 USD and cost 0.00145 USD. In the held out Best run the one switch was estimated at 0.0261 USD and cost 0.0348 USD, and it had no break even point because the new model costs more on every call (`evidence/switch_estimate_vs_actual.md`).

## Compaction

A compaction rewrites the prefix, so the plugin treats it as a cache reset. On `session_before_compact` it marks the cache cold and the next call is priced cold, which makes it a cheap moment to step down. The plugin does not alter Pi's compaction. I did not trigger a compaction in any run, so this path is untested (`KNOWN_GAPS.md`).

## Does a model change take effect at the next call?

Not through `pi.setModel()`. I tested on Pi 0.74.0 by calling it in `turn_end`, `turn_start` and `context`, and by rewriting the payload. In every case Pi's reported model changed but the next request and the reply still used the starting model. The cause is in `pi-agent-core`: the loop config captures the model object when the prompt starts. What does work is installing a private copy of the model object before the loop starts (`before_agent_start`) and changing that copy between calls. The next request and the reply then use the new model (`evidence/switch_probes/private_clone_mutation.jsonl`). The same limit applies to thinking level: a mid run `setThinkingLevel` reached the request only at call 12 of a 13 call run, so effort is not changed mid run. The traces record `effort_applied` for each call. The `context` and `turn_start` probe outputs were read from the console and not saved, only the `turn_end` and payload outputs are in `evidence/`.

## Signals, floors and what the engine cannot do

Signals come from tool results and tool calls: failed bash commands, test failure patterns, the same file edited three times, and turns without an edit. Floors come from paths seen in the task text and in tool inputs. Text can only add a floor, never remove one. `decide()` applies the floor last.

## What a switch carries over and what it drops

The plugin never trims or summarises the history. After a switch the new model receives the same system prompt, tool definitions, task, assistant messages, tool calls and tool results that the old model saw. Pi's own message converter changes some of it for a different model. It drops redacted reasoning, turns plain reasoning into ordinary text, removes thought signatures from tool calls and renames tool call ids. The old model's cache is also lost, so the whole prefix is billed as fresh input (at call 9 of the Best run the cache read was 0 and the input was 22,854 tokens, see `evidence/switch_estimate_vs_actual.md`).

The compatibility shim is the one place the plugin edits a request outside a subtask. When the model changes to Gemini 3 or 4, it adds the documented placeholder `skip_thought_signature_validator` to tool calls that lack a signature, because Gemini 3 returned a 400 without it. It runs in `before_provider_request` and each use is counted in `shim_patched_parts`. A fresh subtask is different: `delegate` starts a new `pi` process that receives only a written spec, none of the parent history, and returns a short result. I did not measure whether answers got worse because reasoning is dropped.

## Pinned platform

Pi 0.74.0. Harbor 0.28.0 with `harness.routed_pi:RoutedPi`. `evidence/harbor_smoke/trace.jsonl` shows the plugin loaded in a Harbor run: two routed decisions, then quota errors. The held out runs are in `runs/`, with the one Best trace in `traces/` (see `RESULTS.md`). They are partial: free quotas let Best and A each run on one task.
