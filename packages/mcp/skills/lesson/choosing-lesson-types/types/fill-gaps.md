# fill-gaps

Leave out the part that carries the meaning. Check that grammar alone cannot give it away. For code, use `run-code` or `write-code`.

```json
{
  "kind": "fill-gaps",
  "prompt": "Finish the rule for a slope.",
  "text": "Slope is the ___ divided by the ___.",
  "answers": ["rise", "run"],
  "instead": [["run"], ["rise"]],
  "mistakes": [
    { "put": "run", "gap": 1, "say": "The run is how far the line goes across. Which number gets bigger when the line gets steeper?" }
  ],
  "why": "A slope is how far the line goes up for each step across."
}
```

- Leave out the part this lesson teaches. Never leave out a name they have not seen.
- `instead` holds the wrong tiles for each gap, in the same order as the gaps. Give each tile a reply in `mistakes`.
- Use one to three gaps.
- If another order of tiles is also right, list it in `also`.
