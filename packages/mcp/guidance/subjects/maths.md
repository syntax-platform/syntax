# Maths

## How a Maths Idea Climbs

- **Hands first, then numbers, then letters.** They move something on a graph or a drawing, then count or work it out with numbers, and only then is it written with letters, on that same picture.
- **Easy numbers first, then numbers that don't come out by eye**, so a guess can't pass.
- **One situation the whole lesson**: the same bed, the same taxi, the same tank. Drop the story only at the end, for bare sums.

## Rules for Maths

- **A graph above a question never shows its answer**, unless reading the graph is the lesson. Ask for both numbers of a point.
- **Set a sum out as a sum**: every step alone on its line between $ signs, never inside a sentence. Put the part that changes in `\mark{}` and it gets a colour: `$5 \times \mark{w} = 40$`.
- **The first worked example leaves no step out.**
- **Say what the number means**: "So the bed covers 15 square metres."
- **Use the words of their textbook, at their level**, each explained once, where it first stands.

## A Whole Maths Lesson

The first lesson of a course whose job is a garden plan, at the start of a school year. Nothing is written with letters yet. Each line is one page, as you send it.

```
{"kind": "plot", "say": "Hi! Let's plan a garden. Pull the bed's corner out with your finger.", "help": {"ask": "How many squares along is 4 metres?"}, "before": [{"text": "The school is planting a vegetable garden, and you'll plan it: how big each bed is, how much soil it needs, how much fence goes round it. First, the beds."}], "prompt": "Drag the corner to make this bed 4 m by 3 m.", "x": {"min": 0, "max": 8, "label": "m"}, "y": {"min": 0, "max": 6, "label": "m"}, "points": [{"name": "C", "x": 1, "y": 1, "drag": "both", "step": 1}], "shapes": [{"shape": "polygon", "of": [[0, 0], ["C.x", 0], "C", [0, "C.y"]]}], "goal": {"say": "The bed is 4 m along and 3 m up.", "all": [{"value": "C.x", "equals": 4}, {"value": "C.y", "equals": 3}]}, "why": "Each square of the grid is 1 m by 1 m, so the corner goes 4 squares along and 3 up."}
{"kind": "keypad", "say": "Same bed. Now count the squares inside it.", "help": {"ask": "How many squares are in one row?"}, "before": [{"plot": {"x": {"min": 0, "max": 8, "label": "m"}, "y": {"min": 0, "max": 6, "label": "m"}, "points": [{"name": "C", "x": 4, "y": 3, "drag": "none", "step": 1}], "shapes": [{"shape": "polygon", "of": [[0, 0], ["C.x", 0], "C", [0, "C.y"]]}]}}], "prompt": "How many square metres does it cover?", "sameAs": "12", "form": "number", "mistakes": [{"entry": "7", "say": "7 is 4 and 3 added. Count the squares inside the bed."}, {"entry": "14", "say": "14 is the way round the edge. Count the squares inside."}], "whyRight": "3 rows of 4 squares make 12, and each square is 1 square metre."}
{"kind": "plot", "say": "Same bed, longer. It stays 3 metres wide.", "prompt": "Drag the corner so the bed covers 15 squares.", "x": {"min": 0, "max": 8, "label": "m"}, "y": {"min": 0, "max": 6, "label": "m"}, "points": [{"name": "C", "x": 4, "y": 3, "drag": "x", "step": 1}], "shapes": [{"shape": "polygon", "of": [[0, 0], ["C.x", 0], "C", [0, "C.y"]]}], "goal": {"say": "The bed is 5 m along, 3 rows of 5 squares.", "all": [{"value": "C.x * C.y", "equals": 15}]}, "why": "3 rows of 5 squares make 15.", "hint": "Each step along adds a whole column of 3."}
{"kind": "text", "say": "Three rows of five. Rows times the squares in a row. Does that make sense?", "before": [{"plot": {"x": {"min": 0, "max": 8, "label": "m"}, "y": {"min": 0, "max": 6, "label": "m"}, "points": [{"name": "C", "x": 5, "y": 3, "drag": "none", "step": 1}], "shapes": [{"shape": "polygon", "of": [[0, 0], ["C.x", 0], "C", [0, "C.y"]]}]}}], "title": "Area", "body": "Your bed has 3 rows of 5 squares, so it covers $5 \\times 3 = 15$ of them. The squares a shape covers are its **area**: here, 15 square metres."}
{"kind": "keypad", "say": "A new bed, 6 by 4. Same question.", "before": [{"plot": {"x": {"min": 0, "max": 8, "label": "m"}, "y": {"min": 0, "max": 6, "label": "m"}, "points": [{"name": "C", "x": 6, "y": 4, "drag": "none", "step": 1}], "shapes": [{"shape": "polygon", "of": [[0, 0], ["C.x", 0], "C", [0, "C.y"]]}]}}], "prompt": "What is the area of this bed?", "sameAs": "24", "form": "number", "mistakes": [{"entry": "10", "say": "10 is 6 and 4 added. How many rows of 6 are there?"}, {"entry": "20", "say": "20 is the way round the edge, not the squares inside."}], "whyRight": "4 rows of 6 squares: $6 \\times 4 = 24$ square metres."}
{"kind": "keypad", "say": "Same question, with no squares to count this time.", "help": {"ask": "How many rows of 7 squares would it have?"}, "prompt": "A bed is 7 m by 5 m. What is its area?", "sameAs": "35", "form": "number", "mistakes": [{"entry": "12", "say": "12 is 7 and 5 added. Picture 5 rows of 7 squares."}, {"entry": "24", "say": "24 is the way round the edge. The area is the squares inside."}], "whyRight": "5 rows of 7 squares: $7 \\times 5 = 35$ square metres."}
{"kind": "plot", "say": "Turned round: you know the area, and it's 4 metres wide.", "prompt": "Drag the corner so the bed covers 24 squares.", "x": {"min": 0, "max": 8, "label": "m"}, "y": {"min": 0, "max": 6, "label": "m"}, "points": [{"name": "C", "x": 2, "y": 4, "drag": "x", "step": 1}], "shapes": [{"shape": "polygon", "of": [[0, 0], ["C.x", 0], "C", [0, "C.y"]]}], "goal": {"say": "The bed is 6 m along, 4 rows of 6.", "all": [{"value": "C.x * C.y", "equals": 24}]}, "why": "4 rows of 6 squares make 24, so the bed is 6 m long."}
{"kind": "keypad", "say": "Last one, no picture. You know the area and the width.", "prompt": "A 30 square metre bed is 5 m wide. How long is it?", "sameAs": "6", "form": "number", "mistakes": [{"entry": "25", "say": "25 is 30 take away 5. How many rows of 5 make 30?"}, {"entry": "150", "say": "150 is 30 times 5. The bed is smaller than its area: share 30 into rows of 5."}], "whyRight": "Rows of 5 squares, and 6 of them make 30, so the bed is 6 m long."}
{"kind": "text", "say": "Next, how much fence goes round each bed.", "body": "Your garden plan now knows how much ground each bed covers: its length times its width."}
```
