#!/usr/bin/env python3
"""Brier score of PREDICTIONS.md against FAILURES.md.
PREDICTIONS.md lines:  `<scenario-key>: <probability>`  under the heading "Final predictions".
FAILURES.md lines:     `<scenario-key>: happened` or `<scenario-key>: did not happen`.
"""
import re, sys
from pathlib import Path
R = Path(__file__).resolve().parent.parent
pred = dict(re.findall(r"^- \*\*(\w+)\*\*: ([01](?:\.\d+)?)", (R / "PREDICTIONS.md").read_text().split("## Final predictions")[-1], re.M))
fail = dict((k, v.strip() == "happened") for k, v in re.findall(r"^- \*\*(\w+)\*\*: (happened|did not happen)", (R / "FAILURES.md").read_text(), re.M))
rows = [(k, float(p), 1.0 if fail[k] else 0.0) for k, p in pred.items() if k in fail]
if len(rows) != len(pred): sys.exit(f"unmatched keys: predicted {list(pred)} vs observed {list(fail)}")
for k, p, o in rows: print(f"{k}: p={p} outcome={int(o)} sq_err={(p-o)**2:.4f}")
print(f"Brier score = {sum((p-o)**2 for _,p,o in rows)/len(rows):.4f} (0 perfect, 0.25 = always guessing 0.5)")
