# Admission results

Sim Hours admission ran the six checks on each scenario: schema and lints, the oracle run five times, no-op without drift, baselines fail, browser and headless match, and no sealed leak. All three scenarios were admitted on Dec 9, and the project shows every requirement green with `can_submit` true.

| Scenario | Cause | Side | Result | Passed at (UTC) | Report |
|---|---|---|---|---|---|
| The floor that vanished | `policy_field_renamed` on the router | Plugin | Admitted | 15:22 | 01a25b66-88a7-7099-a0c6-74b2dfe05ff1 |
| The meter that lost the cache | `usage_fields_renamed` on the provider | Pi and provider | Admitted, rechecked after the wording fix | 19:12 | 01a25c38-8c69-70f6-b013-dee62a58c251 |
| The plan that went thin | `policy_field_renamed` on the router, with a new field name | Plugin | Admitted | 19:01 | 01a25c2e-6bdc-71c7-91b4-af0e894ca2c5 |

## What failed on the way, and what fixed it

The first attempts failed the oracle check on every scenario, and a failed oracle run takes the other checks down with it in the report, so most of the red lines were one problem.

- `oracle_call_refused` and `oracle_not_submitted`. My trajectory read the reporter's message before it existed and used waits longer than the 30 minute per call limit. Fix: page the oracle at the brief time, keep waits under the limit, and end the run after a submitted finding.
- `symptom_not_observed` on the rate limit scenario. The fix check already passed when the solver was paged. Fix: point the check at a counter the fault moves.
- `oracle_did_not_repair` on the same scenario. No component has an action that repairs a provider rate limit cut, so the perfect solve could not fix anything. I dropped that scenario and replaced it with a second plugin side one, a renamed floor field on the planning path, which has a real repair (`set_plugin_field`). The old draft, `the-key-that-ran-dry`, is still in the project as a failed draft and is not part of the three.
- `reporter_cannot_describe` on the replacement. The reporter's card did not cover what the brief says they saw. Fix: the card now says it.

## Decoys

- The floor that vanished: a short rate limit burst on the provider status page at 11:05.
- The meter that lost the cache: a release note about a router config tidy up.
- The plan that went thin: a vendor notice that the premium model moved to a refreshed snapshot.

## Known weakness

The meter scenario first said spend was "up about a third", but the simulation shows roughly three times. The wording was corrected to "roughly tripled" after the first admission and the scenario was rechecked.
