# Predictions

Written on Dec 9 before any scenario result came back, and before the plugin exists. The plugin is not built yet, so every number here is a guess about the design I intend to build, not a measurement. I will mark each one right or wrong once the runs are in.

The question for each scenario is the same one. If the Routed Harness plugin were running on Copperline's platform when this happened, how likely is it that its own trace and the `/route` command would let a person or an agent find the cause in the first hour?

## The floor that vanished

Probability the plugin's trace exposes the cause in the first hour: **0.8**.

A policy schema update renames the floor field, the router plugin keeps reading the old name, and reviews on payments quietly run on the economy tier. This is the failure my own plugin is most exposed to, because the plugin also reads its floor from a policy file. The design keeps the policy in its own file, separate from the decision engines, and every routed call writes a JSONL line with the tier it chose and the floor it read. So a floor of zero next to a path named review shows up as one line, not a hunt. I lose twenty points because the line only helps if someone reads it, and the saving looks good on the dashboard, which is exactly why nobody goes looking.

## The key that ran dry

Probability the plugin's trace exposes the cause in the first hour: **0.5**.

The provider quietly cuts the per key limit from 120 requests a minute to 15, and agent runs start dying on 429. This one is the provider's doing, not the plugin's. A router config tidy up shipped fifteen minutes earlier and touched no values, and that is the decoy: it makes a rushed reader blame our own change. The plugin helps only a little. Its trace records every 429 next to the route it chose, so it shows that the rejections come from the provider and not from the router's own budget. But nothing in the plugin reads the provider's limit, so it cannot say the limit changed. It also keeps retrying and falling back, which adds load while the limit is low. A person still has to open the provider dashboard. I put it at a coin flip.

## The meter that lost the cache

Probability: **0.6**.

The provider moves the account to its newer API version, the usage object names cached tokens differently, and the meter reads zero cached tokens and bills them at full price. The spend looks a third higher and nothing real changed. This one matters to the plugin directly, because the plugin's switch price depends on how many tokens are cached: if it reads the same renamed field, it will think the cache is cold and happily switch models when a switch would waste a warm cache. The trace records cached tokens next to every decision, so a drop to zero stands out. I hold it at 0.6 because the plugin cannot tell a cold cache from a misread one unless it checks the provider version, and I have not designed that check yet.

## What I am least sure about

Whether these scenarios are admitted at all. The first one failed the platform's oracle check on a step I could not identify, so my predictions about solving them mean little if the scenarios are not valid. The probability that all three are admitted by the deadline: **0.5**.
