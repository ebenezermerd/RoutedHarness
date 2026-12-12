# Memo to Copperline's VP of Engineering

**Recommendation: do not roll this router out yet, and do not take its savings on trust.** I built a router you can read and switch off, but I have no measurement of what it saves or what it costs you in failed tasks, and I will not guess one.

**What I measured.** Nothing on your kind of work. The shared SWE-rebench task list was not available to me and my model keys could not carry the runs, so the comparison of the strongest model pinned, the cheapest pinned and the router has not been done. Any saving figure you see from me would be invented.

**What I did learn, from small runs.** Switching models mid session in Pi 0.74.0 does not work through the supported call: it changes the screen and not the next request. I got it to work by another route, and Gemini 3 then needed a compatibility fix because Pi strips the signatures its tool calls carry. A switch on a warm session is dearer for the next call, and a priced estimate was close to the real cost on the one switch I checked. Changing thinking effort mid run did not take effect at all in my test.

**What an engineer will see.** A short record for every decision, a `/route` command that explains the last five in plain words, and a receipt at the end of each task with the model mix, cost, cache hit rate and an estimate of the cost had the baseline model run the whole task, labelled as an estimate. Floors for `payments/` and `auth/` hold whatever an engine or a task says.

**How to turn it off.** Type `/route off`. It pins the model that was running and stops all switching. Setting `ROUTER=off` removes the plugin from the run.

**What would change my answer.** A held out run of the three configurations with a paid model key, and a pool whose dearest model costs at least three times the cheapest. If routing does not pay on your tasks, the honest answer is that it does not.
