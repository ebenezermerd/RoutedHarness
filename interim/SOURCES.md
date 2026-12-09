# Sources

For each failure mechanism, where it is documented or where I saw it myself. Sources are named by the alias the challenge brief uses. Checked on 9 December 2026 unless it says otherwise.

## Prompt caching prices A (Anthropic prompt caching docs)

Page: `platform.claude.com/docs/en/build-with-claude/prompt-caching`. I read the page itself, not a summary of it.

- A cache write with the 5 minute lifetime costs 1.25 times the base input price. A one hour write costs 2 times.
- A cache read costs 0.1 times the base input price on most models, 0.05 times on Claude Opus 5.5 and Sonnet 5.5, and 0.025 times on the Fable and Mythos models.
- The default lifetime is 5 minutes and it is refreshed every time the cached content is used.
- The response reports cache tokens in `cache_creation_input_tokens` and `cache_read_input_tokens`.
- Changing the thinking settings always invalidates the cached message blocks. Changing `output_config.effort` can invalidate message blocks, and on some models the tool and system caches too. The docs also tell you to keep effort consistent between calls.

What this means for me: a cache is tied to one provider's prompt prefix, so a model switch starts from a cold prefix, and the docs say that changing effort is not automatically free either. I did not test that against a live Anthropic key, so for now it is a documented claim and not something I observed.

## Prompt caching prices B (OpenAI prompt caching docs)

Documented in OpenAI's Prompt Caching API docs (`platform.openai.com/docs/guides/prompt-caching`) and pricing docs (`platform.openai.com/docs/pricing`).

- Caching activates automatically for supported models when the shared prompt prefix is at least 1,024 tokens, scaling in 128-token increments.
- Cached input tokens are billed at a discounted rate (50% to 90%+ off uncached input depending on the model), with standard and extended TTL windows.
- Responses report cached tokens inside the `usage` object as `usage.prompt_tokens_details.cached_tokens` (Chat Completions) or `usage.input_tokens_details.cached_tokens` (Responses API).
- What this means for the meter and router: if an upstream API version or provider adapter renames or nests `cached_tokens` under a different field path and the meter fails to read it, the meter counts every token as uncached and inflates reported spend even though the provider's invoice is unchanged.

## Gateway free-tier limits (OpenRouter & Google live runs)

The limits are from OpenRouter's API limits page, which I re-read on 9 December 2026 and which matches the numbers below. The live observations under them came from a Gemini CLI session working on this project with Pi `0.74.0`. I did not run them myself and no log of them is kept in this repo, so treat them as reported, not reproduced:

- Documented OpenRouter `:free` limits: 20 requests/min and 50 requests/day on standard `$0` accounts (1,000 requests/day after $10+ lifetime credits, still capped at 20 RPM).
- Reported from that session, OpenRouter key:
  - `nvidia/nemotron-3-super-120b-a12b:free` returned `404 This model is unavailable for free` (the free slug rotated to paid-only).
  - `nvidia/nemotron-3-ultra-550b-a55b:free` succeeded end-to-end with a `bash` tool call (`1,611` + `1,681` input tokens, `50` + `14` output tokens, `cacheRead: 0`), while Pi still printed a non-zero reference `cost` field in its JSON event log even though `:free` endpoints bill `$0`.
- Reported from that session, Google AI Studio free tier key:
  - `gemini-2.5-flash` returned `404` (`no longer available to new users`, recommending `gemini-3.5-flash-lite` and the Interactions API).
  - `gemini-3-flash-preview` succeeded end-to-end with a `bash` tool call (`1,266` + `1,300` input tokens, `20` + `1` output tokens) and attached opaque `thoughtSignature` tokens to both tool calls and text replies.

## Pi extensions (`pi.setModel`, `model_select`, `before_provider_request`)

Verified by me on 9 December 2026 by reading the installed `@earendil-works/pi-coding-agent` `0.74.0` source (`dist/core/agent-session.js` and `@earendil-works/pi-agent-core` `dist/agent.js`). The live probe in the last bullet came from the same Gemini CLI session and I have not reproduced it:

