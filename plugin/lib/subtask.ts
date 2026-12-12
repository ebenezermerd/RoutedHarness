import { spawn } from "node:child_process";
import { Type } from "typebox";

// Level 2 routing: hand a sub-task to a fresh context. The child receives ONLY the written spec
// (no history), so there is no warm cache to lose and the switch is free. It runs with no
// extensions, so it cannot route again.
export function runChild(opts: { cwd: string; model: string; effort: string; spec: string; timeoutS: number; signal?: AbortSignal }):
  Promise<{ text: string; usage: any; calls: number; ms: number; ok: boolean; error?: string }> {
  const prompt = "You are a sub-agent with a fresh context and no history. Do exactly what the spec asks, then reply with a concise report of what you found or changed.\n\nSPEC:\n" + opts.spec;
  const args = ["--print", "--mode", "json", "--no-session", "--no-extensions", "--model", opts.model, "--thinking", opts.effort, prompt];
  const t0 = Date.now();
  return new Promise((resolve) => {
    const p = spawn("pi", args, { cwd: opts.cwd, stdio: ["ignore", "pipe", "pipe"], env: process.env });
    let out = "", err = "";
    const timer = setTimeout(() => p.kill("SIGKILL"), opts.timeoutS * 1000);
    opts.signal?.addEventListener("abort", () => p.kill("SIGKILL"));
    p.stdout.on("data", (d) => (out += d)); p.stderr.on("data", (d) => (err += d));
    p.on("close", (code) => {
      clearTimeout(timer);
      const usage = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, cost: 0 }; let text = "", calls = 0;
      for (const line of out.split("\n")) {
        try {
          const e = JSON.parse(line);
          if (e.type === "message_end" && e.message?.role === "assistant") {
            calls++; const u = e.message.usage ?? {};
            usage.input += u.input ?? 0; usage.output += u.output ?? 0; usage.cacheRead += u.cacheRead ?? 0;
            usage.cacheWrite += u.cacheWrite ?? 0; usage.cost += u.cost?.total ?? 0;
            const t = (e.message.content ?? []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("\n");
            if (t) text = t;
          }
        } catch {}
      }
      resolve({ text, usage, calls, ms: Date.now() - t0, ok: code === 0 && !!text, error: code === 0 ? undefined : (err || out).slice(-400) });
    });
  });
}

export const delegateSchema = Type.Object({
  spec: Type.String({ description: "A self contained written spec: the goal, the files or commands that matter, what is already known, constraints, and what a finished answer looks like." }),
});
