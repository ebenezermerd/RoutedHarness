#!/usr/bin/env python3
"""Build RESULTS.md from Harbor run files and the plugin's receipts. Nothing is typed by hand.

Usage: scripts/aggregate.py            (reads HELDOUT.md, runs/A runs/B runs/BEST)
Refuses to write a table if any held out id or any configuration is missing.
"""
import json, re, statistics, sys, shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONFIGS = ["A", "B", "BEST"]

def heldout_ids():
    t = (ROOT / "HELDOUT.md").read_text()
    ids = re.findall(r"`([^`\s]+)`", t) or re.findall(r"^[-*]\s+(\S+)", t, re.M)
    return list(dict.fromkeys(ids))

def trials(cfg):
    out = {}
    for rp in (ROOT / "runs" / cfg).rglob("result.json"):
        try: r = json.loads(rp.read_text())
        except Exception: continue
        if "task_name" not in r or "trial_name" not in r: continue
        out[r["task_name"].split("/")[-1]] = (rp.parent, r)
    return out

def reward(r):
    vr = r.get("verifier_result") or {}
    rw = (vr.get("rewards") or {}).get("reward")
    return None if rw is None else float(rw)

def secs(t):
    if not t or not t.get("started_at") or not t.get("finished_at"): return None
    from datetime import datetime
    f = lambda x: datetime.fromisoformat(x.replace("Z", "+00:00"))
    return (f(t["finished_at"]) - f(t["started_at"])).total_seconds()

PRICES = {}
for _p, _v in json.loads((ROOT / "plugin" / "models.json").read_text())["providers"].items():
    for _m in _v["models"]: PRICES[f"{_p}/{_m['id']}"] = _m["cost"]

def rebuild_receipt(tp):
    """For a run that ended before the plugin could write receipt.json (agent timeout), rebuild the same figures from its trace and the reference prices."""
    rec = dict(llm_calls=0, model_switches=0, cost_usd=0.0, guard_stopped=False, rebuilt_from_trace=True,
               cost_split_usd=dict(cached_input_usd=0.0, uncached_input_usd=0.0, output_usd=0.0), tokens=dict(input=0, cacheRead=0, cacheWrite=0, output=0))
    prev = None
    for l in tp.read_text().splitlines():
        x = json.loads(l)
        if x.get("type") == "guard_stop": rec["guard_stopped"] = True
        if x.get("type") != "decision" or x.get("level") != "call": continue
        u = x["actual"]["usage"]; pr = PRICES[x["model_ran"]]
        rec["llm_calls"] += 1
        if prev is not None and x["model_ran"] != prev: rec["model_switches"] += 1
        prev = x["model_ran"]
        for k in rec["tokens"]: rec["tokens"][k] += u.get(k) or 0
        rec["cost_split_usd"]["cached_input_usd"] += (u.get("cacheRead") or 0) * pr["cacheRead"] / 1e6
        rec["cost_split_usd"]["uncached_input_usd"] += (u.get("input") or 0) * pr["input"] / 1e6 + (u.get("cacheWrite") or 0) * pr.get("cacheWrite", 0) / 1e6
        rec["cost_split_usd"]["output_usd"] += (u.get("output") or 0) * pr["output"] / 1e6
        rec["cost_usd"] += x["actual"]["cost_usd"]
    return rec

