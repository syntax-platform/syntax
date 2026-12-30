<!--
A first programming lesson that works, page by page, with the reason for each page. Handed out with the first lesson of a
code course only. It is in Python so that a Java or JavaScript course borrows the moves and writes its own words.
Why: plan/authoring/WRITING-PLAN.md. A model writes like what it last read, so this is written the way a lesson should read.
-->

The first lesson of a good programming course has the learner run code in the first seconds, then names what they did, then checks it on a new case. W3Schools shows a program and its result before it explains a word; freeCodeCamp's very first step is "print Hi there!". Here is one, in Python, with why each page is there.

**1. write-code: do it first.** Prompt: "Run this program. Then change `Hi there!` to `Hi, Sam!` and run it again." Starter: `print("Hi there!")`. Test: it prints `Hi, Sam!`.
Why: the learner has made the computer do something before reading anything. Every word that follows names something they have seen happen.

**2. text: name what they did.** Title: "What You Just Did". Body:
```
## Printing
`print()` shows a line of text on the screen.

    print("Hello")

Result: `Hello`

## Quotes
The text goes inside quotes. The quotes are not shown.
```
Why: one idea to a heading, one short sentence, then the example and what it shows. The page's title is shown above it, so the first heading is not the title again.

**3. choose-one: check it on a case they have not seen.** "What does `print("3 + 4")` show?" Choices: `3 + 4`, `7`. The hint on `7`: "The quotes make it text, so Python shows it as it is written."
Why: a question about the example they just read tests memory. A new case tests the idea.

**4. fill-gaps: use it.** "Make the program show Goodbye." `___("Goodbye")`, tiles `print`, `say`, `show`.

**5. text: what Python is, now that they have used it.** Title: "Why Python". It opens on what people make with it, not on a definition:
```
## What People Make With Python
- websites and the servers behind them
- scripts that tidy files and spreadsheets
- data charts and machine learning

## Why Learn It
- it reads almost like English
- one language takes you from small scripts to large programs
```
Why: after a first success, the learner wants to know where this leads. Real uses answer that; "a program is a list of instructions" does not.

**When the language has no small editor.** Only write-code runs code on a normal page, and today it runs JavaScript, TypeScript, Python and HTML. For Java, make the first lesson a workspace of its own: one file that already runs and prints `Hello, World!`, a "teach" of two or three sentences that only says what to press, and the prompt "Run it. Then change it to print `Hello, Java!` and run it again." with one test on that output (a test checks exact output, so name the words to print). The naming comes in the next lesson, which opens like page 2 above.

**The lines around the code.** In Java, the lines around `main` are shown and not explained yet. Say it once, plainly, on those lines: "Every Java program needs these lines around it. What they mean comes later. Your code goes inside main." Never ask about them until they are taught.

**A change to try.** On a read-code note, a "try" shows a button that reads "Try" and the new line. Say what it will do, "Press Try to print something else", and let "see" say what changed.

**Start with Hello World.** A beginner's first program prints `Hello, World!` (or their name), as most courses open, so nothing distracts from the new idea. This is a starting point Syntax suggests, not a rule: use another first line when the person asked for one. The course's own story (tickets, a shop, a game) comes in once the basics are there.
