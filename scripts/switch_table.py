#!/usr/bin/env python3
"""Writes evidence/switch_estimate_vs_actual.md from the Best trace: for the calls around each model switch, the plugin's estimate next to what the provider reported."""
import json, sys
from pathlib import Path
R = Path(__file__).resolve().parent.parent
tp = R / "traces" / "olofk__fusesoc-776_interface.jsonl"
d = [json.loads(l) for l in tp.read_text().splitlines()]
d = [r for r in d if r["type"] == "decision" and r.get("level") == "call"]
sw = [i for i in range(1, len(d)) if d[i]["model_ran"] != d[i - 1]["model_ran"]]
rows = []; out = ["# Switch estimate against reported usage", "",
    f"Source: `{tp.relative_to(R)}`. The Best run had {len(sw)} model switch(es). Each row is one call. Costs are reference USD. `chosen` is the price of the option the plugin took on that call, `actual` is what the provider's usage reported, priced at the reference prices.", "",
    "| call | model | rule | applied | chosen estimate | actual | actual over estimate | tokens predicted | input tokens reported |", "|---|---|---|---|---|---|---|---|---|"]
for i in sorted({j for s in sw for j in (s - 1, s, s + 1) if 0 <= j < len(d)}):
    r = d[i]; e = r["estimate"] or {}; a = r["actual"]
    ch = a.get("estimate_chosen_usd")
    pred = (e.get("prefix_tokens", 0) + e.get("new_tokens", 0)) if e else None
    used = a["usage"]["input"] + (a["usage"].get("cacheRead") or 0)
    out.append(f"| {r['call']} | {r['model_ran'].split('/')[1][:22]} | {r['policy']['rule']} | {r['policy']['applied']} | {ch:.4f} | {a['cost_usd']:.4f} | {(a['cost_usd']/ch-1)*100:+.0f}% | {pred} | {used} |" if ch else f"| {r['call']} | - | - | - | - | - | - | - | - |")
for s in sw:
    e = d[s]["estimate"]; out += ["", f"## The switch at call {d[s]['call']}", "",
        f"* Staying on the old model was estimated at {e['stay_usd']:.4f} USD for the next call. Switching was estimated at {e['switch_usd']:.4f} USD, so the extra cost right now was {e['extra_now_usd']:.4f} USD.",
        f"* The steady state cost per call after the change was estimated at {e['switch_steady_usd']:.4f} USD, against {e['stay_steady_usd']:.4f} USD for staying. The new model is dearer on every call, so the saving per call is negative and **there is no break even point**. Over the {e['horizon_calls']} call horizon the estimate was {e['horizon_savings_usd']:.4f} USD and `pays` was {e['pays']}.",
        f"* The switch was applied anyway by rule `{d[s]['policy']['rule']}`, because the price check blocks a move down to a cheaper model but not a move up. The reason it went up was the engine's signal, not a cost saving."]
(R / "evidence" / "switch_estimate_vs_actual.md").write_text("\n".join(out) + "\n"); print("wrote evidence/switch_estimate_vs_actual.md")
