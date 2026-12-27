# build-from-tiles

The learner builds a line of maths from tiles. Use it for algebra they should make, not only recognise.

```json
{
  "kind": "build-from-tiles",
  "prompt": "Which tiles make both sides equal?",
  "line": "2(x - 5) = ? x - ?",
  "tiles": ["2", "5", "7", "10"],
  "copies": "one",
  "mistakes": [
    { "tiles": ["2", "5"], "say": "The $x$ was doubled and the 5 wasn't. There are two whole brackets." },
    { "tiles": ["2", "7"], "say": "You added 2 and 5. Two brackets take 5 away two times." }
  ],
  "why": "The 2 means two whole brackets. Each one has an $x$ and takes away 5, so together there are two $x$ and 10 is taken away:\n$2(x - 5) = 2x - 10$"
}
```

- Write a line with one equals sign and a `?` for each gap. Syntax works out which tiles are right.
- The spare tiles come from real mistakes. Reply to the one or two most likely in `mistakes`.
- A number with two digits is one tile.
- Write fractions on one line with `\\div`. A gap can't go inside a fraction, a power or a root.
