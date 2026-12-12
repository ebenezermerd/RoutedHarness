# Claims

Each claim has a confidence and the file behind it. Claims 1 to 7 come from local runs. Claims 8 to 14 come from the held out runs of 12 December 2026 and are limited by how few runs exist.

| # | Claim | Confidence | File behind it |
|---|---|---|---|
| 1 | In Pi 0.74.0 `pi.setModel()` inside a running prompt does not change the model of the next call. | High | `evidence/switch_probes/setModel_in_turn_end.jsonl`, `evidence/switch_probes/payload_rewrite_last_run.jsonl` |
| 2 | Changing a private copy of the model object between calls changes the model of the next call. | Medium, one short prompt, Google to Google only | `evidence/switch_probes/private_clone_mutation.jsonl` |
| 3 | After a Gemini model switch Pi removes thought signatures, and Gemini 3 returned a 400 until a placeholder was added. | Medium. I saw the 400 in a local run whose output was not kept. What is kept is the fix. | `plugin/lib/switcher.ts` (the fix only) |
| 4 | A mid run `setThinkingLevel` did not reach the request for about six calls. | **Not supported by a kept file.** The trace was not saved, so treat this as an observation I cannot show. | none kept |
| 5 | Floors hold against both engines in code. | High | `tests/policy.test.ts` |
| 6 | The plugin loads in a Harbor run with Pi 0.74.0 and writes decision records. | High | `evidence/harbor_smoke/trace.jsonl` |
| 7 | A priced switch was estimated within about 15 percent of its actual cost once. | **Withdrawn.** The trace was not kept. The held out figure is in claim 14. | none |
| 8 | Config B (Nemotron free, pinned) passed 2 of the 5 held out tasks: copier and fusesoc. | High | `RESULTS.md`, `runs/B/` |
| 9 | Best (the plugin) switched from Nemotron to Hydrogen once, at call 9, on rule `R_ENGINE_UP`, after 8 calls with no progress signal. | High, one run | `traces/olofk__fusesoc-776_interface.jsonl` |
| 10 | Gemini 4 Hydrogen on the free tier allows 20 requests a day and 5 a minute per key. | Medium, read from the 429 texts | `evidence/quota_stopped_runs/` traces |
| 11 | Key rotation moved a run to the next Google key after a daily quota 429. | High, one run | Best trace, `guard_switch` records |
| 12 | Actual spend was 0 USD in every configuration. Reference spend is priced at published prices checked 12 December 2026. | Medium. Only free routes were used and the OpenRouter test calls reported cost 0, but I kept no billing statement. | `RESULTS.md` |
| 13 | Routing saves money or costs accuracy on SWE-rebench. | **No claim.** A and Best each ran on 1 of 5 tasks and no task has both. | `RESULTS.md` |
| 14 | At the one switch in the Best run the plugin estimated staying at 0.0015 USD and switching at 0.0261 USD, and the switch cost 0.0348 USD. The estimate said the switch did not pay and the rule moved up anyway. | High, one switch | `evidence/switch_estimate_vs_actual.md`, `traces/olofk__fusesoc-776_interface.jsonl` |

Claims 4 and 7 are the two the first version of this file leaned on without a kept trace. Claim 4 is left as an unsupported observation and claim 7 is withdrawn. The probe outputs for the context and turn start tests were also not saved, and `KNOWN_GAPS.md` lists them.
