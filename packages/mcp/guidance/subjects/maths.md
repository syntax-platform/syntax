# Maths

## How a Maths Idea Climbs

- **On a picture first.** It is shown done on a graph or a drawing, then a step of it is theirs there, and only then is it all in letters.
- **Easy numbers first, then numbers that don't come out by eye**, so a guess can't pass.
- **One thing on the screen the whole lesson**: the same parabola, the same two lines. A story only where the question needs one, at their level: two phone plans, a split investment, a boat against the current.
- **Simple means clear and one step at a time, never easier maths.** What the grade before taught is shown and done together where it is first needed, never skipped. End on a question their test would ask.

## Rules for Maths

- **A graph above a question never shows its answer**, unless reading the graph is the lesson. Ask for both numbers of a point.
- **Set a sum out as a sum**: every step alone on its line between $ signs, never inside a sentence. Put the part that changes in `\mark{}` and it gets a colour: `$5 \times \mark{w} = 40$`.
- **The first worked example leaves no step out.**
- **Say what the number means**: "So the plans cost the same at 3 GB."
- **Use the words of their textbook, at their level**, each explained once, where it first stands.

## A Whole Maths Lesson

From the middle of a grade 10 course (Ontario MPM2D). The lesson before graphed $y = x^2$. Nothing is easier than their textbook: the last question is one from their unit test. Each line is one page, as you send it.

```
{"kind": "text", "say": "This is y equals x squared, moved. Follow it line by line. Does that make sense?", "point": "graph", "before": [{"plot": {"x": {"min": -7, "max": 7}, "y": {"min": -7, "max": 7}, "curves": [{"name": "f", "formula": "(x - V.x)^2 + V.y"}], "points": [{"name": "V", "label": "vertex", "x": 2, "y": 1, "drag": "none", "step": 1}]}}], "title": "Vertex Form", "body": "$y = (x - 2)^2 + 1$ is $y = x^2$ moved. Its lowest point is the **vertex**.\n\nThe bracket is zero when $x = 2$, so $y$ is smallest there:\n$y = 0 + 1 = 1$\n\nSo the vertex is $(2, 1)$."}
{"kind": "keypad", "say": "Same steps, new equation. The first step is yours.", "help": {"ask": "Try $x = -3$: what is $x + 3$ then?"}, "prompt": "$y = (x + 3)^2 + 2$. Which $x$ makes the bracket zero?", "sameAs": "-3", "form": "number", "mistakes": [{"entry": "3", "say": "At $x = 3$ the bracket is $6$, not zero."}], "whyRight": "$-3 + 3 = 0$, so the bracket is zero at $x = -3$."}
{"kind": "plot", "say": "The vertex is at x equals minus 3. Now lift it to the right height.", "point": "equation", "prompt": "Drag the vertex of $y = (x + 3)^2 + 2$ into place.", "x": {"min": -7, "max": 7}, "y": {"min": -7, "max": 7}, "curves": [{"name": "f", "formula": "(x - V.x)^2 + V.y"}], "points": [{"name": "V", "label": "vertex", "x": -3, "y": 0, "drag": "both", "step": 1}], "goal": {"say": "The vertex of y = (x + 3)^2 + 2 is at (-3, 2).", "all": [{"value": "V.x", "equals": -3}, {"value": "V.y", "equals": 2}]}, "wrong": "Your vertex is at $({V.x}, {V.y})$. With the bracket zero, $y = 0 + 2$.", "why": "The bracket is zero at $x = -3$, and then $y = 2$."}
{"kind": "plot", "say": "All of it is yours now.", "help": {"ask": "Start with the bracket: $x - 4$ is zero when $x = 4$. What is $y$ there?"}, "prompt": "Drag the vertex to where $y = (x - 4)^2 - 3$ has it.", "x": {"min": -7, "max": 7}, "y": {"min": -7, "max": 7}, "curves": [{"name": "f", "formula": "(x - V.x)^2 + V.y"}], "points": [{"name": "V", "label": "vertex", "x": 0, "y": 0, "drag": "both", "step": 1}], "goal": {"say": "The vertex of y = (x - 4)^2 - 3 is at (4, -3).", "all": [{"value": "V.x", "equals": 4}, {"value": "V.y", "equals": -3}]}, "wrong": "Your vertex is at $({V.x}, {V.y})$. Which $x$ makes $x - 4$ zero?", "why": "$x = 4$ makes the bracket zero, and then $y = -3$."}
{"kind": "plot", "say": "Mind the plus sign in the bracket.", "prompt": "Drag the vertex to where $y = (x + 1)^2 + 4$ has it.", "x": {"min": -7, "max": 7}, "y": {"min": -7, "max": 7}, "curves": [{"name": "f", "formula": "(x - V.x)^2 + V.y"}], "points": [{"name": "V", "label": "vertex", "x": 4, "y": -3, "drag": "both", "step": 1}], "goal": {"say": "The vertex of y = (x + 1)^2 + 4 is at (-1, 4).", "all": [{"value": "V.x", "equals": -1}, {"value": "V.y", "equals": 4}]}, "wrong": "Your vertex is at $({V.x}, {V.y})$. The bracket is $x + 1$: which $x$ makes it zero?", "why": "$x = -1$ makes $x + 1$ zero, so the vertex is $(-1, 4)$."}
{"kind": "plot", "say": "A question from your unit test.", "prompt": "State the vertex of $y = (x + 5)^2 - 6$.", "x": {"min": -7, "max": 7}, "y": {"min": -7, "max": 7}, "curves": [{"name": "f", "formula": "(x - V.x)^2 + V.y"}], "points": [{"name": "V", "label": "vertex", "x": -1, "y": 4, "drag": "both", "step": 1}], "goal": {"say": "The vertex of y = (x + 5)^2 - 6 is at (-5, -6).", "all": [{"value": "V.x", "equals": -5}, {"value": "V.y", "equals": -6}]}, "wrong": "Your vertex is at $({V.x}, {V.y})$. Which $x$ makes $x + 5$ zero?", "why": "$x = -5$ makes the bracket zero, and then $y = -6$."}
{"kind": "text", "say": "Next, writing the equation from the graph.", "body": "You can now read the vertex of any parabola from its equation."}
```
