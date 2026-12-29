# write-code

For guided practice explain the starter code in `teach` beside the editor and ask for a change in `prompt`. This can be the whole lesson. For independent work leave out `teach`. Test a second input when the output should vary.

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
- Put editable starter lines in `code`. For a repair, leave the fault visible. For independent work, remove the parts the learner can now write.
- Don't use `input()` or `if` until this lesson has taught them.
- `when` runs the program again with another value. Use it once a lesson has taught `if`, so every branch is tested.
- Test every message the program can print.
- Everything a test looks for has to be in the question, spelled the same way.
- To test a function, write `{ "run": "double(4)", "gives": 8 }`.
- If the program uses `input()`, put what the player types in `types`: `{ "types": ["Paris"], "prints": "Yes!" }`. Two `types` cases: a right answer and a wrong one.

## Repairing a program

Use a working program with one behaviour the learner can explain. Here the countdown stops a turn early. The second input checks whether the fix depends on the starting value.

```json
{
  "kind": "write-code",
  "prompt": "This countdown misses zero. Make it print every whole number from `start` down to 0, one per line, including 0.",
  "language": "python",
  "above": "start = 3",
  "code": "n = start\nwhile n > 0:\n    print(n)\n    n -= 1",
  "solution": "n = start\nwhile n >= 0:\n    print(n)\n    n -= 1",
  "tests": [
    { "prints": "3\n2\n1\n0" },
    { "when": { "start": 1 }, "prints": "1\n0" }
  ],
  "why": "The loop checks the condition before printing. At zero, `n > 0` fails. With `n >= 0` the loop prints zero and stops when n reaches -1."
}
```
