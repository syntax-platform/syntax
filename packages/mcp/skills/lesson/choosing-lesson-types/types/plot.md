# plot

The learner moves a line, a curve or a point on a graph. Use it for slope, curves and where lines meet.

```json
{
  "kind": "plot",
  "prompt": "Make the line go through both points.",
  "x": { "min": -2, "max": 6, "label": "x" },
  "y": { "min": -2, "max": 8, "label": "y" },
  "curves": [{ "name": "f", "formula": "m*x + b", "label": "y = mx + b" }],
  "sliders": [
    { "name": "m", "label": "Slope m", "min": -3, "max": 3, "step": 0.5, "start": 0 },
    { "name": "b", "label": "Start b", "min": -2, "max": 4, "step": 1, "start": 3 }
  ],
  "points": [
    { "name": "A", "label": "(0, 1)", "x": 0, "y": 1, "drag": "none", "step": 1 },
    { "name": "B", "label": "(2, 5)", "x": 2, "y": 5, "drag": "none", "step": 1 }
  ],
  "goal": {
    "say": "The line goes through both points when m is 2 and b is 1.",
    "all": [{ "value": "f(0)", "equals": 1 }, { "value": "f(2)", "equals": 5 }]
  },
  "hint": "Where does the line cross the upright axis? Only one of the sliders changes that.",
  "why": "At $x = 0$ the slope has done nothing yet, so b alone puts the line on the first point. From there it has to rise 4 over the next 2, which is 2 for each step."
}
```

- Each line in `goal` is a formula and the number it has to equal.
- Ask what the line should do. Don't say which slider to move.
- Start the sliders away from the answer.
- When the axes measure something, name it with its unit: `"label": "Time in hours"`.
- Without a `goal` they only explore, so say in the question what to look for.
