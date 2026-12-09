# Sources

For each failure mechanism, where it is documented or where I saw it myself. Sources are named by the alias the challenge brief uses. Checked on 9 December 2026 unless it says otherwise.

## Prompt caching prices A (Anthropic prompt caching docs)

Page: platform.claude.com/docs/en/build-with-claude/prompt-caching. I read the page itself, not a summary of it.

- A cache write with the 5 minute lifetime costs 1.25 times the base input price. A one hour write costs 2 times.
- A cache read costs 0.1 times the base input price on most models, 0.05 times on Claude Opus 5.5 and Sonnet 5.5, and 0.025 times on the Fable and Mythos models.
- The default lifetime is 5 minutes and it is refreshed every time the cached content is used.
- The response reports cache tokens in `cache_creation_input_tokens` and `cache_read_input_tokens`.
- Changing the thinking settings always invalidates the cached message blocks. Changing `output_config.effort` can invalidate message blocks, and on some models the tool and system caches too. The docs also tell you to keep effort consistent between calls.

What this means for me: a cache is tied to one provider's prompt prefix, so a model switch starts from a cold prefix, and the docs say that changing effort is not automatically free either. I did not test that against a live key, so for now it is a documented claim and not something I observed.

## Prompt caching prices B (OpenAI prompt caching docs)

Not read yet. I will check how OpenAI reports cached tokens before I rely on any difference between providers.

## Pi extensions

Not read yet. The scenarios that rest on Pi behaviour (a model change taking effect at the next call, thinking blocks dropped after a switch) need this and I have not verified them.

## By scenario

1. The floor that vanished. The mechanism is the router plugin reading the policy floor from one named field, so a renamed field makes the floor read as zero. I took the behaviour from the Sim Hours model router component. I do not yet have an outside source for it, so this one is not cited properly. It is a known gap.
2. Not written yet.
3. Not written yet.
