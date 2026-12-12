# Routing policy, version 1.0.0

The policy lives in one file, `plugin/policy/policy.json`. An engine only gives advice. The policy decides, and nothing written in a task can push it below a floor. This page explains each field in plain words.

## The ladder

The router moves along five steps, from cheapest to strongest. Each step is a model plus how hard it thinks.

| Step | Model | Thinking |
|---|---|---|
| 0 | gemini-3.1-flash-lite-preview | low |
| 1 | gemini-3.1-flash-lite-preview | medium |
| 2 | gemini-3-flash-preview | low |
| 3 | gemini-3-flash-preview | medium |
| 4 | gemini-3-flash-preview | high |

Only these two models are allowed (`allowed_models`). Every task starts on step 1 (`start_rung`).

## The rules

1. **Floors (`floors`).** If the task touches a path under `payments/` or under `auth/` (also `authn`, `authz`, `security`), the router may not run below step 3. Floors are checked last, so no engine and no text in the task can lower them. Code: `decide()` in `lib/policy.ts`, rule name `R_FLOOR`.
2. **Step up (`step_up`).** When two signals from the run itself are active at once, move up one step. The signals are a failed command, failing tests, the same file edited three times, and five turns without an edit. Rule `R_STEP_UP`.
3. **Step down (`step_down`).** After four clean turns in a row, move down one step, and only when the cache is cold or the saving pays back. Rule `R_STEP_DOWN`.
4. **Do not switch (`no_switch`).** No model change on the first call. No second change within three calls of a model switch, or within two calls of any step change. No downward model switch when the price check says it costs more now than it saves over the next six calls on a warm cache. Rules `R_NO_SWITCH_EARLY`, `R_NO_SWITCH_DWELL`, `R_NO_SWITCH_PRICE`.
5. **Cost ceiling (`cost_ceiling_usd_per_task`, 0.60).** Once a task has spent the ceiling, no upward move, unless a floor demands it. Rule `R_COST_CEILING`.
6. **Latency target (`latency_target_ms_per_call`, 20000).** Recorded with every call in the trace and shown in the receipt. It is a target we report against, not a rule that changes the model.
7. **Sub-tasks (`subtask`).** A sub-task handed to a fresh context starts on step 1 and obeys the same floors.
8. **Cache lifetime (`cache.ttl_seconds_by_provider`).** A cache is treated as warm for 300 seconds after the last call. This is my assumption for every provider and is listed in `KNOWN_GAPS.md`.
9. **Compatibility (`compat.gemini3_dummy_thought_signature`).** After a model change Gemini 3 rejects the history unless tool calls carry a signature. When this is true, the plugin fills a missing one with Google's documented placeholder. It is the only place the plugin edits a request outside a sub-task, and every use is counted in the trace.
10. **Effort changes (`effort_change_applies_mid_run`, false).** Pi 0.74.0 did not apply a mid run thinking change in my test, so effort is set at the start of a prompt and for sub-tasks only.

## Turning it off

`/route off` pins the model that was running and stops all switching. `/route on` resumes. Setting `ROUTER=off` in the environment disables the plugin.

## Rules the code does not enforce

`latency_target_ms_per_call` is reported, not enforced. Nothing else in this file is without code behind it.
