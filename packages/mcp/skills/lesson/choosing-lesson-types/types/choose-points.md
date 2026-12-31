# choose-points

The learner taps a point on a graph. Use it when the answer is a place, such as where two lines meet.

```json
{
  "kind": "choose-points",
  "prompt": "Where does this curve turn?",
  "x": { "min": -1, "max": 5 },
  "y": { "min": -5, "max": 5 },
  "curves": [{ "formula": "(x - 2)^2 - 4" }],
  "points": [
    { "x": 2, "y": -4, "right": true },
    { "x": 0, "y": 0, "hint": "The curve crosses the axis here and keeps going down." },
    { "x": 4, "y": 0, "hint": "The curve crosses the axis here, on its way up." }
  ],
  "why": "Left of this point the curve goes down and right of it the curve goes up. A square is never less than 0, so the curve is lowest where $x - 2$ is 0."
}
```

- A point on a curve has to lie on it. Work out its height from the formula.
- If several points are right, say "every point" in the question.
- Put wrong points where a real mistake leads, such as across and up the wrong way round.
- Keep the points far enough apart to tap with a finger.
