# Failures of the plugin seen in my runs

These come from five small local runs on a toy repo and one Harbor smoke run, all in `/tmp` and not kept in full. The held out tasks have not been run, so this file has no held out failures and the Brier score of `PREDICTIONS.md` cannot be computed yet. `scripts/brier.py` needs a `happened` or `did not happen` line per scenario key, and I will not write those without held out runs.

## Seen and fixed before this commit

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
