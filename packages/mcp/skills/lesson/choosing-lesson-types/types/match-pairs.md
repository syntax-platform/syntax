# match-pairs

Let them distinguish similar cases by the feature that matters. Avoid matches obvious from repeated words.

```json
{
  "kind": "match-pairs",
  "prompt": "Match each line of Python with what it gives.",
  "pairs": [
    { "left": "7 / 2", "right": "3.5", "hint": "One slash shares out everything, so nothing is left over." },
    { "left": "7 // 2", "right": "3", "hint": "Two slashes count how many whole times 2 fits into 7." },
    { "left": "7 % 2", "right": "1", "hint": "The percent sign gives what is left after the whole 2s are taken out." }
  ],
  "why": "Two fits into 7 three whole times, which uses 6, so 1 is left. `//` gives the three, `%` gives the 1, and `/` splits that last 1 as well."
}
```

- Use three to five pairs. Each right side fits only one left side.
- The learner sees a pair's `hint` whichever wrong partner they chose. Write about the left side and don't give the answer.
- Don't match words with their definitions. Match cases with what happens in them.
