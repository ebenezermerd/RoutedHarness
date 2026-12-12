// Probe 3: install a private clone of the model before the loop starts, then mutate it between calls.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { appendFileSync } from "node:fs";
export default function (pi: ExtensionAPI) {
  const out = process.env.PROBE_OUT || "/tmp/probe3.jsonl";
  const log = (o: any) => appendFileSync(out, JSON.stringify(o) + "\n");
  let live: any = null; let n = 0;
  const ids = ["gemini-3.1-flash-lite-preview", "gemini-3-flash-preview"];
  pi.on("before_agent_start", async (_e: any, ctx: any) => {
    live = { ...ctx.model };
    const ok = await pi.setModel(live);
    log({ ev: "install_clone", ok, id: live.id });
  });
  pi.on("before_provider_request", (e: any, ctx: any) => log({ ev: "request", ctxModel: ctx.model?.id, payloadModel: e.payload?.model }));
  pi.on("turn_end", (e: any, ctx: any) => {
    log({ ev: "reply", model: e.message?.model, in: e.message?.usage?.cost?.input, total: e.message?.usage?.cost?.total });
    n++;
    const target = ctx.modelRegistry.find("google", ids[n % 2]);
    Object.assign(live, { id: target.id, name: target.name, cost: target.cost, contextWindow: target.contextWindow, maxTokens: target.maxTokens });
    log({ ev: "mutate", to: target.id });
  });
}
