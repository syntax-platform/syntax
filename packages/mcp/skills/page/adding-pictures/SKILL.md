---
name: adding-pictures
description: Put a picture, graph or program on a page. Use when a page needs something to look at or change.
metadata:
  given: write
---

# Adding pictures

A picture belongs on a page only if they need it to answer. If they could change it, let them, and let them change only what teaches something.

## Bad and good

**Bad.** From a Java course Claude made in Syntax: the program above a question has its output written under it as a comment, `// 0 1 2 3 4 (one per line)`. The picture answers the question for them.

**Good.** The program alone, and they say what it prints, or run it to see. The output is what they find, not what they are shown.

## A picture above a question

It goes in `before`. For amounts to compare, use bars:

```json
{
  "kind": "keypad",
  "before": [{ "type": "bars", "title": "Minutes until a wet towel is dry", "bars": [
    { "label": "No wind", "value": 180 },
    { "label": "Some wind", "value": 90 },
    { "label": "Strong wind", "value": 30 }
  ] }],
  "prompt": "How many times as long does the towel take with no wind as with a strong wind?",
  "sameAs": "180 \\div 30",
  "form": "number",
  "mistakes": [{ "entry": "150", "say": "150 is how many minutes longer it takes. The question asks how many times as long." }],
  "why": "Thirty minutes fit into 180 minutes six times. So in the time the towel with no wind takes, six towels could dry one after another in a strong wind:\n$180 \\div 30 = 6$"
}
```

For code, use `{ "type": "code", "language": "python", "code": "..." }`.

## A picture they can change

`take-hold` can draw lines, angles, circles, boxes, curves, a grid, a ruler, a clock face, a balance, a row of blocks, bars and a table. Give each part a place in numbers, and let parts that depend on each other share a value. When the learner pulls one, the others follow.

Let them change only what teaches something. A slider from 1 to 9 in steps of 1 is easier to learn from than one from 0 to 1000. Include the edge cases in the range, such as 0, a negative or two equal sides, because that is often where the idea shows most clearly.

## Making it clear

- Show one thing. A triangle with three angles, three sides, a height and a circle around it is four pictures.
- Write the numbers they need on the picture, beside the part they belong to, and leave out the one they have to find.
- Draw it to scale. If one side is 8 and another 4, it has to look twice as long.
- Give one meaning to each colour, and keep it for the whole lesson.
- Don't write a caption that explains the picture. That is the question's answer, or it isn't needed.
- Fill in `says`, one line for somebody who hears the page: "A pen seen from above, on squares of 1 m."
