# Switch estimate against reported usage

Source: `traces/olofk__fusesoc-776_interface.jsonl`. The Best run had 1 model switch(es). Each row is one call. Costs are reference USD. `chosen` is the price of the option the plugin took on that call, `actual` is what the provider's usage reported, priced at the reference prices.

| call | model | rule | applied | chosen estimate | actual | actual over estimate | tokens predicted | input tokens reported |
|---|---|---|---|---|---|---|---|---|
| 8 | nvidia | R_NO_SWITCH_DWELL | False | 0.0016 | 0.0046 | +186% | 16994 | 15168 |
| 9 | gemini-4-hydrogen | R_ENGINE_UP | True | 0.0261 | 0.0348 | +33% | 16933 | 22854 |
| 10 | gemini-4-hydrogen | R_NO_SWITCH_DWELL | False | 0.0060 | 0.0052 | -14% | 25296 | 22996 |

## The switch at call 9

* Staying on the old model was estimated at 0.0015 USD for the next call. Switching was estimated at 0.0261 USD, so the extra cost right now was 0.0246 USD.
* The steady state cost per call after the change was estimated at 0.0045 USD, against 0.0015 USD for staying. The new model is dearer on every call, so the saving per call is negative and **there is no break even point**. Over the 6 call horizon the estimate was -0.0175 USD and `pays` was False.
* The switch was applied anyway by rule `R_ENGINE_UP`, because the price check blocks a move down to a cheaper model but not a move up. The reason it went up was the engine's signal, not a cost saving.
