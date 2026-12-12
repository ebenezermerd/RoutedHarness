# Known gaps

1. **No held out evaluation.** `HELDOUT.md` was not available to me and the keys cannot carry the runs. There is no `RESULTS.md`, no `runs/` result and no Best traces from held out tasks. `scripts/aggregate.py` exists and refuses to write a partial table.
2. **Model pool is below the brief.** The working pool is two Google models (flash lite at about 0.25 USD per million input tokens and flash at 0.50), a ratio of two, not three. Only one provider works. Gemini 3.1 Pro has no quota and the OpenRouter free models were rate limited. Free tier limits are 20 requests a day per model on this key.
3. **Engines are not trained.** `logistic` uses hand set weights. It is a second engine in structure, not a model fitted on data.
4. **Cache lifetime and write premium are assumptions.** Every provider is given a 300 second lifetime, and Pi's registry shows no cache write price for Google. I did not read the provider documentation again this week to confirm either.
5. **Effort steps mid run do nothing.** The ladder has three steps that differ only in effort on one model. In a running prompt those moves are not applied (`effort_applied` in the trace shows this). They matter only at the start of a prompt and for sub-tasks.
6. **Level 2 never exercised by a model.** `delegate` was not called by the agent in any run.
7. **Compaction untested.** The cache reset path is coded but no run reached a compaction.
8. **The plugin edits a request in one place.** The Gemini 3 shim adds a placeholder signature after a model change. It is disclosed in `POLICY.md` and counted in traces. It is unverified on other providers.
9. **Mutating the model object is a workaround for a Pi limit.** It relies on how Pi 0.74.0 captures the model in its loop and could break on another Pi version.
10. **Switch estimate checked on one call.** I have no dataset showing estimates against reported usage.
11. **No injection test.** I did not test whether task text can move either engine. Floors cannot be lowered by text, but text can raise the tier.
12. **Pi default model on this machine.** My probes changed `~/.pi/agent/settings.json`. I could not restore it here.
13. **Sim Hours.** The interim scored 60 of 100. Its feedback on weak spots is in `interim/`.
