# plot

Give what a place can be worked out from. They work it out on paper, then put the point there.

```json
{
  "kind": "plot",
  "prompt": "A line goes through A(0, 0) and its slope is 2. Work out where it is at x = 3, and put B there.",
  "x": { "min": -5, "max": 5, "label": "x" },
  "y": { "min": -7, "max": 7, "label": "y" },
  "points": [
    { "name": "A", "x": 0, "y": 0, "drag": "none" },
    { "name": "B", "x": 3, "y": 0, "drag": "y", "step": 1 }
  ],
  "shapes": [{ "shape": "line", "of": ["A", "B"] }],
  "goal": { "say": "B is at (3, 6).", "all": [{ "value": "B.y", "equals": 6 }] },
  "wrong": "B is {B.y} up. Three steps of 2 go somewhere else.",
  "why": "A slope of 2 goes up 2 for each 1 across, so 3 across goes up 6."
}
```

- Each line in `goal` is a formula and the number it has to equal.
- Ask for one place that can be worked out. Never "drag until it fits".
- Start the points away from the answer.
- When the axes measure something, name it with its unit: `"label": "Time in hours"`.
- Always give a `goal`.
