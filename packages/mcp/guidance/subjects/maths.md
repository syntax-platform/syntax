# Maths

## How a Maths Idea Climbs

- **Hands first, then numbers, then letters.** They move something on a graph or a drawing, then count or work it out with numbers, and only then is it written with letters, on that same picture.
- **Easy numbers first, then numbers that don't come out by eye**, so a guess can't pass.
- **One thing on the screen the whole lesson**: the same parabola, the same two lines. A story only where the question needs one, at their level: two phone plans, a split investment, a boat against the current.
- **Simple means clear and one step at a time, never easier maths.** Start from what the grade before taught, explain only what is new, and end on a question their test would ask.

## Rules for Maths

- **A graph above a question never shows its answer**, unless reading the graph is the lesson. Ask for both numbers of a point.
- **Set a sum out as a sum**: every step alone on its line between $ signs, never inside a sentence. Put the part that changes in `\mark{}` and it gets a colour: `$5 \times \mark{w} = 40$`.
- **The first worked example leaves no step out.**
- **Say what the number means**: "So the plans cost the same at 3 GB."
- **Use the words of their textbook, at their level**, each explained once, where it first stands.

## A Whole Maths Lesson

From the middle of a grade 10 course (Ontario MPM2D). The lesson before graphed $y = x^2$. Nothing is easier than their textbook: the last page is a question from their unit test. Each line is one page, as you send it.

```
{"kind": "plot", "say": "The same parabola as last time, but now you can move it. Grab its lowest point.", "prompt": "Drag the lowest point to $(2, 1)$.", "x": {"min": -6, "max": 6}, "y": {"min": -5, "max": 7}, "curves": [{"name": "f", "formula": "(x - V.x)^2 + V.y"}], "points": [{"name": "V", "label": "vertex", "x": 0, "y": 0, "drag": "both", "step": 1}], "equation": "y = (x - {V.x:teal})^2 + {V.y:orange}", "goal": {"say": "The lowest point is at (2, 1).", "all": [{"value": "V.x", "equals": 2}, {"value": "V.y", "equals": 1}]}, "why": "The whole curve moved with its lowest point: 2 right and 1 up."}
{"kind": "plot", "say": "Same parabola. Watch the equation while you drag.", "point": "equation", "prompt": "Now drag it to $(-3, 2)$.", "x": {"min": -6, "max": 6}, "y": {"min": -5, "max": 7}, "curves": [{"name": "f", "formula": "(x - V.x)^2 + V.y"}], "points": [{"name": "V", "label": "vertex", "x": 2, "y": 1, "drag": "both", "step": 1}], "equation": "y = (x - {V.x:teal})^2 + {V.y:orange}", "goal": {"say": "The lowest point is at (-3, 2).", "all": [{"value": "V.x", "equals": -3}, {"value": "V.y", "equals": 2}]}, "why": "At $(-3, 2)$ the equation reads $y = (x + 3)^2 + 2$: the bracket holds the 3 with its sign turned round."}
{"kind": "text", "say": "The bracket moves it sideways, and the last number moves it up. Does that make sense?", "before": [{"plot": {"x": {"min": -6, "max": 6}, "y": {"min": -5, "max": 7}, "curves": [{"name": "f", "formula": "(x - V.x)^2 + V.y"}], "points": [{"name": "V", "label": "vertex", "x": -3, "y": 2, "drag": "none", "step": 1}], "equation": "y = (x - {V.x:teal})^2 + {V.y:orange}"}}], "title": "Vertex Form", "body": "The lowest point is the **vertex**. The number in the bracket comes out with its sign turned round:\n\n$y = (x - 2)^2 + 1$, vertex $(2, 1)$\n$y = (x + 3)^2 + 2$, vertex $(-3, 2)$"}
{"kind": "plot", "say": "The equation is hidden now. Read it, then put the vertex where it says.", "help": {"ask": "Which x makes the bracket zero?"}, "prompt": "Drag the vertex to where $y = (x - 4)^2 - 3$ has it.", "x": {"min": -6, "max": 6}, "y": {"min": -5, "max": 7}, "curves": [{"name": "f", "formula": "(x - V.x)^2 + V.y"}], "points": [{"name": "V", "label": "vertex", "x": 0, "y": 0, "drag": "both", "step": 1}], "goal": {"say": "The vertex of y = (x - 4)^2 - 3 is at (4, -3).", "all": [{"value": "V.x", "equals": 4}, {"value": "V.y", "equals": -3}]}, "wrong": "Your vertex is at $({V.x}, {V.y})$. Which $x$ makes $x - 4$ zero?", "why": "$x = 4$ makes the bracket zero, and then $y$ is $-3$: the lowest it gets."}
{"kind": "plot", "say": "Same again. Mind the plus sign in the bracket.", "prompt": "Drag the vertex to where $y = (x + 1)^2 + 4$ has it.", "x": {"min": -6, "max": 6}, "y": {"min": -5, "max": 7}, "curves": [{"name": "f", "formula": "(x - V.x)^2 + V.y"}], "points": [{"name": "V", "label": "vertex", "x": 4, "y": -3, "drag": "both", "step": 1}], "goal": {"say": "The vertex of y = (x + 1)^2 + 4 is at (-1, 4).", "all": [{"value": "V.x", "equals": -1}, {"value": "V.y", "equals": 4}]}, "wrong": "Your vertex is at $({V.x}, {V.y})$. The bracket is $x + 1$: which $x$ makes it zero?", "why": "$x = -1$ makes $x + 1$ zero, so the vertex is at $(-1, 4)$."}
{"kind": "keypad", "say": "Now the other way round: the vertex is drawn, and one number of its equation is missing.", "before": [{"plot": {"x": {"min": -6, "max": 6}, "y": {"min": -5, "max": 7}, "curves": [{"name": "f", "formula": "(x - V.x)^2 + V.y"}], "points": [{"name": "V", "label": "vertex", "x": 5, "y": -2, "drag": "none", "step": 1}]}}], "prompt": "Its equation is $y = (x - a)^2 - 2$. What is $a$?", "sameAs": "5", "form": "number", "mistakes": [{"entry": "-5", "say": "With $-5$ the bracket is $x + 5$, which puts the vertex at $x = -5$."}], "whyRight": "The vertex is at $x = 5$, and $x - 5$ is zero there."}
{"kind": "keypad", "say": "A question from your unit test. No graph this time.", "help": {"ask": "Where is the vertex of the moved parabola?"}, "prompt": "The parabola $y = x^2$ moves 3 left and 4 down. Write its equation.", "sameAs": "(x + 3)^2 - 4", "form": "any", "mistakes": [{"entry": "(x - 3)^2 - 4", "say": "That moves it 3 right. Which $x$ makes the bracket zero?"}, {"entry": "(x + 3)^2 + 4", "say": "The $+4$ lifts it, and it moved down."}], "whyRight": "The vertex moves to $(-3, -4)$, so the bracket is $x + 3$ and the last number is $-4$."}
{"kind": "text", "say": "Next, parabolas that open downward.", "body": "You can now place any parabola by its vertex, and write its equation from where it sits."}
```
