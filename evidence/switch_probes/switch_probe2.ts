// Probe 2: which hook makes the NEXT request actually use a different model?
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { appendFileSync } from "node:fs";
export default function (pi: ExtensionAPI) {
  const out = process.env.PROBE_OUT || "/tmp/probe2.jsonl";
  const mode = process.env.PROBE_MODE || "context"; // context | turn_start | payload
  const ids = ["gemini-3.1-flash-lite-preview", "gemini-3-flash-preview"];
  let calls = 0;
  const log = (o: any) => appendFileSync(out, JSON.stringify({ mode, ...o }) + "\n");
  const flip = async (ctx: any, where: string) => {
    const id = ids[calls % 2 === 0 ? 1 : 0]; // flip away from the current one
    const m = ctx.modelRegistry.find("google", id);
    const ok = await pi.setModel(m);
    log({ ev: "setModel", where, to: id, ok });
  };
  if (mode === "context") pi.on("context", async (_e: any, ctx: any) => { if (calls >= 1) await flip(ctx, "context"); });
  if (mode === "turn_start") pi.on("turn_start", async (_e: any, ctx: any) => { if (calls >= 1) await flip(ctx, "turn_start"); });
  pi.on("before_provider_request", (e: any, ctx: any) => {
    calls++;
    log({ ev: "request", n: calls, ctxModel: ctx.model?.id, payloadModel: e.payload?.model });
    if (mode === "payload" && calls >= 2) return { ...e.payload, model: ids[1] };
  });
  pi.on("turn_end", (e: any) => log({ ev: "reply", model: e.message?.model, cost: e.message?.usage?.cost?.total }));
}