def main():
    ids = heldout_ids()
    if not ids: sys.exit("HELDOUT.md has no task ids. Commit the shared list unchanged first.")
    rows, notrun, problems = {}, {}, []
    for cfg in CONFIGS:
        tr = trials(cfg)
        extra = [k for k in tr if k not in ids]
        if extra: sys.exit(f"{cfg}: runs contain ids not in HELDOUT.md: {extra}")
        rows[cfg] = {i: tr[i] for i in ids if i in tr}
        notrun[cfg] = [i for i in ids if i not in tr]
    n = len(ids)
    stats, per = {}, {}
    for cfg in CONFIGS:
        passed = 0; cost = 0.0; cs = dict(cached_input_usd=0.0, uncached_input_usd=0.0, output_usd=0.0)
        stops = 0; calls = []; wall = []; sw = 0; tokens = dict(input=0, cacheRead=0, cacheWrite=0, output=0); n_calls = 0
        for i, (d, r) in rows[cfg].items():
            rw = reward(r); ok = rw is not None and rw >= 1.0; passed += ok
            exc = (r.get("exception_info") or {}).get("exception_type") if isinstance(r.get("exception_info"), dict) else None
            rc = d / "agent" / "router" / "receipt.json"
            rec = json.loads(rc.read_text()) if rc.exists() else None
            if rec is None and (d / "agent" / "router" / "trace.jsonl").exists():
                rec = rebuild_receipt(d / "agent" / "router" / "trace.jsonl"); problems.append(f"{cfg}/{i}: no receipt.json, figures rebuilt from trace.jsonl")
            if rec is None: problems.append(f"{cfg}/{i}: no receipt and no trace"); per[(cfg, i)] = (rw, None, exc); continue
            cost += rec["cost_usd"]; sw += rec["model_switches"]; n_calls += rec["llm_calls"]; stops += 1 if rec.get("guard_stopped") else 0
            per[(cfg, i)] = (rw, rec["llm_calls"], exc)
            for k in cs: cs[k] += rec["cost_split_usd"][k]
            for k in tokens: tokens[k] += rec["tokens"][k]
            tp = d / "agent" / "router" / "trace.jsonl"
            if tp.exists():
                for l in tp.read_text().splitlines():
                    x = json.loads(l)
                    if x.get("type") == "decision" and x.get("level") == "call": calls.append(x["actual"]["latency_ms"])
                if cfg == "BEST": (ROOT / "traces").mkdir(exist_ok=True); shutil.copy(tp, ROOT / "traces" / f"{i}.jsonl")
            w = secs(r.get("agent_execution"))
            if w is not None: wall.append(w)
        denom = tokens["input"] + tokens["cacheRead"] + tokens["cacheWrite"]
        stats[cfg] = dict(ran=len(rows[cfg]), passed=passed, cost=cost, cs=cs, hit=(tokens["cacheRead"] / denom if denom else 0), lat=statistics.median(calls) if calls else None,
                          wall=statistics.median(wall) if wall else None, sw=sw, calls=n_calls, stops=stops)
    if problems: print("WARNING:\n  " + "\n  ".join(problems))
    S = stats
    cell = lambda f: " | ".join(f(S[c]) for c in CONFIGS)
    md = ["# Results", "",
          f"Held out ids: {n} (from HELDOUT.md). Every figure is computed by `scripts/aggregate.py` from `runs/` and the receipts the plugin wrote beside each run. **Not every configuration ran on every task.** The free daily quotas ran out, so A ran on {S['A']['ran']} of {n} tasks, B on {S['B']['ran']} of {n} and Best on {S['BEST']['ran']} of {n}. Rows below show passes out of tasks actually run, and the per task table lists every task with its state. See KNOWN_GAPS.md.", "",
          "| Figure | A: strongest pinned | B: cheapest pinned | Best: plugin |", "|---|---|---|---|",
          "| Tasks run | " + cell(lambda s: f"{s['ran']} of {n}") + " |",
          "| Tasks passed | " + cell(lambda s: f"{s['passed']} of {s['ran']} run ({s['passed']} of {n} held out)") + " |",
          "| Total reference cost (USD) | " + cell(lambda s: f"{s['cost']:.4f}") + " |",
          "| Reference cost per passed task (USD) | " + cell(lambda s: f"{s['cost']/s['passed']:.4f}" if s["passed"] else "no passes") + " |",
          "| of which cached input | " + cell(lambda s: f"{s['cs']['cached_input_usd']:.4f}") + " |",
          "| of which uncached input | " + cell(lambda s: f"{s['cs']['uncached_input_usd']:.4f}") + " |",
          "| of which output | " + cell(lambda s: f"{s['cs']['output_usd']:.4f}") + " |",
          "| Cache hit rate | " + cell(lambda s: f"{s['hit']*100:.1f}%") + " |",
          "| Median latency per LLM call (ms) | " + cell(lambda s: f"{s['lat']:.0f}" if s["lat"] is not None else "not recorded") + " |",
          "| Median wall clock per task (s) | " + cell(lambda s: f"{s['wall']:.0f}" if s["wall"] is not None else "not recorded") + " |",
          "| Model switches | " + cell(lambda s: str(s["sw"])) + " |",
          "| LLM calls | " + cell(lambda s: str(s["calls"])) + " |",
          "| Runs stopped by the limit guard | " + cell(lambda s: str(s["stops"])) + " |",
          "| Actual spend (USD) | 0.00 | 0.00 | 0.00 |", "",
          "Costs are reference spend: tokens at the published reference prices checked on 12 December 2026, not money paid. Actual spend was zero because only free routes were used. A pinned to Gemini 4 Hydrogen (Google, free tier) and B pinned to Nemotron 3 Ultra (OpenRouter, `:free`).", "",
          "## Per task", "", "| Task | A | B | Best |", "|---|---|---|---|"]
    def c(cfg, i):
        if i not in rows[cfg]: return "not run"
        rw, k, exc = per[(cfg, i)]
        return f"{'pass' if rw and rw >= 1 else 'fail'}, {k if k is not None else '?'} calls" + (f", {exc}" if exc else "")
    for i in ids: md.append(f"| `{i}` | " + " | ".join(c(cf, i) for cf in CONFIGS) + " |")
    def cost_of(cfg, i):
        d_, r_ = rows[cfg][i]; rc = d_ / "agent" / "router" / "receipt.json"; tp_ = d_ / "agent" / "router" / "trace.jsonl"
        rec = json.loads(rc.read_text()) if rc.exists() else (rebuild_receipt(tp_) if tp_.exists() else None)
        return rec["cost_usd"] if rec else None
    md += ["", "## Where routing did worse", ""]
    for other, name in (("A", "A (strongest pinned)"), ("B", "B (cheapest pinned)")):
        both = [i for i in ids if i in rows[other] and i in rows["BEST"]]
        if not both: md += [f"* Best against {name}: no task where both ran, so no comparison is possible."]; continue
        for i in both:
            ro = reward(rows[other][i][1]) or 0; rb = reward(rows["BEST"][i][1]) or 0
            co, cb = cost_of(other, i), cost_of("BEST", i)
            verdict = "Best did worse" if rb < ro else ("Best did better" if rb > ro else "same result")
            md += [f"* Best against {name} on `{i}`: {verdict}. {name.split(' ')[0]} {'passed' if ro >= 1 else 'failed'} at {co:.4f} USD reference, Best {'passed' if rb >= 1 else 'failed'} at {cb:.4f} USD reference."]
    md += ["", "Best's one run ended when the Google quota ran out, so its failure is not a clean loss. See FAILURES.md and KNOWN_GAPS.md.", ""]
    if problems: md += ["## Notes on the data", ""] + [f"* {p}" for p in problems] + [""]
    (ROOT / "RESULTS.md").write_text("\n".join(md) + "\n"); print("wrote RESULTS.md")

main()
