# Math

## How a Math Idea Climbs

- **On a picture first.** It is shown done on a graph or a drawing, then a step of it is theirs there, and only then is it all in letters.
- **Easy numbers first, then numbers that don't come out by eye**, so a guess can't pass.
- **One thing on the screen the whole lesson**: the same parabola, the same two lines. A story only where the question needs one, at their level: two phone plans, a split investment, a boat against the current.
- **Simple means clear and one step at a time, never easier maths.** End on a question their test would ask, with numbers no page has used.
- **They check their own answer.** One step has them put it back into everything that was given: a crossing point into both equations.

## Rules for Math

- **A graph above a question never shows its answer**, unless reading the graph is the lesson. Ask for both numbers of a point.
- **Set a sum out as a sum**: every step alone on its line between $ signs, never inside a sentence. Put the part that changes in `\mark{}` and it gets a colour: `$5 \times \mark{w} = 40$`.
- **A worked example leaves no step out**, each line alone with its reason in brackets beside it: `$x = 2$ (add 2 to both sides)`.

## The Introduction

```
{"kind": "introduction", "title": "What Is a Parabola?", "before": [{"plot": {"x": {"min": 0, "max": 10}, "y": {"min": 0, "max": 5}, "curves": [{"formula": "-0.16 * (x - 5)^2 + 4"}]}}], "case": "Throw a ball to a friend 10 metres away. It rises to about 4 metres, then falls into their hands.", "what": "That path is a parabola. Its equation has an $x^2$ in it, which makes it curve. Bridges and satellite dishes have the same shape, and it finds the highest or lowest point of anything that rises and falls.", "course": "By the end, you'll look at a parabola on a graph and write its equation, which is what your unit test asks. We start with the simplest one, $y = x^2$, and move it one way at a time."}
```

## A Whole Math Lesson

From the middle of a grade 10 course (Ontario MPM2D). The lesson before graphed $y = x^2$. Nothing is easier than their textbook: the last question is one from their unit test. Each line is one page, as you send it.

```
{"kind": "text", "before": [{"plot": {"curves": [{"formula": "(x - V.x)^2 + V.y"}], "points": [{"name": "V", "label": "vertex", "x": 2, "y": 1, "drag": "none"}]}}], "title": "Vertex Form", "body": "$y = (x - 2)^2 + 1$ is $y = x^2$ moved. Its lowest point is the **vertex**, and two lines find it:\n\n$x - 2 = 0$ (a square is smallest when it is zero)\n$x = 2$ (add 2 to both sides)\n$y = 0 + 1 = 1$ (put $x = 2$ into the equation)\n\nSo the vertex is $(2, 1)$. Check it in the equation:\n\n$y = (2 - 2)^2 + 1 = 1$ (put $x = 2$ in)\n\nWith a plus, it goes the other way: $(x + 2)^2$ is zero when $x = -2$."}
{"kind": "keypad", "help": {"step": "Try $x = -1$: what is $x + 1$ then?"}, "prompt": "$y = (x + 1)^2 + 3$. Which $x$ makes the bracket zero?", "sameAs": "-1", "form": "number", "mistakes": [{"entry": "1", "say": "At $x = 1$ the bracket is $2$, not zero."}], "whyRight": "$-1 + 1 = 0$, so the bracket is zero at $x = -1$."}
{"kind": "plot", "prompt": "Drag the vertex of $y = (x + 1)^2 + 3$ into place.", "curves": [{"formula": "(x - V.x)^2 + V.y"}], "points": [{"name": "V", "label": "vertex", "x": -1, "y": 0}], "goal": {"say": "The vertex of y = (x + 1)^2 + 3 is at (-1, 3).", "all": [{"value": "V.x", "equals": -1}, {"value": "V.y", "equals": 3}]}, "wrong": "Your vertex is at $({V.x}, {V.y})$. With the bracket zero, $y = 0 + 3$.", "why": "The bracket is zero at $x = -1$, and then $y = 3$."}
{"kind": "keypad", "prompt": "Check $(-1, 3)$: put $x = -1$ into $y = (x + 1)^2 + 3$. What is $y$?", "sameAs": "3", "form": "number", "mistakes": [{"entry": "4", "say": "At $x = -1$ the bracket is $0$, and $0^2$ is $0$, not $1$."}], "whyRight": "$(-1 + 1)^2 + 3 = 0 + 3 = 3$, so the vertex is on the curve."}
{"kind": "plot", "help": {"step": "Start with the bracket: $x - 4$ is zero when $x = 4$. What is $y$ there?"}, "prompt": "Drag the vertex to where $y = (x - 4)^2 - 3$ has it.", "curves": [{"formula": "(x - V.x)^2 + V.y"}], "points": [{"name": "V", "label": "vertex", "x": 0, "y": 0}], "goal": {"say": "The vertex of y = (x - 4)^2 - 3 is at (4, -3).", "all": [{"value": "V.x", "equals": 4}, {"value": "V.y", "equals": -3}]}, "wrong": "Your vertex is at $({V.x}, {V.y})$. Which $x$ makes $x - 4$ zero?", "why": "$x = 4$ makes the bracket zero, and then $y = -3$."}
{"kind": "plot", "prompt": "State the vertex of $y = (x + 4)^2 - 3$.", "curves": [{"formula": "(x - V.x)^2 + V.y"}], "points": [{"name": "V", "label": "vertex", "x": 4, "y": -3}], "goal": {"say": "The vertex of y = (x + 4)^2 - 3 is at (-4, -3).", "all": [{"value": "V.x", "equals": -4}, {"value": "V.y", "equals": -3}]}, "wrong": "Your vertex is at $({V.x}, {V.y})$. Which $x$ makes $x + 4$ zero?", "why": "$x = -4$ makes the bracket zero, and then $y = -3$."}
{"kind": "text", "body": "You can now read the vertex of any parabola from its equation."}
```
