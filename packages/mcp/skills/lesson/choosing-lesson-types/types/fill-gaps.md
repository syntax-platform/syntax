# fill-gaps

The learner fills the gaps in a line of code or a sentence. Use it before they can write the whole line.

```json
{
  "kind": "fill-gaps",
  "prompt": "Make it print Hi exactly three times.",
  "language": "python",
  "text": "for turn in range(___):\n    print(\"Hi\")",
  "answers": ["3"],
  "instead": [["2", "4"]],
  "mistakes": [
    { "put": "2", "say": "`range(2)` gives 0 and 1. That is only two turns." },
    { "put": "4", "say": "`range(4)` gives 0, 1, 2 and 3. Count how many that is." }
  ],
  "why": "`range(3)` gives 0, 1 and 2. It never reaches 3, but it starts at 0, so there are three numbers and the line runs three times."
}
```

- Leave out the part this lesson teaches. Never leave out a name they have not seen.
- `instead` holds the wrong tiles for each gap, in the same order as the gaps. Give each tile a reply in `mistakes`.
- Use one to three gaps.
- If another order of tiles is also right, list it in `also`.
