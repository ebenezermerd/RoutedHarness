// Mid run model switching.
// FINDING (Pi 0.74.0, see DESIGN.md and tests/): pi.setModel() inside a running prompt updates the
// UI state only. The agent loop keeps the model object it captured when the prompt started. So we
// install a private clone of the model before the loop starts and change that clone between calls.
const FIELDS = ["id", "name", "api", "provider", "baseUrl", "reasoning", "thinkingLevelMap", "input", "cost", "contextWindow", "maxTokens", "headers", "compat"];

export class Switcher {
  live: any = null;
  async install(pi: any, ctx: any) {
    if (!ctx.model) return false;
    this.live = { ...ctx.model };
    return await pi.setModel(this.live);
  }
  apply(target: any) { for (const k of FIELDS) { if (k in target) this.live[k] = target[k]; else delete this.live[k]; } }
  get id() { return this.live ? `${this.live.provider}/${this.live.id}` : null; }
}

// Compatibility shim (the only place the plugin touches an outgoing request outside a sub-task).
// After a model change Pi drops the other model's thoughtSignature from earlier tool calls, and
// Gemini 3 rejects the history with a 400. Google documents a dummy value for this exact handoff.
export function gemini3Shim(payload: any, model: any): { payload: any; patched: number } {
  if (!payload?.contents || !/^gemini-[34]/.test(String(model?.id ?? ""))) return { payload, patched: 0 };
  let patched = 0;
  const contents = payload.contents.map((c: any) => {
    if (c.role !== "model") return c;
    return { ...c, parts: (c.parts ?? []).map((p: any) => {
      if (p.functionCall && !p.thoughtSignature) { patched++; return { ...p, thoughtSignature: "skip_thought_signature_validator" }; }
      return p;
    }) };
  });
  return patched ? { payload: { ...payload, contents }, patched } : { payload, patched: 0 };
}
