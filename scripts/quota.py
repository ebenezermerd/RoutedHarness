#!/usr/bin/env python3
"""Host side preflight: how many calls did each provider take in the last 24 hours, from the traces in runs/.
Usage: scripts/quota.py [--need N --providers gdirect,orfree]   exits 3 if a provider lacks room for N more calls.
Counts every decision and every call error, because a rejected request still counts against a free tier.
"""
import argparse, json, sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
R = Path(__file__).resolve().parent.parent
pol = json.loads((R / "plugin/policy/policy.json").read_text())["guard"]["providers"]
ap = argparse.ArgumentParser(); ap.add_argument("--need", type=int, default=0); ap.add_argument("--providers", default="")
a = ap.parse_args()
cut = datetime.now(timezone.utc) - timedelta(hours=24); used = {p: 0 for p in pol}
since = {p: datetime.fromisoformat(v['since'].replace('Z','+00:00')) for p, v in pol.items() if v.get('since')}
for tp in (R / "runs").rglob("trace.jsonl"):
    for line in tp.read_text().splitlines():
        try: x = json.loads(line)
        except Exception: continue
        if x.get("type") not in ("decision", "call_error"): continue
        if datetime.fromisoformat(x["ts"].replace("Z", "+00:00")) < cut: continue
        if datetime.fromisoformat(x['ts'].replace('Z', '+00:00')) < since.get((x.get('model_ran') or x.get('model') or '').split('/')[0], cut): continue
        m = x.get("model_ran") or x.get("model") or ""
        p = m.split("/")[0]
        if p in used: used[p] += 1 if x.get("level") != "subtask" else x.get("actual", {}).get("calls", 1)
import os
keys = sum(1 for v in ['GEMINI_API_KEY'] + [f'GEMINI_API_KEY_{i}' for i in range(2, 31)] if os.environ.get(v))
if keys > 1: pol['gdirect']['rpd'] *= keys; print(f'gdirect: {keys} keys in the environment, daily room multiplied')
bad = []
for p, lim in pol.items():
    left = lim["rpd"] - used[p]; print(f"{p}: used {used[p]} of {lim['rpd']} in the last 24h, {left} left")
    if p in a.providers.split(",") and left < a.need: bad.append(p)
if bad: print(f"NOT ENOUGH ROOM for {a.need} more calls on: {', '.join(bad)}. Wait, or set QUOTA_OVERRIDE=1 if you know better."); sys.exit(3)
