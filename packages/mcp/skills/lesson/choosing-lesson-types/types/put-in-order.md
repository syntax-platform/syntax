# put-in-order

Use when a later step depends on an earlier result. Check there is only one defensible order.

```json
{
  "kind": "put-in-order",
  "prompt": "Build a program that prints three lines.",
  "language": "python",
  "items": [
    "print(\"Hello\")",
    "print(\"there\")",
    "print(\"Sam\")"
  ],
  "why": "Each print starts a new line, so the three lines show in that order. Python runs the first print, then the next, then the last."
}
```

- Write the items in the right order. Syntax mixes them.
- Only one order may work. If two lines could change places, change one of them or use another type.
- Don't use it for the steps of a maths method. Give a problem and ask for the answer.
- Don't put `input()` or `if` in the items unless this lesson has taught them.
