// Probe: does pi.setModel() called in turn_end take effect on the very next LLM call?
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { appendFileSync } from "node:fs";
export default function (pi: ExtensionAPI) {
  const out = process.env.PROBE_OUT || "/tmp/probe.jsonl";
  const alt = [["google", "gemini-3.1-flash-lite-preview"], ["google", "gemini-3-flash-preview"]];
  let n = 0;
  pi.on("before_provider_request", (e: any, ctx: any) => {
    appendFileSync(out, JSON.stringify({ ev: "before_provider_request", ctxModel: ctx.model?.id, payloadModel: e.payload?.model ?? null }) + "\n");
  });
  pi.on("turn_end", async (e: any, ctx: any) => {
    const m = e.message;
    appendFileSync(out, JSON.stringify({ ev: "turn_end", turn: e.turnIndex, replyModel: m?.model, usage: m?.usage?.input }) + "\n");
    n++;
    const [p, id] = alt[n % 2];
    const model = ctx.modelRegistry.find(p, id);
    const ok = await pi.setModel(model);
    appendFileSync(out, JSON.stringify({ ev: "setModel", to: id, ok }) + "\n");
  });
}
