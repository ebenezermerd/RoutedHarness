# Claims

Each claim has a confidence and the file behind it. None of them is about held out results, because there are none.

| # | Claim | Confidence | File behind it |
|---|---|---|---|
| 1 | In Pi 0.74.0 `pi.setModel()` inside a running prompt does not change the model of the next call. | High | `evidence/switch_probes/setModel_in_turn_end.jsonl`, `evidence/switch_probes/payload_rewrite_last_run.jsonl` |
| 2 | Changing a private copy of the model object between calls does change the model of the next call. | High for Google to Google on one prompt | `evidence/switch_probes/private_clone_mutation.jsonl` |
| 3 | After a Gemini model switch Pi removes thought signatures and Gemini 3 returns a 400 unless a placeholder is added. | High | same file, and `plugin/lib/switcher.ts` |
| 4 | A mid run `setThinkingLevel` did not reach the request for about six calls. | Medium, one run | trace of the second local run is not saved, the effect is described in `DESIGN.md` |
| 5 | Floors hold against both engines in code. | High | `tests/policy.test.ts` |
| 6 | The plugin loads in a Harbor run with Pi 0.74.0 and writes decision records. | High | `evidence/harbor_smoke/trace.jsonl` |
| 7 | A priced switch was estimated within about 15 percent of its actual cost once. | Low, one call | `DESIGN.md` figures, trace not saved |
| 8 | Routing saves money or costs accuracy on SWE-rebench. | **No claim.** Not measured. | none |

Claims 4 and 7 rest on local runs whose traces I did not save. I would not rely on them.
