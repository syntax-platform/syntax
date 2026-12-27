# write-code

The learner writes a short program and runs it. Use it near the end of a lesson, for one to five lines.

```json
{
  "kind": "write-code",
  "prompt": "Print `Sold out` when `seats` is 0, and `Welcome` when there are any left.",
  "language": "python",
  "above": "seats = 0",
  "code": "# Write your code here",
  "solution": "if seats == 0:\n    print(\"Sold out\")\nelse:\n    print(\"Welcome\")",
  "tests": [
    { "prints": "Sold out" },
    { "when": { "seats": 40 }, "prints": "Welcome" },
    { "when": { "seats": 1 }, "prints": "Welcome", "hint": "This was tried with 1 seat left, so one more person can come in." }
  ],
  "why": "`if` checks whether `seats` is 0. If it is, Python prints the first message and skips the other. `else` covers every other number, so 1 seat and 40 seats give the same message."
}
```

- `above` is code that comes before theirs, and `solution` is their part finished. Syntax runs it before it saves the page.
- `when` runs the program again with another value. Without the second test, `print("Sold out")` alone would pass.
- Test every message the program can print, and the number where people slip. That is 1 here.
- Everything a test looks for has to be in the question, spelled the same way.
- To test a function, write `{ "run": "double(4)", "gives": 8 }`.
- If the program uses `input()`, put what the player types in `types`: `{ "types": ["Paris"], "prints": "Yes!" }`.
