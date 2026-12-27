# drive-rover

The learner finishes a small Python program that drives a rover. Use it for first programs: steps, loops and `if`.

```json
{
  "kind": "drive-rover",
  "prompt": "Finish the program so the rover drives to the star.",
  "roads": [[[0, 0], [4, 0]]],
  "start": { "at": [0, 0], "faces": "east" },
  "goals": [[4, 0]],
  "code": "while not at_goal():\n    ___",
  "answers": ["forward()"],
  "why": "The rover checks whether it is at the star, and drives one step if it isn't. It keeps doing that, so one line of `forward()` is enough for a road of any length."
}
```

- `forward()` drives one step. `left()` and `right()` turn the rover where it stands.
- The program can ask `at_goal()`, `road_ahead()`, `road_left()` and `road_right()`.
- Teach commands in a row first, then `while`, then `if`.
- Any program that reaches the star is accepted, so Syntax writes the replies.
