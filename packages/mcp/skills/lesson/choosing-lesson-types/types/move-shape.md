# move-shape

The learner describes a move, and the shape does it. Use it for sliding, turning, mirroring and stretching.

```json
{
  "kind": "move-shape",
  "prompt": "Bring the shape to the dashed outline.",
  "x": { "min": -5, "max": 5 },
  "y": { "min": -4, "max": 4 },
  "shape": [[1, 1], [1, 3], [4, 1]],
  "moves": [{ "slide": [-5, -2] }],
  "why": "Every corner moves by the same amount, 5 to the left and 2 down. That is why the shape keeps its size and doesn't turn."
}
```

- `moves` is the right answer. Syntax makes the choices and the outline from it.
- The other moves are `{ "turn": 90 }`, `{ "mirror": ["x", 0] }` and `{ "stretch": 2 }`. Turns go against the clock, and turns and stretches start from (0, 0).
- Use a shape with no symmetry, like this triangle. A square looks the same after a turn and after a mirror.
- Start with one move. Two in a row are much harder. Add `"given": true` to one of them to fill it in for the learner.
