# solve-clues

The learner uses clues to work out where each thing goes. Use it when an order follows from evidence.

```json
{
  "kind": "solve-clues",
  "prompt": "Four programs start one after another. In what order?",
  "things": ["Mail", "Music", "Maps", "Photos"],
  "places": ["1st", "2nd", "3rd", "4th"],
  "clues": ["Music is just before Maps", "Mail is not next to Maps", "Photos is not 1st"]
}
```

- Write `things` in the right order. Syntax mixes them, checks your clues, and adds more if they leave two answers.
- A clue can say: is, is not, is 1st or 2nd, before, after, just before, just after, next to, not next to.
- Choose clues that only help together. "Mail is 1st" gives a place away.
- Use four things or more.
