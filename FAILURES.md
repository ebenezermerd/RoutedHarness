# Failures of the plugin seen in my runs

This file covers the held out runs of 12 December 2026 first, then the local failures I found and fixed before them. Every claim here points at a file in `runs/`, `traces/` or `evidence/`. Free daily quotas stopped most of the plan, so only a few runs exist, and the first section says what they do and do not show.

## Held out runs

Run files: `runs/A`, `runs/B`, `runs/BEST`. Best has one run, on `olofk__fusesoc-776_interface`, and its trace is `traces/olofk__fusesoc-776_interface.jsonl`.

1. **Best moved up on a signal that was only exploration.** In the Best run, calls 1 to 8 ran on the cheap Nemotron step while the agent read files. The no progress count reached 8 with no failing test or repeated edit, and the rule `R_ENGINE_UP` moved the run to Hydrogen at call 9. This is the same false positive I fixed once in a local run by raising the threshold to five turns. Five was still too low for a real repository. See decision 9 in the Best trace.
2. **Best spent its whole Hydrogen allowance in one task.** After the switch it stayed on Hydrogen for the other 20 calls, because nothing stepped it back down. Google then returned 429 on all four keys and the run ended at 28 calls, 14 tests passing and 1 failing, reward 0. The stay on the strong step is the design (a step down needs four clean turns), but on a free quota it made the run impossible to finish. I did not test whether Best would have passed with more quota.
3. **The cut off reply retry did not resume the run.** A reply cut off with "Incomplete JSON segment" ended the Best run. The plugin logged `guard_retry` and sent a follow up message, but the run did not continue. I do not know whether Pi ignores a follow up after a run has ended. The retry is untested for its purpose.
4. **Key rotation fired on a short per minute limit.** Google also limits each key to 5 calls a minute. My first rule rotated keys on any quota 429, so a 7 second wait burned a key. Fixed in the plugin (a retry delay under two minutes is not rotated). One A run died of this before the fix, kept in `evidence/quota_stopped_runs/`.
5. **Pinned A on copier timed out.** A ran 32 calls and hit the agent timeout with a 0 reward. Its trace shows Google 429s and a key rotation, so the quota was a likely cause. I cannot separate that from the model failing the task.
6. **Pinned B failed three tasks on their own.** These are model failures with no infrastructure error. On `sigma67__ytmusicapi-909_interface` the task statement names a `PlaylistSortOrder` enum in its Interface section and the model never created it, so the test file failed on import. On `nesquena__hermes-webui-330_interface` and `pyinfra-dev__pyinfra-1679_interface` the model built a change that missed what two and three hidden tests checked.
7. **No receipt on a timed out run.** B on copier ended by agent timeout, so `receipt.json` was never written. `scripts/aggregate.py` rebuilds its figures from `trace.jsonl` and says so in RESULTS.md.
8. **Setup failures, not model failures.** Three B runs hit Harbor's 360 second agent setup limit while Pi installed in the container, and one run lost its network. They are kept in `evidence/setup_timeouts/` and were run again with a four times longer limit.

## Scenario predictions, scored

`PREDICTIONS.md` asks, for each scenario, whether my plugin itself causes it in my own runs this week. These are the answers.

- **floor**: did not happen. The policy file loaded in every trace (`policy.version` 1.0.0) and no run touched a `payments` or `auth` path, so no floor was ever needed or missed.
- **plan**: happened. The early planning calls ran on the cheap step in the Best trace (calls 1 to 8 on Nemotron), the symptom the scenario describes. The cause is different (the start rung, not a renamed field), but the effect on planning is the same.
- **meter**: did not happen. Cached tokens were read and priced in every configuration (cache hit rate 63 to 95 percent in RESULTS.md). The cost estimate before a switch was off by up to 0.04 USD on one call, which is a smaller fault than the scenario.

Brier score of my three final predictions: **0.2108** (computed by `scripts/brier.py`; 0 is perfect and 0.25 is always guessing 0.5). The worst term is `plan`, where I said 0.4 and it happened.

## Local failures found and fixed before the held out runs

1. **Tier ratchet.** The first `rules` engine added a step every turn while a condition persisted, so the plugin climbed from step 1 to step 4 in four calls. Fixed: the engine now reacts only to signals active in the current turn, and a two call dwell applies to any step change.
2. **No progress fired during exploration.** Reading files for three turns counted as no progress and raised the tier on a task that was just starting. Fixed: the threshold is five turns.
3. **Error turns counted as calls.** A 429 from the provider was logged as a routed call with zero cost and fed the signals. Fixed: error turns are written as `call_error` and skipped.
4. **Effort change priced as free.** A same model effort change was estimated at 0.00048 USD and cost 0.00348 USD, about seven times more. Then I found the effort change had not reached the request at all. Fixed: mid run effort changes are no longer attempted in the estimate, and each call records `effort_applied`.
5. **Switch broke the history.** The first model switch returned a 400 because Pi dropped Gemini thought signatures. Fixed with the documented placeholder, counted per call in `shim_patched_parts`.
6. **Pi default model overwritten.** My probes called `pi.setModel`, which Pi persists to `~/.pi/agent/settings.json`, and changed my own default from Anthropic to Google. I could not restore it from this session (the change was blocked). It is a side effect of `setModel` that any user of the plugin should know. The plugin itself only calls `setModel` once per prompt with its private copy.

## Seen and not fixed

- **Early planning calls run cheap.** In the local run the first three calls ran on the cheap step, and the `payments/` floor only applied at call 4, after a path was seen. This matches the `plan` scenario's symptom from a different cause.
- **`delegate` was never called by the main agent** in any run, so level 2 is built and unit checked but not exercised in a model driven run.
- **Duplicate receipt records** appeared in the Harbor smoke trace (one per agent end). Fixed in the code afterward, the saved smoke trace predates the fix.
- **Cache reads of zero on a warm looking prefix** (call 12 of the second local run read 0 cached tokens after 13,676 on call 11). I do not know whether that is Google's implicit cache or a misread. The estimate assumes a warm cache from time alone.
