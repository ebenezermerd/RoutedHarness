# Results

Held out ids: 5 (from HELDOUT.md). Every figure is computed by `scripts/aggregate.py` from `runs/` and the receipts the plugin wrote beside each run. **Not every configuration ran on every task.** The free daily quotas ran out, so A ran on 1 of 5 tasks, B on 5 of 5 and Best on 1 of 5. Rows below show passes out of tasks actually run, and the per task table lists every task with its state. See KNOWN_GAPS.md.

| Figure | A: strongest pinned | B: cheapest pinned | Best: plugin |
|---|---|---|---|
| Tasks run | 1 of 5 | 5 of 5 | 1 of 5 |
| Tasks passed | 0 of 1 run (0 of 5 held out) | 2 of 5 run (2 of 5 held out) | 0 of 1 run (0 of 5 held out) |
| Total reference cost (USD) | 1.0562 | 1.8195 | 0.6398 |
| Reference cost per passed task (USD) | no passes | 0.9097 | no passes |
| of which cached input | 0.0668 | 1.3207 | 0.0483 |
| of which uncached input | 0.7769 | 0.3743 | 0.5344 |
| of which output | 0.2126 | 0.1245 | 0.0570 |
| Cache hit rate | 63.2% | 94.6% | 62.5% |
| Median latency per LLM call (ms) | 7995 | 4887 | 2880 |
| Median wall clock per task (s) | 3000 | 506 | 428 |
| Model switches | 0 | 0 | 1 |
| LLM calls | 32 | 413 | 28 |
| Runs stopped by the limit guard | 0 | 0 | 0 |
| Actual spend (USD) | 0.00 | 0.00 | 0.00 |

Costs are reference spend: tokens at the published reference prices checked on 12 December 2026, not money paid. Actual spend was zero because only free routes were used. A pinned to Gemini 4 Hydrogen (Google, free tier) and B pinned to Nemotron 3 Ultra (OpenRouter, `:free`).

## Per task

| Task | A | B | Best |
|---|---|---|---|
| `nesquena__hermes-webui-330_interface` | not run | fail, 56 calls | not run |
| `pyinfra-dev__pyinfra-1679_interface` | not run | fail, 69 calls | not run |
| `copier-org__copier-2646` | fail, 32 calls, AgentTimeoutError | pass, 98 calls, AgentTimeoutError | not run |
| `olofk__fusesoc-776_interface` | not run | pass, 72 calls | fail, 28 calls |
| `sigma67__ytmusicapi-909_interface` | not run | fail, 118 calls | not run |

## Where routing did worse

* Best against A (strongest pinned): no task where both ran, so no comparison is possible.
* Best against B (cheapest pinned) on `olofk__fusesoc-776_interface`: Best did worse. B passed at 0.2261 USD reference, Best failed at 0.6398 USD reference.

Best's one run ended when the Google quota ran out, so its failure is not a clean loss. See FAILURES.md and KNOWN_GAPS.md.

## Notes on the data

* B/copier-org__copier-2646: no receipt.json, figures rebuilt from trace.jsonl

