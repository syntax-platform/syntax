# fill-gaps

Leave out the part that carries the meaning. Check that grammar or punctuation alone cannot give it away.

```json
{
  "kind": "fill-gaps",
  "prompt": "Make it print Hi.",
  "language": "python",
  "text": "print(\"___\")",
  "answers": ["Hi"],
  "instead": [["hi"]],
  "mistakes": [
    { "put": "hi", "say": "The quotes keep the letters as they are. Hi with a capital H is not the same as hi." }
  ],
  "why": "The letters inside the quotes are what print shows. They have to match exactly, including the capital H."
}
```

- Leave out the part this lesson teaches. Never leave out a name they have not seen.
- `instead` holds the wrong tiles for each gap, in the same order as the gaps. Give each tile a reply in `mistakes`.
- Use one to three gaps.
- If another order of tiles is also right, list it in `also`.
- Don't put `input()`, `if` or `for` in the line unless this lesson has taught them.
