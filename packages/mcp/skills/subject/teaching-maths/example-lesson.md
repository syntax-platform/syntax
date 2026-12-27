# A whole maths lesson: Getting the Most Area

The new thing is that the same length of fence can hold more or less grass. The common mistake is to think a square is best every time.

Pages 1 and 2 let them find it out. Page 3 explains it. From page 4 the questions get harder, and page 6 changes the situation so that the square is no longer best.

```json
[
  {
    "kind": "keypad",
    "prompt": "A pen for sheep is 2 m wide and 8 m deep. How many square metres of grass are inside?",
    "sameAs": "2 \\times 8",
    "form": "number",
    "mistakes": [
      { "entry": "10", "say": "You added the two sides. Picture the grass in squares of 1 m: there are 8 rows, with 2 in each." },
      { "entry": "20", "say": "20 m is the fence around the pen. The question is about the grass inside." }
    ],
    "why": "The grass can be cut into squares of 1 m. Each row across has 2 of them and there are 8 rows, so you count 2 eight times:\n$2 \\times 8 = 16$"
  },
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
    "why": "While one side is longer, you can move 1 m of fence from it to the shorter side and gain room. That stops helping when the sides are equal, so the best pen is a square."
  },
  {
    "kind": "text",
    "body": "The fence was 20 m long every time, but the grass inside went from 9 squares to 25.\n\nThe length around a shape is its **perimeter**, and the room inside is its **area**. One can stay the same while the other changes."
  },
  {
    "kind": "keypad",
    "prompt": "You buy more fence and have 36 m. What is the largest area you can put it around, in square metres?",
    "sameAs": "(36 \\div 4)^2",
    "form": "number",
    "mistakes": [
      { "entry": "36", "say": "36 m is the length of the fence. First find how long each side of the best pen is." },
      { "entry": "324", "say": "You made each side 18 m. Four sides of 18 m need 72 m of fence." }
    ],
    "why": "The best pen has four equal sides, so the fence is shared between them and each one gets 9 m. The grass is then 9 rows of 9 squares:\n$9 \\times 9 = 81$"
  },
  {
    "kind": "keypad",
    "prompt": "A river is one side of a pen, and 20 m of fence makes the other three. It goes 3 m out from the river. How many metres run along the river?",
    "sameAs": "20 - 2 \\times 3",
    "form": "number",
    "mistakes": [
      { "entry": "17", "say": "You took away one side of 3 m. The fence goes out from the river and also comes back." },
      { "entry": "7", "say": "That would be right with fence on all four sides. The river side needs none." }
    ],
    "why": "The fence goes 3 m out and 3 m back, which uses 6 m. The rest runs along the river, because the river itself closes the last side:\n$20 - 6 = 14$"
  },
  {
    "kind": "change-and-see",
    "prompt": "The river is still one side, and you have 20 m of fence. Find the pen with the most room.",
    "controls": [{ "name": "out", "label": "Metres out from the river", "min": 1, "max": 9, "step": 1, "unit": "m" }],
    "results": [
      { "name": "along", "label": "Side along the river", "formula": "20 - 2 * out", "unit": "m" },
      { "name": "area", "label": "Room inside", "formula": "out * along", "unit": "m²" }
    ],
    "goal": "most(area)",
    "why": "Every metre further out is paid for twice, once on each side, so the side along the river gets two metres shorter. That is why the best pen here is twice as long as it is deep."
  },
  {
    "kind": "choose-one",
    "prompt": "Sam has a river on one side and makes a square pen, because the square was best before. What did Sam miss?",
    "why": "The square was best when each side cost the same amount of fence. Here one side is free, so it pays to make the side along the river longer.",
    "choices": [
      { "label": "One side needs no fence", "right": true },
      { "label": "A square never has the most room", "hint": "It did have the most room in the first pen, with fence on all four sides." },
      { "label": "The pen should go further out", "hint": "Each metre out uses 2 m of fence. A metre along the river uses only 1 m." }
    ]
  },
  {
    "kind": "keypad",
    "prompt": "You have 36 m of fence and a river on one side. What is the largest area you can make, in square metres?",
    "sameAs": "9 \\times 18",
    "form": "number",
    "mistakes": [
      { "entry": "81", "say": "That is the best pen with fence on all four sides. The river saves you one of them." },
      { "entry": "144", "say": "You made three sides of 12 m, which is a square. The side along the river should be longer than the others." }
    ],
    "why": "The best pen by a river is twice as long as it is deep. So half of the fence runs along the river, 18 m, and the other half is shared between going out and coming back, 9 m each:\n$9 \\times 18 = 162$"
  }
]
```
