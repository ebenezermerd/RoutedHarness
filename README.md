# RoutedHarness

My Week 1 work for TRP2 at 10 Academy: a model and effort router for the Pi coding agent, and an honest check of whether routing pays for Copperline.

## Status on 12 December 2026 (read this first)

The plugin, policy, engines, traces, Harbor adapter and scoring scripts are built and tested. **The held out evaluation has not been run.** `HELDOUT.md` (the shared task list) was not available to me, and the model keys I have cannot carry SWE-rebench runs: the Gemini free tier allows 20 requests a day per model and the OpenRouter key has a zero dollar limit. So there is no `RESULTS.md` and no `runs/` result in this repo, and I have not invented any. `KNOWN_GAPS.md` lists every gap. What does exist is evidence from small local runs and one Harbor smoke run, kept in `evidence/` and labelled as such.

## Versions

- Pi: `@earendil-works/pi-coding-agent` **0.74.0** (pinned with `--ak version=0.74.0`)
- Harbor: **0.28.0**
- Agent adapter: `harness.routed_pi:RoutedPi`, a subclass of Harbor's built in `pi` agent. It installs Pi as Harbor does, then copies `plugin/` into Pi's global extension folder.

## Install and run

Install the plugin into Pi:

```bash
pi install ./plugin
```

Run one configuration through Harbor on a list of task ids (A, B or BEST):

```bash
scripts/run_config.sh BEST <dataset@version> <task-id> [<task-id> ...]
```

Build `RESULTS.md` from the run files (it refuses to write if any held out id or configuration is missing):

```bash
python3 scripts/aggregate.py
```

Check free tier room before running (also called by `run_config.sh`):

```bash
python3 scripts/quota.py
```

Unit tests for the policy, engines, cost model and shim:

```bash
node --test tests/policy.test.ts
```

## What is where

- `plugin/` the Pi extension. `policy/policy.json` is the policy, `lib/engines.ts` holds the two engines, `lib/cost.ts` prices switches, `lib/switcher.ts` changes the model mid run, `lib/subtask.ts` is the sub-task level, `index.ts` wires Pi events, `/route` and the receipt.
- `POLICY.md` explains the policy file for a non engineer. `DESIGN.md` explains the build.
- `harness/` and `scripts/` the Harbor adapter, the run script, the results aggregator and the Brier script.
- `tests/` unit tests. `evidence/` probe outputs and a Harbor smoke trace.
- `PREDICTIONS.md`, `FAILURES.md`, `CLAIMS.md`, `KNOWN_GAPS.md`, `MEMO.md` as the brief asks.
- `interim/` the Sim Hours world and scenarios from the interim.

## Credit and what is mine

I read `pi-jev-router` 0.5.0 as a reference for how a Pi router hooks in but did not fork or copy its code. The Pi extension API examples (`examples/extensions/subagent`) informed the sub-task level, and the code here is my own. Everything in `plugin/`, `harness/`, `scripts/` and `tests/` was written for this week with an AI coding agent, and I ran and checked it. The ideas about cache priced switching come from the brief and the Anthropic and OpenAI caching documentation.
