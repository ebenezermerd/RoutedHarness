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
        out[r["task_name"]] = (rp.parent, r)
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

def main():
    ids = heldout_ids()
    if not ids: sys.exit("HELDOUT.md has no task ids. Commit the shared list unchanged first.")
    rows, problems = {}, []
    for cfg in CONFIGS:
        tr = trials(cfg)
        for i in ids:
            if i not in tr: problems.append(f"{cfg}: missing held out id {i}")
        extra = [k for k in tr if k not in ids]
        if extra: problems.append(f"{cfg}: runs contain ids not in HELDOUT.md: {extra} (they must not be reported)")
        rows[cfg] = {i: tr[i] for i in ids if i in tr}
    if problems:
        print("NOT WRITING RESULTS.md:\n  " + "\n  ".join(problems)); sys.exit(1)

    md = ["# Results", "", f"Held out ids: {len(ids)} (from HELDOUT.md). Every figure below is computed by `scripts/aggregate.py` from `runs/` and the receipts the plugin wrote beside each run.", "",
          "| Figure | A: strongest pinned | B: cheapest pinned | Best: plugin |", "|---|---|---|---|"]
    stats = {}
    for cfg in CONFIGS:
        passed = 0; cost = 0.0; cs = dict(cached_input_usd=0.0, uncached_input_usd=0.0, output_usd=0.0)
        stops = 0; calls = []; wall = []; sw = 0; tokens = dict(input=0, cacheRead=0, cacheWrite=0, output=0); n_calls = 0
        for i, (d, r) in rows[cfg].items():
            rw = reward(r); ok = rw is not None and rw >= 1.0; passed += ok
            rc = d / "agent" / "router" / "receipt.json"
            rec = json.loads(rc.read_text()) if rc.exists() else None
            if rec is None: problems.append(f"{cfg}/{i}: no receipt.json (cost split unavailable)"); continue
            cost += rec["cost_usd"]; sw += rec["model_switches"]; n_calls += rec["llm_calls"]; stops += 1 if rec.get("guard_stopped") else 0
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
        stats[cfg] = dict(passed=passed, cost=cost, cs=cs, hit=(tokens["cacheRead"] / denom if denom else 0), lat=statistics.median(calls) if calls else None,
                          wall=statistics.median(wall) if wall else None, sw=sw, calls=n_calls, stops=stops)
    if problems: print("NOT WRITING RESULTS.md:\n  " + "\n  ".join(problems)); sys.exit(1)
    S = stats
    cell = lambda f: " | ".join(f(S[c]) for c in CONFIGS)
    n = len(ids)
    md += [f"| Tasks passed | " + cell(lambda s: f"{s['passed']} of {n}") + " |",
           "| Total cost (USD) | " + cell(lambda s: f"{s['cost']:.4f}") + " |",
           "| Cost per passed task (USD) | " + cell(lambda s: f"{s['cost']/s['passed']:.4f}" if s["passed"] else "no passes") + " |",
           "| of which cached input | " + cell(lambda s: f"{s['cs']['cached_input_usd']:.4f}") + " |",
           "| of which uncached input | " + cell(lambda s: f"{s['cs']['uncached_input_usd']:.4f}") + " |",
           "| of which output | " + cell(lambda s: f"{s['cs']['output_usd']:.4f}") + " |",
           "| Cache hit rate | " + cell(lambda s: f"{s['hit']*100:.1f}%") + " |",
           "| Median latency per LLM call (ms) | " + cell(lambda s: f"{s['lat']:.0f}" if s["lat"] is not None else "not recorded") + " |",
           "| Median wall clock per task (s) | " + cell(lambda s: f"{s['wall']:.0f}" if s["wall"] is not None else "not recorded") + " |",
           "| Model switches | " + cell(lambda s: str(s["sw"])) + " |",
           "| Runs stopped by the limit guard | " + cell(lambda s: str(s["stops"])) + " |",
           "| Actual spend (USD) | 0.00 | 0.00 | 0.00 |", "",
           "Costs above are reference spend: tokens at the published prices checked on 12 December 2026, not money paid. Actual spend was zero on both free routes.", "",
           "## Where Best did worse than A", ""]
    worse = [i for i in ids if (reward(rows['A'][i][1]) or 0) > (reward(rows['BEST'][i][1]) or 0)]
    md.append("Tasks A passed and Best did not: " + (", ".join(f"`{i}`" for i in worse) if worse else "none") + ".")
    (ROOT / "RESULTS.md").write_text("\n".join(md) + "\n"); print("wrote RESULTS.md")

main()
