# take-hold

The learner pulls or taps parts of a picture. Use it for the main idea of a lesson when it can be seen.

## Example

```json
{
  "kind": "take-hold",
  "prompt": "You have 20 m of fence. Pull the corner until the pen has the most room.",
  "picture": {
    "says": "A pen seen from above, on squares of 1 m. When it gets wider, it gets less deep.",
    "values": {
      "w": { "from": 1, "to": 9, "step": 1, "start": 2, "name": "Width", "unit": "m" },
      "h": "10 - w"
    },
    "draw": [
      { "type": "grid", "from": [0, 0], "to": [9, 9] },
      { "type": "box", "at": [0, 0], "wide": "w", "high": "h", "hold": "w" }
    ]
  },
  "goal": "w = 5",
  "wrong": [
    { "if": "w < 5", "say": "This pen is {w} m by {h} m and has {w * h} squares. Making it 1 m wider adds more squares than it takes away." },
    { "say": "This pen is {w} m by {h} m and has {w * h} squares. Making it 1 m narrower adds more squares than it takes away." }
  ],
  "why": "While one side is longer, you can move 1 m of fence from it to the shorter side and gain room. That stops helping when the sides are equal, so the best pen is a square:\n$5 \\times 5 = 25$"
}
```

The question doesn't mention area or a formula. The learner sees the pen get roomier and then smaller again, and finds the best one by trying.

This version has the same answer and teaches less:

> The perimeter is 20 m, so the height is 10 minus the width. The area is width times height. Move the slider to the width with the largest area.

It explains the idea before they have tried anything, and they move a slider instead of the pen.

## The fields

- `values`: the numbers behind the picture. A value with `from` and `to` is one the learner changes. A value written as a formula follows the others. Here `h` is `10 - w`, so the fence is always 20 m.
- `hold`: goes on the part they pull, and names the value it changes.
- `goal`: a test that is true when the picture is right.
- `wrong`: replies to a wrong answer. `{w * h}` is worked out from their picture.

To let them tap parts, give a row a `tap` name. The name then counts the parts that are on:

```json
{
  "kind": "take-hold",
  "prompt": "Colour three quarters of the bar.",
  "picture": {
    "says": "A bar cut into 8 equal parts, all empty.",
    "draw": [{ "type": "row", "of": "part", "count": 8, "tap": "n" }]
  },
  "goal": "n = 6",
  "wrong": [
    { "if": "n = 3", "say": "You coloured 3 parts of 8, which is less than half of the bar." },
    { "say": "You coloured {n} of the 8 parts. A quarter of the bar is 2 parts." }
  ],
  "why": "Four quarters make the whole bar, and it has 8 parts, so each quarter is 2 parts. Three quarters are then 3 times 2, which is 6."
}
```

## Check before you send it

- `start` is not already the right answer.
- Every value the learner changes has a part with `hold`.
- Two parts to pull don't start in the same place. If one part changes two values, write `"hold": ["a", "b"]`.
- Each value has at most about 40 positions, so they can stop on the right one.
- The picture doesn't show the answer in words or numbers.

After it, ask a question on the same idea without the picture, for example on a keypad.
