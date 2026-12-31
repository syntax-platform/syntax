# plot

Ask for a line or point satisfying a condition. They drag it there.

```json
{
  "kind": "plot",
  "prompt": "Drag B until the line rises 2 for every 1 across.",
  "x": { "min": -5, "max": 5, "label": "x" },
  "y": { "min": -5, "max": 5, "label": "y" },
  "points": [
    { "name": "A", "x": 0, "y": 0, "drag": "none" },
    { "name": "B", "x": 1, "y": 0, "drag": "y", "step": 1 }
  ],
  "shapes": [{ "shape": "line", "of": ["A", "B"] }],
  "goal": { "say": "B is at (1, 2).", "all": [{ "value": "B.y", "equals": 2 }] },
  "wrong": "B is {B.y} up, and it should be 2.",
  "why": "From A, one step across to B must go 2 up."
}
```

- Each line in `goal` is a formula and the number it has to equal.
- Ask what the line should do.
- Start the points away from the answer.
- When the axes measure something, name it with its unit: `"label": "Time in hours"`.
- Without a `goal` they only explore, so say in the question what to look for.
