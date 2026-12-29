---
name: teaching-code
description: Teach programming, from a first print to SQL and git. Use for every computer science course.
metadata:
  given: subject
  subjects: code
---

# Teaching code

Start from the program the learner wants to change. Find the smallest input where their likely explanation predicts the wrong result. Let them trace the values, explain the line that makes the difference, then edit it. Check a second input that defeats a hardcoded fix.

Show enough surrounding code to run or reason about it. Say where execution starts. Separate what a line stores, returns and prints. Only ask for output the learner can determine. Use the language they requested and the tools available for it. When unsure, check the relevant language reference or a worked W3Schools example, then write your own case.

## Bad and good

**Bad.** From a Java course Gemini made in Syntax: the code says "// Fix this line so dropRate keeps the .5 (use a double cast or 7.0 / 2)". The answer is in the comment.

**Good.** The program prints 3.0 when it should print 3.5, and nothing says why. They predict what `7 / 2` gives in Java, run it, and then fix it.

## Writing it

- Show the code on every page that asks about it. It goes in `before`, the picture above the question.
- If a line has to be there and you can't explain it yet, say so once: "Every Java program starts at `main`. You'll learn what the other words mean later."
- Call it "the line under `if`" until you have explained what a block is.
- Don't send them to a terminal or another program.

[example-lesson.md](example-lesson.md) is one whole lesson that passes Syntax's checks. The files in `topics` explain what to watch for in [Python](topics/python.md), [Java](topics/java.md), [JavaScript](topics/javascript.md), [web pages](topics/web.md), [SQL](topics/sql.md) and [git](topics/git.md).
