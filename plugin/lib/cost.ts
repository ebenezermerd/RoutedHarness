// Switch pricing. All prices come from the live model object (USD per million tokens).
export type Prices = { input: number; output: number; cacheRead: number; cacheWrite: number };
export const pricesOf = (m: any): Prices => ({
  input: m?.cost?.input ?? 0, output: m?.cost?.output ?? 0,
  cacheRead: m?.cost?.cacheRead ?? 0, cacheWrite: m?.cost?.cacheWrite ?? 0,
});
const usd = (tokens: number, perM: number) => (tokens * perM) / 1_000_000;

export type Estimate = {
  cache_warm: boolean; prefix_tokens: number; new_tokens: number; expected_output_tokens: number;
  stay_usd: number; switch_usd: number; extra_now_usd: number;
  stay_steady_usd: number; switch_steady_usd: number; horizon_calls: number; horizon_savings_usd: number;
  pays: boolean; note: string;
};

// Cost of the next call if we keep `cur`, and if we move to `tgt`.
// Warm cache: staying reads the prefix at the cache read price. Switching cannot read the old
// model's cache, so the whole prefix is written (cacheWrite if the provider bills it, else input).
// Cold cache: both options pay to (re)write the prefix.
export function estimate(cur: any, tgt: any, o: {
  prefixTokens: number; newTokens: number; outTokens: number; warm: boolean; horizon: number; sameModel: boolean; outScale?: number;
}): Estimate {
  const c = pricesOf(cur), t = pricesOf(tgt);
  const write = (p: Prices) => (p.cacheWrite > 0 ? p.cacheWrite : p.input);
  const prefixStay = o.warm ? usd(o.prefixTokens, c.cacheRead) : usd(o.prefixTokens, write(c));
  const prefixSwitch = o.sameModel && o.warm ? usd(o.prefixTokens, t.cacheRead) : usd(o.prefixTokens, write(t));
  const tailC = (p: Prices) => usd(o.newTokens, p.input) + usd(o.outTokens, p.output);
  const tailT = (p: Prices) => usd(o.newTokens, p.input) + usd(o.outTokens * (o.outScale ?? 1), p.output);
  const stay = prefixStay + tailC(c);
  const sw = prefixSwitch + tailT(t);
  const steadyC = usd(o.prefixTokens, c.cacheRead) + tailC(c);
  const steadyT = usd(o.prefixTokens, t.cacheRead) + tailT(t);
  const savings = (steadyC - steadyT) * o.horizon;
  const extra = sw - stay;
  return {
    cache_warm: o.warm, prefix_tokens: o.prefixTokens, new_tokens: o.newTokens, expected_output_tokens: o.outTokens,
    stay_usd: stay, switch_usd: sw, extra_now_usd: extra,
    stay_steady_usd: steadyC, switch_steady_usd: steadyT, horizon_calls: o.horizon,
    horizon_savings_usd: savings, pays: savings >= extra,
    note: o.sameModel ? "same model, effort change only" : "model change, prefix cannot reuse the old cache",
  };
}
