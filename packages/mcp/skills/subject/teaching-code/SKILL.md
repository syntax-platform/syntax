---
name: teaching-code
description: Teach programming, from a first print to SQL and git. Use for every computer science course.
metadata:
  given: subject
  subjects: code
---

# Teaching code

- The learner reads, mends and builds real lines from the first page. Every question about code has the code in `before`.
- One sentence says what it is, beside the smallest program; they predict what it prints, then run it. Then change one value, fill a gap, mend a line, build the lines, write it all. Never two steps at once. Something broken to mend by lesson 2.
- One program grows through the course. fill-gaps leaves out what this lesson taught; put-in-order builds lines; write-code runs Python, JavaScript and TypeScript and shows a web page as it is written, and in those a lesson ends with one.
- Catch the mistakes beginners make: `=` read as "equal for ever", counting from 1, `range(1, 5)` taken to include 5, `"2" + "3"` read as 5, a print taken for a returned value.
- Leave out a line the language demands but you cannot explain yet, and say so once. The last lesson shows the whole file.
- Read the reference page its topic file names for each lesson, then explain as plainly, in your own words.
- Run each program in your head, line by line, before you say what it prints. Never send the learner to a terminal or an editor.

## Bad and good

**Bad.** From a Java course Gemini made in Syntax: the code says "// Fix this line so dropRate keeps the .5 (use a double cast or 7.0 / 2)". The answer is in the comment.

**Good.** The program prints 3.0 when it should print 3.5, and nothing says why. They predict what `7 / 2` gives in Java, run it, and then fix it.

## From reading to writing

For a `while` loop:

1. **Meet it.** One sentence says what `while` does, beside a four-line countdown. They press each line to see its job. (`read-code`)
2. **Predict.** They work out what a finished program prints. (`keypad`)
3. **Run.** They change one number and watch it run. (`run-code`)
4. **Explain.** The text page says why it stopped where it did.
5. **Look closer.** A countdown never stops. They find out why. (`choose-one`)
6. **Change.** They put in the missing part of a line. (`fill-gaps`)
7. **Make.** They write a countdown themselves. (`write-code`)

`put-in-order` fits between reading and writing for a beginner. Putting the lines of a program in order took students less time than writing it, and they did as well on the test after.

## Mistakes research keeps finding

Use these for `trap` and for wrong choices. Each one comes from treating the computer like a person, or code like maths.

| They think | So they answer | Catch it with |
| --- | --- | --- |
| `=` means the two sides are equal for ever | after `b = a` and `a = 7`, `b` is 7 too | a table of each value, line by line |
| a variable keeps its old values | `x` holds 3 and 5 | `run-code` printing `x` after each line |
| `x = x + 1` can't be true | it does nothing | the old and new value side by side |
| the lines under a loop run once | one line printed | `run-code`, counting the lines printed |
| `while` stops the moment its test is false | the lines after the change are skipped | a table of one turn of the loop |
| `range(1, 5)` includes 5 | 1, 2, 3, 4, 5 | `fill-gaps` on the end number |
| counting starts at 1 | `items[1]` is the first | `run-code` printing `items[0]` |
| `"2" + "3"` is 5 | 5 | predict, then run |
| `print` gives back a value | a function that prints returns its answer | a program that uses the result |
| defining a function runs it | the greeting appears at once | a program with no call, run |
| a name says what it holds | `biggest` is always the biggest | a program where `biggest` is wrong |

In SQL, `= NULL` finds nothing, and a plain `JOIN` drops rows with no match. In git, `commit` only saves on your computer; `push` sends it.

## Check the program yourself

Run it in your head one line at a time and write down each value. For a countdown from 3:

| `left` | prints |
| --- | --- |
| 3 | 3 |
| 2 | 2 |
| 1 | 1 |
| 0 | Go |

A table like this is also a good thing to show the learner, once, when a loop surprises them: it makes the computer's steps visible.

## Which page runs which language

| Lesson type | Languages |
| --- | --- |
| `run-code` | Python |
| `write-code` | Python, JavaScript, TypeScript, and HTML with CSS |
| `workspace` | Python and Java |

For any other language, such as SQL, show the code and ask about it. The learner can't run it here.

## Writing it

- Show the code on every page that asks about it. It goes in `before`, the picture above the question.
- If a line has to be there and you can't explain it yet, say so once: "Every Java program starts at `main`. You'll learn what the other words mean later."
- Call it "the line under `if`" until you have explained what a block is.
- Don't send them to a terminal or another program.

[example-lesson.md](example-lesson.md) is one whole lesson that passes Syntax's checks. The files in `topics` give a good order of lessons for [Python](topics/python.md), [Java](topics/java.md), [JavaScript](topics/javascript.md), [web pages](topics/web.md), [SQL](topics/sql.md) and [git](topics/git.md).
