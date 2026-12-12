# Claims

Each claim has a confidence and the file behind it. Claims 1 to 7 come from local runs. Claims 8 to 13 come from the held out runs of 12 December 2026 and are limited by how few runs exist.

| # | Claim | Confidence | File behind it |
|---|---|---|---|
| 1 | In Pi 0.74.0 `pi.setModel()` inside a running prompt does not change the model of the next call. | High | `evidence/switch_probes/setModel_in_turn_end.jsonl`, `evidence/switch_probes/payload_rewrite_last_run.jsonl` |
| 2 | Changing a private copy of the model object between calls does change the model of the next call. | High for Google to Google on one prompt | `evidence/switch_probes/private_clone_mutation.jsonl` |
| 3 | After a Gemini model switch Pi removes thought signatures and Gemini 3 returns a 400 unless a placeholder is added. | High | same file, and `plugin/lib/switcher.ts` |
| 4 | A mid run `setThinkingLevel` did not reach the request for about six calls. | Medium, one run | trace of the second local run is not saved, the effect is described in `DESIGN.md` |
| 5 | Floors hold against both engines in code. | High | `tests/policy.test.ts` |
| 6 | The plugin loads in a Harbor run with Pi 0.74.0 and writes decision records. | High | `evidence/harbor_smoke/trace.jsonl` |
| 7 | A priced switch was estimated within about 15 percent of its actual cost once. | Low, one call | `DESIGN.md` figures, trace not saved |
| 8 | Config B (Nemotron free, pinned) passed 2 of the 5 held out tasks: copier and fusesoc. | High | `RESULTS.md`, `runs/B/` |
| 9 | Best (the plugin) switched from Nemotron to Hydrogen once, at call 9, on rule `R_ENGINE_UP`, after 8 calls with no progress signal. | High, one run | `traces/olofk__fusesoc-776_interface.jsonl` |
| 10 | Gemini 4 Hydrogen on the free tier allows 20 requests a day and 5 a minute per key. | Medium, read from the 429 texts | `evidence/quota_stopped_runs/` traces |
| 11 | Key rotation moved a run to the next Google key after a daily quota 429. | High, one run | Best trace, `guard_switch` records |
| 12 | Actual spend was 0 USD in every configuration. Reference spend is priced at published prices checked 12 December 2026. | High for the free routes | `RESULTS.md`, provider receipts in each trace |
| 13 | Routing saves money or costs accuracy on SWE-rebench. | **No claim.** A and Best each ran on 1 of 5 tasks and no task has both. | `RESULTS.md` |

Claims 4 and 7 rest on local runs whose traces I did not save. I would not rely on them.
