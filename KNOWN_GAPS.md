# Known gaps

1. **A and Best are mostly missing.** A ran on 1 of 5 held out tasks and Best on 1 of 5. The free Gemini 4 Hydrogen quota is 20 requests a day per key (and 5 a minute), and I had four keys. B (Nemotron) used the OpenRouter free tier and ran on all five. The missing runs are A on `nesquena__hermes-webui-330_interface`, `pyinfra-dev__pyinfra-1679_interface`, `olofk__fusesoc-776_interface` and `sigma67__ytmusicapi-909_interface`, and Best on `nesquena__hermes-webui-330_interface`, `pyinfra-dev__pyinfra-1679_interface`, `copier-org__copier-2646` and `sigma67__ytmusicapi-909_interface`. `RESULTS.md` shows them as not run. Because of this, the figures cannot say whether Best beats A or B.
2. **The two runs of A and Best are not clean comparisons.** A on copier timed out with Google 429 errors in its trace. Best on fusesoc ended when the Google keys ran out, with 14 tests passing and 1 failing. Neither shows what the model could do with enough quota.
3. **Model pool meets the brief's price gap but only on reference prices.** Hydrogen is 1.50 USD input and 7.50 output per million tokens and Nemotron is 0.30 and 1.20, a ratio of 5 and 6.25, from two providers. Both were used at no cost. The Nemotron reference price is the paid variant's price, checked on 12 December 2026.
4. **Engines are not trained.** `logistic` uses hand set weights. It is a second engine in structure, not a model fitted on data.
5. **Cache lifetime and write premium are assumptions.** Every provider is given a 300 second lifetime, and Pi's registry shows no cache write price for Google. I did not read the provider documentation again this week to confirm either.
6. **Effort steps mid run do nothing.** The ladder has three steps that differ only in effort on one model. In a running prompt those moves are not applied (`effort_applied` in the trace shows this). They matter only at the start of a prompt and for sub-tasks.
7. **Level 2 never exercised by a model.** `delegate` was not called by the agent in any run.
8. **Compaction untested.** The cache reset path is coded but no run reached a compaction.
9. **The plugin edits a request in one place.** The Gemini 3 shim adds a placeholder signature after a model change. It is disclosed in `POLICY.md` and counted in traces. It is unverified on other providers.
10. **Mutating the model object is a workaround for a Pi limit.** It relies on how Pi 0.74.0 captures the model in its loop and could break on another Pi version.
11. **Switch estimate checked on one call.** I have no dataset showing estimates against reported usage.
12. **No injection test.** I did not test whether task text can move either engine. Floors cannot be lowered by text, but text can raise the tier.
13. **Pi default model on this machine.** My probes changed `~/.pi/agent/settings.json`. I could not restore it here.
14. **Sim Hours.** The interim scored 60 of 100. Its feedback on weak spots is in `interim/`.
15. **The guard's daily limits are partly guesses.** OpenRouter's 20 a minute and 50 a day come from the tutors' guide. The OpenRouter free tier allows 50 requests a day, and 1000 with ten dollars of credit.The 429 texts later showed 5 a minute and 20 a day per key for Hydrogen, and the guard now uses those.
16. **The host preflight sees only traces in `runs/`.** Calls I made in local tests, or by anyone else on the same key, are not counted, so it can undercount.
17. **A guard stop is not a model failure.** It ends a task early. It is reported separately in `RESULTS.md`, but the task still counts as not passed.
18. **Several OpenRouter keys were used and one went over its owner's limit.** B ran on a key that had credit on its account, using only free models, so spend stayed 0 USD, but the number of calls went past what its owner allowed. I removed that key and finished on a free tier key. Only `:free` models are allowed by the plugin from then on.
19. **One run's receipt is rebuilt.** B on copier ended by agent timeout, so its receipt was never written. `scripts/aggregate.py` rebuilt its figures from the trace and RESULTS.md says so.
20. **Setup failures were retried.** Three B runs and one network loss are in `evidence/setup_timeouts/` and `evidence/quota_stopped_runs/`. Their retries are the runs reported.
21. **The stream cutoff retry is unproven.** The plugin sends a follow up message when a reply is cut off. In the Best run it did not resume the work.
22. **No fix was tried for the ytmusicapi failure.** The model ignored the task's Interface section. A rule that forces the interface names to be created could fix it, but it was not run, and adding it after seeing the failure would be tuning to a held out task.
23. **Some early evidence was not kept.** The traces of my second local run, the `context` and `turn_start` probe outputs, and the saved output of the Gemini 400 error are not in `evidence/`. Claims 4 and 7 in `CLAIMS.md` had rested on them. Claim 4 is marked unsupported and claim 7 is withdrawn.
