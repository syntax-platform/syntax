# change-and-see

The learner changes amounts and switches to reach a goal. Use it for forces, circuits and science. Maths courses do not use it for now.

```json
{
  "kind": "change-and-see",
  "prompt": "Give everybody a snack and still charge exactly £8 each.",
  "controls": [
    { "name": "people", "label": "People on the bus", "min": 10, "max": 50, "step": 5 },
    { "name": "snack", "label": "A snack for everybody" }
  ],
  "results": [{ "name": "each", "label": "Price for each person", "formula": "200 / people + if(snack, 3, 0)", "unit": "£" }],
  "goal": "each = 8 and snack",
  "why": "The bus costs the same however many people come, so more people make each share smaller. That leaves enough in the price for the snack."
}
```

- A control with only a name and label is a switch. One with `min`, `max` and `step` is an amount.
- `goal` tests a result. For the best possible value, write `most(profit)` or `least(cost)`.
- Say the number from the goal in the question.
- Choose a goal that takes some thought, for example where one control helps and the other gets in the way.
- Don't send the answer or a starting position. Syntax works them out.
- Leave numbers out of `why`, because Syntax shows the learner's own.
