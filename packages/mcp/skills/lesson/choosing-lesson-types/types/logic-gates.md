# logic-gates

The learner finishes a circuit of logic gates and watches the signal. Use it for AND, OR and NOT in logic and binary courses. Maths courses do not use it for now.

```json
{
  "kind": "logic-gates",
  "prompt": "The circuit gives 0. What has to go in?",
  "inputs": [{ "name": "A", "is": "?" }, { "name": "B", "is": "?" }],
  "gates": [
    { "name": "both", "is": "AND", "of": ["A", "B"] },
    { "name": "flip", "is": "NOT", "of": ["both"] }
  ],
  "outputs": [{ "from": "flip", "is": 0 }],
  "why": "A NOT gate gives 0 only when it gets a 1. That 1 comes from the AND gate, which needs a 1 on both of its inputs."
}
```

- Put `"?"` where the learner fills something in: on the outputs, the inputs or a gate.
- Don't send the answer. Syntax works it out and accepts every answer that works.
- The learner doesn't see the names. Write "the top input" or "the AND gate".
