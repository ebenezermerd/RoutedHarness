# Predictions

Written on Dec 9 before any scenario result came back, and before the plugin exists. The plugin is not built yet, so every number here is a guess about the design I intend to build, not a measurement. I will mark each one right or wrong once the runs are in.

The question for each scenario is the same one. If the Routed Harness plugin were running on Copperline's platform when this happened, how likely is it that its own trace and the `/route` command would let a person or an agent find the cause in the first hour?

## The floor that vanished

Probability the plugin's trace exposes the cause in the first hour: **0.8**.

A policy schema update renames the floor field, the router plugin keeps reading the old name, and reviews on payments quietly run on the economy tier. This is the failure my own plugin is most exposed to, because the plugin also reads its floor from a policy file. The design keeps the policy in its own file, separate from the decision engines, and every routed call writes a JSONL line with the tier it chose and the floor it read. So a floor of zero next to a path named review shows up as one line, not a hunt. I lose twenty points because the line only helps if someone reads it, and the saving looks good on the dashboard, which is exactly why nobody goes looking.

## The plan that went thin

Probability the plugin's trace exposes the cause in the first hour: **0.75**.

This replaced my first idea, a provider rate limit cut, which the platform could not admit because no component has an action that repairs a limit. The new one is a second plugin side failure. A policy schema update renames the floor field to tier_minimum, the router keeps reading the old name, and planning and review work quietly runs on the economy model. The decoy is a vendor notice that the premium model moved to a refreshed snapshot, which makes a rushed reader blame the vendor for thin plans. My plugin reads its floor from a policy file and logs the tier and the floor it read on every routed call, so a floor of zero next to a plan path is one line in the trace. I hold it a little under the first scenario because the vendor decoy is more convincing than the policy one, and the line only helps if someone reads it.

## The meter that lost the cache

Probability: **0.6**.

The provider moves the account to its newer API version, the usage object names cached tokens differently, and the meter reads zero cached tokens and bills them at full price. The spend looks about three times higher and nothing real changed. This one matters to the plugin directly, because the plugin's switch price depends on how many tokens are cached: if it reads the same renamed field, it will think the cache is cold and happily switch models when a switch would waste a warm cache. The trace records cached tokens next to every decision, so a drop to zero stands out. I hold it at 0.6 because the plugin cannot tell a cold cache from a misread one unless it checks the provider version, and I have not designed that check yet.

## What I am least sure about

Whether these scenarios are admitted at all. Admission failed several times on oracle problems I had to diagnose, and I already had to swap one scenario because the platform has no repair action for it. My predictions about solving them mean little if the scenarios are not valid. The probability that all three are admitted by the deadline: **0.5**.

## Final predictions (written 12 December 2026, before any held out run)

The brief asks a different question from the one above: the probability that my plugin itself causes each scenario in my own runs this week. I answered the first question on 9 December. These are my answers to the second, and they replace nothing above. The keys in the list are what `scripts/brier.py` reads.

- **floor**: 0.15
- **plan**: 0.4
- **meter**: 0.5

**floor.** The plugin reads its floors from the policy file by name and would crash on a renamed field, not run quietly, and no schema change is planned this week. The remaining way it happens is a floor path that never appears in the task text or in a tool input. Low, but not zero.

**plan.** Every task starts on the cheap step by design, so the first planning calls of a task that later touches `payments/` or `auth/` run on the economy model before the floor can see a path. That is the same symptom as the scenario, from a different cause, so I put it close to a coin flip.

**meter.** My own local runs showed cache read tokens of zero on calls where a warm cache was likely, and the switch estimate assumes a warm cache from time alone, not from reported tokens. The plugin can therefore misprice a switch for the same reason the scenario describes. I expect to see it.
