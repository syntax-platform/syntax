# Maths

## How a Maths Idea Climbs

- **Start from the question the idea answers**, when it has one: how long a candle burns, whether a ramp is too steep for a wheelchair. The letters then mean that thing. Drop the story once the symbols carry the idea, and give the last pages bare.
- **Do it with numbers before you name it.** They work out two or three cases. The formula is then the short way to write what they already did.
- **Easy numbers first, then numbers that do not come out by eye.** Early pages can be done in the head. Later ones need the method, so a guess cannot pass.
- **Thing, then picture, then symbols on the same picture.** Things they count or measure, then the same things drawn, then the letters written on that drawing.
- **Why it works, once with numbers, then for every case.** A proof is a page of its own, with something to do on it.

## Rules for Maths

- **Show the graph once they have worked the place out**, and ask what it means there. Above a question, a graph never shows its answer unless reading graphs is the lesson. Ask for both numbers of a point.
- **Set a sum out as a sum**: every step alone on its line between $ signs, never inside a sentence. Put the part that changes in `\mark{}` and it gets a colour: `$5 \times \mark{w} = 40$`.
- **The first worked example leaves no step out.** Between $2x + 10 = 4x + 2$ and $x = 4$ stands $8 = 2x$. Show it, or they can't follow.
- **The first try uses only what they can already do.** A new method is asked for after a page has named it.
- **Say what the number means at the end**: "So the tank is full after 4 hours."
- **Use the words of their textbook, at their level**, and explain each school word once, where it first stands.

## A Whole Maths Lesson

From the middle of a course. One scene, one idea: they work out two taxi rides, the second with the taxi's graph above it, which only gets them close, a page names what they did, they use it on bare equations, and last they write and solve one alone. Each line is one page, as you send it.

```
{"kind": "keypad", "prompt": "A taxi costs $3 to get in, then $2 for each km. Your ride cost $15. How many km was it?", "sameAs": "6", "form": "number", "mistakes": [{"entry": "12", "say": "$12 is what the kilometres cost. Each one is $2 of that."}, {"entry": "7.5", "say": "That shares all $15 out between the kilometres, but $3 of it was for getting in."}], "whyRight": "Take off the $3 for getting in, and $12 is left for the kilometres. At $2 each, that is 6 km."}
{"kind": "keypad", "before": [{"plot": {"x": {"min": 0, "max": 12, "label": "km"}, "y": {"min": 0, "max": 30, "label": "dollars"}, "curves": [{"name": "taxi", "formula": "2x + 3", "label": "Price", "color": "blue"}]}, "answer": {"point": ["answer", 24]}}], "prompt": "This is what every ride costs. One ride cost $24. How many km was it?", "sameAs": "10.5", "form": "decimal", "mistakes": [{"entry": "12", "say": "That halves all $24. Take off the $3 for getting in first."}, {"entry": "10", "say": "The graph gets you close. At 10 km the ride is $23, a dollar short."}], "whyRight": "$24 take away $3 leaves $21 for the kilometres, and $21 is 10.5 lots of $2. The graph gets you near; working it out gets you exactly."}
{"kind": "text", "title": "Undoing Steps in Reverse", "body": "Call the kilometres $x$. The taxi works the price out forwards: $x$ times 2, then add 3.\n\n$2x + 3 = 15$\n\nYou worked backwards, starting with what was done last. You took off the 3, then halved:\n\n$2x = 12$\n$x = 6$\n\nBoth sides are the same number of dollars. So whatever you do to one side, do to the other, and they stay equal."}
{"kind": "solution", "prompt": "Solve for $x$.", "given": ["5x + 4 = 29"], "find": ["x"], "solution": ["5x = 25", "x = 5"], "mistakes": [{"line": "5x = 33", "say": "You added 4 to the right side. The 4 was added to $5x$, so take it away from both sides."}], "hints": ["What was done to $x$ last? Undo that first."], "why": "The 4 was added last, so it comes off first, and then dividing by 5 leaves $x$."}
{"kind": "solution", "prompt": "This time $x$ is divided by 4 first. Solve for $x$.", "given": ["\\frac{x}{4} + 2 = 5"], "find": ["x"], "solution": ["\\frac{x}{4} = 3", "x = 12"], "mistakes": [{"line": "x = 3", "say": "You took off the 2, and $x$ is still divided by 4. Undo that too: times both sides by 4."}], "why": "The 2 was added last, so it comes off first. Before that $x$ was divided by 4, and multiplying by 4 undoes it."}
{"kind": "solution", "prompt": "A gym costs $20 to join and $15 a month. Sam has paid $110 so far. Write an equation for $m$, the number of months, and solve it.", "find": ["m"], "solution": ["15m + 20 = 110", "15m = 90", "m = 6"], "mistakes": [{"line": "15m = 130", "say": "You added 20 to 110. The 20 was added to $15m$, so take it off both sides."}], "why": "The months cost $15m$ and joining adds 20, so $15m + 20 = 110$. Taking off the 20 and dividing by 15 gives 6: Sam has been a member for 6 months."}
```
