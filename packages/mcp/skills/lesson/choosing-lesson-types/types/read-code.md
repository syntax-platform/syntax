# read-code

The learner reads a program with a note on each part. Use it when a program has parts they haven't met.

```json
{
  "kind": "read-code",
  "title": "Adding Up a Basket",
  "body": "This program adds up the prices in a basket.",
  "language": "python",
  "code": "total = 0\nfor price in [4, 9, 2]:\n    total = total + price\nprint(total)",
  "notes": [
    { "on": "total = 0", "say": "Nothing has been added yet, so the total starts at 0." },
    { "on": "for price in [4, 9, 2]:", "say": "Python takes the prices one at a time and calls each one `price`: first 4, then 9, then 2." },
    { "on": "total = total + price", "say": "The new price is added to what is there already, so the total goes 4, 13, 15.", "try": { "put": "total = price", "see": "Now each price replaces the one before, so the program prints 2, the last one." } },
    { "on": "print(total)", "say": "This line isn't under the loop, so it runs once, when every price has been added." }
  ]
}
```

- Copy the code in `on` exactly.
- Put the notes in the order the program runs.
- Give one note a `try`: a small change they can switch on to see what that part does. `put` replaces the same piece as `on`.
