# Memo to Copperline's VP of Engineering

**Recommendation: do not roll the router out yet. If you want to cut cost today, pin the cheaper model and keep a person on review.** I could not show that routing beats either pinned model, because the free quotas let me finish only one run of the router and one of the strong model.

**What I measured, on five held out SWE-rebench tasks.**

* The cheap model pinned (Nemotron 3 Ultra) passed 2 of 5 tasks and ran all five. Its reference cost was 1.82 USD, which is 0.91 USD per passed task, and its cache hit rate was 94.6 percent.
* The strong model pinned (Gemini 4 Hydrogen) ran one task and failed it, at 1.06 USD reference cost.
* The router ran one task, `olofk__fusesoc-776_interface`, and failed it at 0.64 USD, with 14 tests passing and 1 failing. On that same task the cheap model alone passed for 0.23 USD.

Actual spend was zero in all three, because only free routes were used. The costs are reference prices checked on 12 December 2026.

**What this does and does not say.** The router was worse than the cheap model on the one task they share, but that run ended when the Google quota ran out, so it is not a fair loss. A and the router have no task in common, so I cannot say whether routing saves money or costs you accuracy. I will not give you a savings figure.

**What I found about the router itself.** It moved from the cheap model to the strong one at call 9, on a no progress signal that was really just the agent reading files, and then stayed on the dear model for the rest of the run. That tuning is wrong for a real repository, and the trace shows it. The floors for `payments/` and `auth/` hold whatever an engine or a task says, but no held out task touched them.

**What an engineer will see.** A record for every decision, a `/route` command that explains the last five in plain words, and a receipt for each task with the model mix, the cost split and the cache hit rate. Type `/route off` to pin the current model and stop all switching.

**What would change my answer.** All three configurations on all five tasks, with enough strong model quota to finish them, and a second look at the no progress signal. If routing does not pay on your tasks, the honest answer is that it does not.
