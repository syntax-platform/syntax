# Maths

## How a Maths Idea Climbs

- **Start from the question the idea answers**, when it has one: how long a candle burns, whether a ramp is too steep for a wheelchair. The letters then mean that thing. Drop the story once the symbols carry the idea, and give the last pages bare.
- **Do it with numbers before you name it.** They work out two or three cases. The formula is then the short way to write what they already did.
- **Easy numbers first, then numbers that do not come out by eye.** Early pages can be done in the head. Later ones need the method, so a guess cannot pass.
- **Thing, then picture, then symbols on the same picture.** Things they count or measure, then the same things drawn, then the letters written on that drawing.
- **Why it works, once with numbers, then for every case.** A proof is a page of its own, with something to do on it.

## Rules for Maths

- **The picture has a real scale**, with the numbers on it. Ask for a place they work out first, then put there: "the vertex of $y = (x - 2)^2 + 3$". Never "drag it until it fits".
- **Say what each letter stands for, with its unit**: "$t$ is the number of hours since the tank started filling."
- **Set a sum out as a sum**: every step alone on its line between $ signs, never inside a sentence. Put the part that changes in `\mark{}` and it gets a colour: `$5 \times \mark{w} = 40$`.
- **The first try uses only what they can already do.** A new method is asked for after a page has named it.
- **When something disappears, show where it went.** "$5x - 3x$ is $2x$, and $3x - 3x$ is 0, so the right side has no $x$ left."
- **Say what the number means at the end.** "So the tank is full after 4 hours", not only "$x = 4$".
- **A rule says when it holds.** Test the odd case (0, a negative, a fraction) before you write "always".
- **Explain the step, not a trick.** "Take 3 from both sides. The two sides stay equal, and the 3 on the left is gone", never "move the 3 over and change its sign".
- **Wrong answers come from real slips**, each with the number it gives: adding what should be multiplied, a lost minus sign, a step on one side only.
- **In a worked solution, say what their line did, then what to do with it**: "You took 1 from the right side only. Take 1 from the left side too."
- **Use the words of their textbook, at their level**, and explain each school word once, where it first stands. Never "clearly" or "it follows that" in place of the step.

## A Whole Maths Lesson

Not the first lesson of a course, so it needs no opening. Six pages, one scene, one idea: they work out two taxi rides, a page names what they did, they use it on bare equations, and last they write and solve one alone. Each line is one page, as you send it.

```
{"kind": "keypad", "prompt": "A taxi costs $3 to get in, then $2 for each km. Your ride cost $15. How many km was it?", "sameAs": "6", "form": "number", "mistakes": [{"entry": "12", "say": "$12 is what the kilometres cost. Each one is $2 of that."}, {"entry": "7.5", "say": "That shares all $15 out between the kilometres, but $3 of it was for getting in."}], "whyRight": "Take off the $3 for getting in, and $12 is left for the kilometres. At $2 each, that is 6 km."}
{"kind": "keypad", "prompt": "The same taxi. This ride cost $23. How many km was it?", "sameAs": "10", "form": "number", "mistakes": [{"entry": "11.5", "say": "That halves all $23. Take off the $3 for getting in first."}], "whyRight": "$23 take away $3 leaves $20 for the kilometres, and $20 is 10 lots of $2."}
{"kind": "text", "title": "Undoing Steps in Reverse", "body": "Call the kilometres $x$. The taxi works the price out forwards: $x$ times 2, then add 3.\n\n$2x + 3 = 15$\n\nYou worked backwards, starting with what was done last. You took off the 3, then halved:\n\n$2x = 12$\n$x = 6$\n\nBoth sides are the same number of dollars. So whatever you do to one side, do to the other, and they stay equal."}
{"kind": "solution", "prompt": "Solve for $x$.", "given": ["5x + 4 = 29"], "find": ["x"], "solution": ["5x = 25", "x = 5"], "mistakes": [{"line": "5x = 33", "say": "You added 4 to the right side. The 4 was added to $5x$, so take it away from both sides."}], "hints": ["What was done to $x$ last? Undo that first."], "why": "The 4 was added last, so it comes off first, and then dividing by 5 leaves $x$."}
{"kind": "solution", "prompt": "This time $x$ is divided by 4 first. Solve for $x$.", "given": ["\\frac{x}{4} + 2 = 5"], "find": ["x"], "solution": ["\\frac{x}{4} = 3", "x = 12"], "mistakes": [{"line": "x = 3", "say": "You took off the 2, and $x$ is still divided by 4. Undo that too: times both sides by 4."}], "why": "The 2 was added last, so it comes off first. Before that $x$ was divided by 4, and multiplying by 4 undoes it."}
{"kind": "solution", "prompt": "A gym costs $20 to join and $15 a month. Sam has paid $110 so far. Write an equation for $m$, the number of months, and solve it.", "find": ["m"], "solution": ["15m + 20 = 110", "15m = 90", "m = 6"], "mistakes": [{"line": "15m = 130", "say": "You added 20 to 110. The 20 was added to $15m$, so take it off both sides."}], "why": "The months cost $15m$ and joining adds 20, so $15m + 20 = 110$. Taking off the 20 and dividing by 15 gives 6: Sam has been a member for 6 months."}
```
