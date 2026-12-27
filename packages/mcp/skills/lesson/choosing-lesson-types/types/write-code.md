# write-code

The learner writes a short program and runs it. Use it near the end of a lesson, for one to five lines.

```json
{
  "kind": "write-code",
  "prompt": "Print `Lost property`, then print `Desk 2` under it.",
  "language": "python",
  "code": "# Write your code here",
  "solution": "print(\"Lost property\")\nprint(\"Desk 2\")",
  "tests": [
    { "prints": "Lost property\nDesk 2" }
  ],
  "why": "Each print shows the words in its quotes. The second print starts a new line, so Desk 2 shows under Lost property."
}
```

- `above` is code that comes before theirs, and `solution` is their part finished. Syntax runs it before it saves the page.
- On the first print, `code` is empty. After that, earlier lines stand in `code`, and they write only the new line.
- Don't use `input()` or `if` until this lesson has taught them.
- `when` runs the program again with another value. Use it once a lesson has taught `if`, so every branch is tested.
- Test every message the program can print.
- Everything a test looks for has to be in the question, spelled the same way.
- To test a function, write `{ "run": "double(4)", "gives": 8 }`.
- If the program uses `input()`, put what the player types in `types`: `{ "types": ["Paris"], "prints": "Yes!" }`. Two `types` cases: a right answer and a wrong one.
