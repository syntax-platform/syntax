---
name: write-a-page
description: Write one page of a Syntax lesson that the learner does, and choose the right kind of page for an idea. Use when writing or rewriting any page, above all when you are about to write a page of text.
---

# Write a page to do

**Ask before you tell.** Whatever you were going to explain, turn into something the learner works out, and put the explanation in `why`. They read it at the moment they want it.

| You want them to | Use |
|---|---|
| see how one thing changes another | plot, with a goal |
| work out a number | keypad |
| know the steps, or the order something runs | put-in-order |
| tell similar things apart | match-pairs |
| judge a case, or predict a result | choose-one |
| find everything that fits | choose-many |
| build an expression | build-from-tiles |
| read code | read-code |
| write JavaScript or TypeScript | write-code |

- **One question, one screen.** The prompt is one or two short sentences. Put the thing being asked about above it in `before`: the code, the chart, the picture. "What does this print?" is enough when the code is right there.
- **Act on the thing itself.** Ask what happens, what comes next, which line is wrong. Do not ask for a definition, or what the course said.
- **Use a real case.** Real names, sizes and prices beat x, foo and 1, 2, 3.
- **Change the case each time.** Two pages that differ only in their numbers are one page.
- **`why` is one or two sentences** and gives the reason, not "Correct!" or the answer again. Keypad and tiles call it `whyRight`.
- **Reading is the exception.** Use a text page only for something nobody could guess, such as a name or a rule somebody made up. Two or three sentences, one idea, then a page that uses it.
- Leave out `task`. Each kind already says what to do.
- Maths goes in `$...$`. Code in a sentence goes in backticks.

**Weak:** a text page: "Casting to int removes the decimals. It does not round. 9.78 becomes 9." Then: "What does casting to int do?"
**Good:** no text page. The code `int price = (int) 9.78;` in `before`, and "What is in `price`?" with 10, 9 and 9.78. The `why`: "`(int)` cuts off everything after the point. It never rounds, so 9.78 becomes 9."
