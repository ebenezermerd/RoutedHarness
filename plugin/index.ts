import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";
import { loadPolicy, decide } from "./lib/policy.ts";
import { ENGINES } from "./lib/engines.ts";
import { Signals } from "./lib/signals.ts";
import { Switcher, gemini3Shim } from "./lib/switcher.ts";
import { Trace } from "./lib/trace.ts";
import { estimate, pricesOf } from "./lib/cost.ts";
import { runChild, delegateSchema } from "./lib/subtask.ts";
import type { Features } from "./lib/types.ts";
import { waitMs, isDailyQuota, isQuotaExceeded, isStreamCutoff, nonFreeOpenRouterModel, capHit, paidRouteProblem, keyRing } from "./lib/guard.ts";

const here = dirname(fileURLToPath(import.meta.url));
const median = (a: number[]) => (a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] : 0);
const splitId = (s: string) => { const i = s.indexOf("/"); return [s.slice(0, i), s.slice(i + 1)] as const; };

export default function (pi: any) {
  const policyPath = process.env.ROUTER_POLICY || join(here, "policy", "policy.json");
  const policy = loadPolicy(policyPath);
  const engineName = process.env.ROUTER_ENGINE || policy.engine;
  let engine = ENGINES[engineName] ?? ENGINES.rules;
  const L = policy.ladder as any[];

  const observe = process.env.ROUTER_MODE === "observe"; // A and B: log usage and latency only, never route
  let enabled = process.env.ROUTER === "off" ? false : true;
  let pinned: string | null = null;
  let trace: Trace; let sig: Signals; const sw = new Switcher();
  let cur = policy.start_rung as number; let started = false;
  let calls = 0, callsSinceSwitch = 99, spend = 0, switches = 0, lastEnd = 0, t0 = 0, promptChars = 0;
  let signalsActive = 0, rungChangedAt = 0, errors = 0, prefix = 0, prevPrefix = 0, newMean = 1500, outMean = 400, compactions = 0, shimPatched = 0;
  const G = policy.guard; const hist: Record<string, number[]> = {}; const exhausted = new Set<string>(); let guardStopped = false; let throttledMs = 0;
  const provOf = (rung: number) => L[rung].model.split("/")[0];
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const KEYENV: Record<string, string> = { gdirect: "GEMINI_API_KEY", orfree: "OPENROUTER_API_KEY" };
  const rings: Record<string, string[]> = { gdirect: keyRing(process.env, "GEMINI_API_KEY"), orfree: keyRing(process.env, "OPENROUTER_API_KEY") };
  const ringPos: Record<string, number> = { gdirect: 0, orfree: 0 };
  // Move to the next key of the same provider (a different project has its own free quota).
  const rotateKey = (prov: string) => { const r = rings[prov]; if (!r || ringPos[prov] + 1 >= r.length) return false; ringPos[prov]++; process.env[KEYENV[prov]] = r[ringPos[prov]]; return true; };
  let streamRetries = 0;
  let pending: any = null; const latencies: number[] = []; const records: any[] = [];
  const byModel = new Map<string, { calls: number; cost: number }>(); const tot = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, cost: 0 }; const split = { cached_input_usd: 0, uncached_input_usd: 0, output_usd: 0 };

  const modelOf = (ctx: any, rung: number) => { const [p, id] = splitId(L[rung].model); return ctx.modelRegistry.find(p, id); };
  const warm = (m: any) => lastEnd > 0 && (Date.now() - lastEnd) / 1000 < (policy.cache.ttl_seconds_by_provider[m?.provider] ?? 300);
  const features = (level: "call" | "subtask"): Features => ({
    rung: cur, calls, failedCommands: sig.failedCommands, failingTests: sig.failingTests, repeatedEdits: sig.repeatedEdits,
    noProgressTurns: sig.noProgressTurns, cleanTurns: sig.cleanTurns, prefixTokens: prefix, signalsActive, promptChars, sensitive: [...sig.sensitive], level,
  });
  const out = (ctx: any) => process.env.ROUTER_OUT_DIR || join(ctx.cwd ?? process.cwd(), ".pi-router");

  const stopRun = (ctx: any, reason: string) => {
    if (guardStopped) return; guardStopped = true;
    trace?.write({ type: "guard_stop", reason, calls, reference_usd: tot.cost, note: "run stopped by the guard, not by the model" });
    try { ctx.abort(); } catch {}
  };

  pi.on("session_start", async (_e: any, ctx: any) => {
    trace = new Trace(out(ctx), `${Date.now().toString(36)}`);
    sig = new Signals(policy.floors, policy.signals);
    trace.write({ type: "session_start", policy_version: policy.version, engine: engine.name, enabled, pi_cwd: ctx.cwd });
  });

  // Level 1a: first call of the prompt. Install the private model clone and pick the start rung.
  pi.on("before_agent_start", async (e: any, ctx: any) => {
    if (started || !enabled) return;
    const startProv = ctx.model?.provider as string; const probe = observe ? (G.free_providers[startProv] ? null : `provider ${startProv} is not on the free list`) : paidRouteProblem(L, G.free_providers);
    if (probe) { stopRun(ctx, `paid route refused: ${probe}`); return; }
    started = true; promptChars = (e.prompt ?? "").length; sig.noteText(e.prompt ?? "");
    pinned = ctx.model ? `${ctx.model.provider}/${ctx.model.id}` : null;
    if (observe) { pending = { call: 0, level: "call", engine: { name: "none", inputs: {}, output: {} }, policy: { version: policy.version, rule: "OBSERVE_ONLY", applied: false, trail: [] }, estimate: null, model: pinned, effort: pi.getThinkingLevel() }; return; }
    const ok = await sw.install(pi, ctx);
    cur = policy.start_rung;
    const adv = engine.advise({ ...features("call"), rung: cur });
    const d = decide(policy, adv, { cur, calls: 99, callsSinceSwitch: 99, callsSinceRungChange: 99, signalsActive: 0, cleanTurns: 0, sensitive: [...sig.sensitive], spentUsd: 0, cacheWarm: false,
      priceCheck: () => ({ pays: true, extra: 0, sameModel: false }) });
    cur = d.to_rung; const tgt = modelOf(ctx, cur);
    if (tgt) { sw.apply(tgt); pi.setThinkingLevel(L[cur].effort); }
    pending = { call: 0, level: "call", engine: { name: engine.name, inputs: features("call"), output: adv }, policy: { version: policy.version, ...d },
      estimate: null, model: sw.id, effort: L[cur].effort, clone_installed: ok };
  });

  pi.on("tool_call", (e: any) => { if (enabled && sig) sig.onToolCall(e.toolName, e.input); });
  pi.on("tool_result", (e: any) => {
    if (!enabled || !sig) return;
    const text = (e.content ?? []).map((c: any) => c.text ?? "").join("\n");
    sig.onToolResult(e.toolName, !!e.isError, text);
  });

  pi.on("before_provider_request", async (e: any, ctx: any) => {
    if (!enabled || guardStopped) return;
    const prov = (ctx.model?.provider ?? "") as string;
    if (nonFreeOpenRouterModel(prov, String(ctx.model?.id ?? ""))) { stopRun(ctx, `refused: ${ctx.model?.id} is not a :free model and the account holds paid credit`); return; }
    const hit = capHit(calls, tot.cost, G);
    if (hit) { stopRun(ctx, hit); return; }
    if (exhausted.has(prov) && (observe || !L.some((r: any, i: number) => !exhausted.has(provOf(i))))) { stopRun(ctx, `daily quota exhausted for ${prov}`); return; }
    const h = (hist[prov] ??= []); const w = waitMs(h, G.providers?.[prov], Date.now());
    if (w > 0) { throttledMs += w; if (pending) pending.throttled_ms = w; await sleep(w); }
    h.push(Date.now()); if (h.length > 200) h.splice(0, h.length - 200);
    t0 = Date.now();
    if (observe) return;
    if (!sw.live) return;
    let payload = e.payload;
    if (policy.compat.gemini3_dummy_thought_signature) {
      const r = gemini3Shim(payload, sw.live); payload = r.payload; shimPatched += r.patched;
      if (pending) pending.shim_patched_parts = (pending.shim_patched_parts ?? 0) + r.patched;
    }
    if (pending) {
      const th = payload?.config?.thinkingConfig ?? payload?.reasoning ?? payload?.reasoning_effort ?? null;
      pending.thinking_in_payload = th;
      const lvl = String(th?.thinkingLevel ?? th?.effort ?? th ?? "").toLowerCase();
      pending.effort_applied = lvl ? lvl === String(pending.effort).toLowerCase() : null;
    }
    return payload === e.payload ? undefined : payload;
  });

  // Level 1b: between calls. Record what the call actually used, then decide the next call.
  pi.on("turn_end", async (e: any, ctx: any) => {
    if (!enabled || !pending) return;
    const m = e.message; const u = m?.usage ?? {}; const cost = u.cost?.total ?? 0;
    if (m?.stopReason === "error" || m?.stopReason === "aborted") {
      const msg = String(m.errorMessage ?? ""); const prov = String(sw.live?.provider ?? ctx.model?.provider ?? "");
      if ((isDailyQuota(msg) || isQuotaExceeded(msg)) && rotateKey(prov)) {
        trace.write({ type: "guard_switch", rule: "R_GUARD_KEY_ROTATED", provider: prov, key_index: ringPos[prov], keys_total: rings[prov].length, note: "daily quota hit, moved to the next key (another project)" });
      } else if (isDailyQuota(msg) || isQuotaExceeded(msg)) {
        exhausted.add(prov);
        const alt = L.findIndex((r: any, i: number) => !exhausted.has(provOf(i)));
        if (!observe && alt >= 0 && sw.live) {
          const tgt = modelOf(ctx, alt); if (tgt) { sw.apply(tgt); cur = alt; rungChangedAt = calls; switches++; callsSinceSwitch = 0; }
          trace.write({ type: "guard_switch", rule: "R_GUARD_PROVIDER_EXHAUSTED", exhausted: prov, to: sw.id, note: "daily quota hit, moved to the other provider" });
        } else stopRun(ctx, `daily quota exhausted for ${prov} and no other provider has room`);
      }
      let retried = false;
      if (!guardStopped && isStreamCutoff(msg) && streamRetries < 3) {
        streamRetries++; retried = true;
        trace.write({ type: "guard_retry", rule: "R_GUARD_STREAM_CUTOFF_RETRY", attempt: streamRetries, note: "reply was cut off mid stream, asked the model to continue" });
        setTimeout(() => { try { pi.sendUserMessage("Your last reply was cut off. Please continue from where you stopped.", { deliverAs: "followUp" }); } catch {} }, 1500);
      }
      errors++; trace.write({ type: "call_error", retried, call_attempt: calls + 1, model: sw.id, stop_reason: m.stopReason, error: String(m.errorMessage ?? "").slice(0, 2000), note: "not counted as a routed call" });
      return;
    }
    const lat = t0 ? Date.now() - t0 : 0; latencies.push(lat);
    const used = (u.input ?? 0) + (u.cacheRead ?? 0) + (u.cacheWrite ?? 0);
    calls++; spend += cost; lastEnd = Date.now(); callsSinceSwitch++;
    tot.input += u.input ?? 0; tot.output += u.output ?? 0; tot.cacheRead += u.cacheRead ?? 0; tot.cacheWrite += u.cacheWrite ?? 0; tot.cost += cost;
    split.cached_input_usd += u.cost?.cacheRead ?? 0; split.uncached_input_usd += (u.cost?.input ?? 0) + (u.cost?.cacheWrite ?? 0); split.output_usd += u.cost?.output ?? 0;
    const k = `${m?.provider}/${m?.model}`; const b = byModel.get(k) ?? { calls: 0, cost: 0 }; b.calls++; b.cost += cost; byModel.set(k, b);
    if (calls > 1) newMean = Math.round((newMean * (calls - 1) + Math.max(0, used - prevPrefix)) / calls);
    outMean = Math.round((outMean * (calls - 1) + (u.output ?? 0)) / calls); prevPrefix = prefix = used + (u.output ?? 0);
    const chosen = pending.estimate ? (pending.policy.applied ? pending.estimate.switch_usd : pending.estimate.stay_usd) : null;
    const rec = { type: "decision", ...pending, call: calls, model_ran: k, effort_set: observe ? pi.getThinkingLevel() : L[cur].effort,
      actual: { usage: { input: u.input, output: u.output, cacheRead: u.cacheRead, cacheWrite: u.cacheWrite }, cost_usd: cost, latency_ms: lat, estimate_chosen_usd: chosen,
        estimate_error_usd: chosen == null ? null : cost - chosen } };
    trace.write(rec); records.push(rec);

    if (observe) { pending = { call: calls + 1, level: "call", engine: { name: "none", inputs: {}, output: {} }, policy: { version: policy.version, rule: "OBSERVE_ONLY", applied: false, trail: [] }, estimate: null, model: pinned, effort: pi.getThinkingLevel() }; return; }
    const active = sig.endTurn(); signalsActive = active;
    const curModel = sw.live; const adv = engine.advise({ ...features("call"), rung: cur });
    let lastEst: any = null;
    const d = decide(policy, adv, { cur, calls, callsSinceSwitch, callsSinceRungChange: calls - rungChangedAt, signalsActive: active, cleanTurns: sig.cleanTurns, sensitive: [...sig.sensitive], spentUsd: spend, cacheWarm: warm(curModel),
      priceCheck: (to: number) => {
        const tgt = modelOf(ctx, to); const same = L[to].model === L[cur].model;
        lastEst = estimate(curModel, tgt, { prefixTokens: prefix, newTokens: newMean, outTokens: outMean, warm: warm(curModel), horizon: policy.no_switch.payback_horizon_calls, sameModel: same, outScale: policy.effort_change_applies_mid_run ? (policy.effort_output_multiplier[L[to].effort] ?? 1) / (policy.effort_output_multiplier[L[cur].effort] ?? 1) : 1 });
        return { pays: lastEst.pays, extra: lastEst.extra_now_usd, sameModel: same };
      } });
    if (d.applied && exhausted.has(provOf(d.to_rung))) { d.applied = false; d.to_rung = cur; d.rule = "R_GUARD_PROVIDER_EXHAUSTED"; d.trail.push("target provider is out of daily quota"); }
    const next: any = { call: calls + 1, level: "call", engine: { name: engine.name, inputs: features("call"), output: adv }, policy: { version: policy.version, ...d }, estimate: lastEst };
    if (d.applied) {
      const tgt = modelOf(ctx, d.to_rung);
      if (tgt) {
        const modelChange = L[d.to_rung].model !== L[cur].model;
        if (modelChange) { sw.apply(tgt); switches++; callsSinceSwitch = 0; }
        pi.setThinkingLevel(L[d.to_rung].effort); cur = d.to_rung; rungChangedAt = calls;
      }
    }
    next.model = sw.id; next.effort = L[cur].effort; pending = next;
  });

  pi.on("session_before_compact", (e: any) => {
    // A compaction rewrites the prefix, so the provider cache is cold on the next call.
    lastEnd = 0; compactions++;
    trace?.write({ type: "compaction", note: "treated as cache reset: next call priced cold", tokens_before: e?.preparation?.tokensBefore ?? null });
  });

  const receipt = (ctx: any) => {
    const base = ctx.modelRegistry.find(...splitId(policy.baseline_model_for_receipt)); const bp = pricesOf(base);
    const per = (t: number, p: number) => (t * p) / 1_000_000;
    const stayCost = per(tot.input, bp.input) + per(tot.output, bp.output) + per(tot.cacheRead, bp.cacheRead) + per(tot.cacheWrite, bp.cacheWrite);
    const denom = tot.input + tot.cacheRead + tot.cacheWrite;
    return { type: "receipt", policy_version: policy.version, engine: engine.name, llm_calls: calls, model_switches: switches, compactions,
      model_mix: Object.fromEntries([...byModel.entries()].map(([k, v]) => [k, v])), cost_usd: tot.cost, cost_split_usd: { ...split }, cache_hit_rate: denom ? tot.cacheRead / denom : 0,
      tokens: { ...tot }, median_call_latency_ms: median(latencies),
      estimated_cost_if_pinned_to_baseline_usd: stayCost, baseline_model: policy.baseline_model_for_receipt, estimate_label: "ESTIMATE: same tokens repriced at the baseline model's rates, same cache split. Not measured.",
      gemini3_shim_patched_parts: shimPatched, error_turns_not_counted: errors, guard_stopped: guardStopped, guard_throttled_ms: throttledMs, exhausted_providers: [...exhausted] };
  };
  let lastReceiptCalls = -1;
  const finish = (ctx: any) => { if (!trace || !calls) return; const r = receipt(ctx); if (calls !== lastReceiptCalls) { trace.write(r); lastReceiptCalls = calls; } trace.json("receipt.json", r); return r; };
  pi.on("agent_end", async (_e: any, ctx: any) => { if (!enabled) return; const r = finish(ctx); if (r && ctx.hasUI) ctx.ui.notify(`Route receipt: ${r.llm_calls} calls, $${r.cost_usd.toFixed(4)}, ${r.model_switches} switches, cache hit ${(r.cache_hit_rate * 100).toFixed(0)}%`, "info"); });
  pi.on("session_shutdown", async (_e: any, ctx: any) => { if (enabled) finish(ctx); });

  pi.registerCommand("route", {
    description: "Explain recent routing decisions. /route off [model] pins one model. /route on resumes. /route policy shows the policy.",
    handler: async (args: string, ctx: any) => {
      const a = (args ?? "").trim().split(/\s+/); const say = (s: string) => ctx.ui.notify(s, "info");
      if (a[0] === "off") {
        enabled = false; const target = a[1] ? a[1] : pinned;
        if (target) { const [p, id] = splitId(target); const m = ctx.modelRegistry.find(p, id); if (m) { if (sw.live) sw.apply(m); await pi.setModel(sw.live ?? m); } }
        trace?.write({ type: "routing_off", pinned: target });
        return say(`Routing is OFF. Pinned to ${target ?? "the current model"}. No further switches.`);
      }
      if (a[0] === "on") { enabled = true; return say("Routing is ON."); }
      if (a[0] === "policy") return say(`Policy v${policy.version}, engine ${engine.name}. File: ${policyPath}`);
      const last = records.slice(-5); if (!last.length) return say("No routing decisions yet.");
      say(last.map((r) => `Call ${r.call}: ran ${r.model_ran} (${r.effort_set}). Rule ${r.policy.rule}. ${r.policy.trail.join(", ") || "no change"}. Cost $${(r.actual.cost_usd ?? 0).toFixed(4)}${r.estimate ? `, stay est $${r.estimate.stay_usd.toFixed(4)} vs switch est $${r.estimate.switch_usd.toFixed(4)}` : ""}.`).join("\n"));
    },
  });

  // Level 2: sub-task with a fresh context and a written spec.
  if (policy.subtask.enabled && process.env.ROUTER_CHILD !== "1") {
    pi.registerTool({
      name: "delegate", label: "Delegate sub-task",
      description: "Hand a self contained sub-task to a fresh agent that sees only your written spec, not this conversation. Use for focused research or checks that do not need the history.",
      promptSnippet: "Delegate a self contained sub-task to a fresh, cheaper context",
      promptGuidelines: ["Use delegate for a focused, read heavy sub-task (for example finding where a function is used) and write a complete spec, because the sub-agent cannot see this conversation."],
      parameters: delegateSchema,
      async execute(_id: string, params: any, signal: any, _u: any, ctx: any) {
        const spec: string = params.spec; const s2 = new Signals(policy.floors, policy.signals); s2.noteText(spec);
        const f: Features = { rung: policy.subtask.default_rung, calls: 0, failedCommands: 0, failingTests: 0, repeatedEdits: 0, noProgressTurns: 0, cleanTurns: 0, prefixTokens: Math.ceil(spec.length / 4), promptChars: spec.length, sensitive: [...s2.sensitive], level: "subtask" };
        const adv = engine.advise(f);
        const d = decide(policy, adv, { cur: policy.subtask.default_rung, calls: 99, callsSinceSwitch: 99, callsSinceRungChange: 99, signalsActive: 0, cleanTurns: 0, sensitive: f.sensitive, spentUsd: spend, cacheWarm: false, priceCheck: () => ({ pays: true, extra: 0, sameModel: false }) });
        const r = await runChild({ cwd: ctx.cwd, model: L[d.to_rung].model, effort: L[d.to_rung].effort, spec, timeoutS: policy.subtask.timeout_seconds, signal });
        spend += r.usage.cost; tot.cost += r.usage.cost;
        trace.write({ type: "decision", level: "subtask", engine: { name: engine.name, inputs: f, output: adv }, policy: { version: policy.version, ...d },
          context_received: { history: false, spec_chars: spec.length, note: "child sees only the spec, cold cache, no extensions" }, model_ran: L[d.to_rung].model, effort_set: L[d.to_rung].effort,
          actual: { usage: r.usage, cost_usd: r.usage.cost, latency_ms: r.ms, calls: r.calls, ok: r.ok, error: r.error ?? null } });
        return { content: [{ type: "text", text: r.ok ? r.text.slice(0, 8000) : `Sub-task failed: ${r.error}` }], details: { model: L[d.to_rung].model, cost_usd: r.usage.cost } };
      },
    });
  }
}