- `setModel(model)` in `agent-session.js` mutates `this.agent.state.model = model` and emits `model_select`, so `ctx.model` changes immediately.
- However, `Agent.createLoopConfig()` in `agent.js` snapshots `model: this._state.model` by value when `agentLoop()` starts for a user prompt.
- Reported from the live probe: starting a run on `google/gemini-3-flash-preview` and calling `await pi.setModel(openrouter_nemotron)` inside `turn_end` after turn 1 fired `model_select` and updated `ctx.model` to `openrouter/nvidia/nemotron-3-ultra-550b-a55b:free`, **yet on turn 2 inside the same agent run**, `before_provider_request` still carried `payload.model: gemini-3-flash-preview` and the turn 2 response came from Google (`gemini-3-flash-preview`) with a Google `thoughtSignature`.
- What this means: a `pi.setModel()` call made mid-run does not take effect on the next LLM call inside the same `agentLoop`; a router plugin must either switch at `before_agent_start` (between user prompts) or override/handle the outgoing call boundary explicitly.

## By scenario

1. **The floor that vanished (`router`, `policy_field_renamed`):** The router plugin reads the minimum tier floor from one named field in the external policy document; when a policy schema update renames the field, the plugin reads missing/zero and silently routes sensitive `payments/` and `auth/` reviews to the economy tier. Modeled on `software/model-router@1.0.0` in Sim Hours and aligned with the brief's policy-vs-engine separation requirement (observed gap: Sim Hours models the floor as an integer `derive.floor` from a single field lookup, whereas the real plugin will keep a versioned schema check).
2. **The plan that went thin (`router`, `policy_field_renamed`):** A policy service schema update renames the floor field to `tier_minimum`; the router plugin keeps reading the old name, treats the floor as zero and sends planning and review work to the economy model, while a vendor notice about a refreshed premium model snapshot acts as a plausible but wrong decoy. Same mechanism as scenario 1 on a different path and with a different field name and decoy. The mechanism is the `renamed-field-read-as-default` failure mode that the `software/model-router@1.0.0` component in Sim Hours is tagged with. I have no external vendor document for it: it comes from the brief's separation of policy from engine and from how the Sim Hours router reads its floor. I replaced my first idea for this slot, a provider rate limit cut, because Sim Hours has no action that repairs it, so a perfect solve could not be admitted.
3. **The meter that lost the cache (`provider`, `usage_fields_renamed`):** The provider moves the account to a newer API version that names cached input tokens differently in its `usage` object (`Prompt caching prices A` uses `cache_read_input_tokens` / `cache_creation_input_tokens`; `Prompt caching prices B` uses `prompt_tokens_details.cached_tokens` / `input_tokens_details.cached_tokens`), causing the usage meter to read zero cached tokens and bill all input tokens at full rate while the vendor invoice remains unchanged. Grounded in `Prompt caching prices A`, `Prompt caching prices B`, and our live Pi observation that provider `usage` metadata differs across adapters/models (e.g., OpenRouter `:free` reporting reference `cost` vs. `$0` billed).

## References

- **Gateway free-tier limits:** OpenRouter, API limits documentation (`openrouter.ai/docs/api-reference/limits`) and a reported live session on 9 December 2026 (`nvidia/nemotron-3-ultra-550b-a55b:free`, `gemini-3-flash-preview`) that I did not reproduce.
- **Pi extensions:** `@earendil-works/pi-coding-agent` `0.74.0` (`dist/core/extensions/types.d.ts`, `dist/core/agent-session.js`, `@earendil-works/pi-agent-core/dist/agent.js`), verified by my own source reading on 9 December 2026; the live probe is reported, not reproduced.
- **Prompt caching prices A:** Anthropic, Prompt caching developer documentation (`platform.claude.com/docs/en/build-with-claude/prompt-caching`), checked 9 December 2026.
- **Prompt caching prices B:** OpenAI, Prompt caching (`platform.openai.com/docs/guides/prompt-caching`) and API pricing (`platform.openai.com/docs/pricing`), checked 9 December 2026.
