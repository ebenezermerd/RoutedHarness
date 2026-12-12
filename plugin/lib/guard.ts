// Limit and price guard. Pure functions so they can be unit tested.
export type ProviderLimits = { rpm?: number; min_interval_ms?: number; rpd?: number };

// How long to wait before the next request to a provider so its per minute limits are respected.
export function waitMs(history: number[], lim: ProviderLimits | undefined, now: number): number {
  if (!lim) return 0;
  const recent = history.filter((t) => now - t < 60_000);
  const gap = lim.min_interval_ms && recent.length ? Math.max(0, recent[recent.length - 1] + lim.min_interval_ms - now) : 0;
  const perMin = lim.rpm && recent.length >= lim.rpm ? Math.max(0, recent[recent.length - lim.rpm] + 60_000 - now) : 0;
  return Math.max(gap, perMin);
}

// A 429 that will not clear soon (a daily quota) must stop the run, not be retried.
export function isDailyQuota(errorMessage: string): boolean {
  const m = errorMessage ?? "";
  if (/per ?day|PerDay|requests_per_day|daily|free_tier_requests"?\W/i.test(m) && /429|quota|rate/i.test(m)) {
    const r = m.match(/retryDelay\\*"?:?\s*\\*"?(\d+)s/); // e.g. "retryDelay":"13439s"
    if (!r || Number(r[1]) >= 600) return true;
  }
  const r2 = m.match(/retryDelay\\*"?:?\s*\\*"?(\d+)s/);
  return !!r2 && Number(r2[1]) >= 900;
}

export type Caps = { max_calls_per_task: number; max_reference_usd_per_task: number };
export function capHit(calls: number, referenceUsd: number, caps: Caps): string | null {
  if (calls >= caps.max_calls_per_task) return `max_calls_per_task ${caps.max_calls_per_task} reached`;
  if (referenceUsd >= caps.max_reference_usd_per_task) return `max_reference_usd_per_task ${caps.max_reference_usd_per_task} reached`;
  return null;
}

// Paid routes are refused outright: every provider in the ladder must be on the free list.
export function paidRouteProblem(ladder: { model: string }[], freeProviders: Record<string, boolean>): string | null {
  for (const r of ladder) { const p = r.model.split("/")[0]; if (!freeProviders[p]) return `provider ${p} is not on the free list`; }
  return null;
}

// Key rotation for a provider whose free quota is per project. Keys come from the environment
// (BASE, BASE_2, BASE_3 ...). Only the index is ever logged, never the key itself.
export function keyRing(env: Record<string, string | undefined>, base: string): string[] {
  const keys: string[] = []; if (env[base]) keys.push(env[base] as string);
  for (let i = 2; i <= 30; i++) { const k = env[`${base}_${i}`]; if (k) keys.push(k); }
  return [...new Set(keys)];
}

// Any 429 that says the project's quota is used up. Google does not say whether it is per day or per minute in the short text,
// so the guard treats it as a reason to try the next key (another project) rather than to keep retrying the same one.
export function isQuotaExceeded(errorMessage: string): boolean {
  const m0 = (errorMessage ?? "").replace(/\\n/g, " ");
  const short = m0.match(/(?:retry in|retryDelay\W+)\s*(?:(\d+)h)?(?:(\d+)m)?([\d.]+)s/i); // "Please retry in 7.7s" is a per minute limit
  if (short && !short[1] && !short[2] && Number(short[3]) < 120) return false;
  return /429/.test(errorMessage ?? "") && /exceeded your current quota|RESOURCE_EXHAUSTED|free-models-per-day/i.test(errorMessage ?? "");
}

// A reply cut off mid stream. Pi's own retry list does not cover it, so the plugin asks the model to continue, a few times at most.
export function isStreamCutoff(errorMessage: string): boolean {
  return /incomplete json|unexpected end of json|stream (ended|closed) (early|unexpectedly)|premature close/i.test(errorMessage ?? "");
}

// The OpenRouter account holds paid credit, so only models whose id ends in ":free" may ever be called on it.
export function nonFreeOpenRouterModel(provider: string, modelId: string): boolean {
  return provider === "orfree" && !/:free$/.test(modelId ?? "");
}
