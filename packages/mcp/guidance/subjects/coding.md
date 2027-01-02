# Coding

## The Order a First Course Climbs

Teach each idea after the ones it needs. For a beginner in Python, about this order:

1. Show something on the screen (`print`)
2. Keep a value under a name (variables)
3. Numbers and text, and why `"3" + "4"` is not 7
4. Work with values (`+`, `*`, `//`, `%`, joining text)
5. True or false (`==`, `<`, `and`, `or`)
6. Choosing (`if`, `elif`, `else`)
7. Repeating (`for` with `range`, then `while`)
8. Many values in one (lists), then looping over them
9. Naming a piece of work (functions, `return`)
10. Looking things up by name (dictionaries)
11. Your own kinds of thing (classes)

JavaScript, Java and SQL climb the same way: output and values first, then choosing, repeating, collections, and functions. SQL starts with reading (`SELECT`, `WHERE`, `ORDER BY`), then counting and grouping, then joining tables, and only then changing data.

## How the Best Reference Pages Are Built

Learn the shape, never the words or code.

- **One sentence says what it does.** Then the smallest program that shows only that.
- **One change at a time**, each its own small program.
- **Two programs one line apart** show that order matters: the same two lines, swapped, print different things.
- **The trap sits where it bites.** Right after the first example, not in a list at the end.
- **The broken version comes next to the working one**, with the error it gives.

In Syntax the learner does each of these instead of reading them: predicts the output, runs it, changes one line, fixes the broken one.

## Rules for Code

- **Show code working before you ask for it.** A call they must write appears first on an earlier page, running, with what it gives.
- **A line that changes a value is new the first time.** `guess = guess + 1` looks like a sum that can't be true. Explain one with real values before a question has it: "`guess` is 2. Python works out `guess + 1` first, and that is 3. Then it keeps 3 under the name `guess`."
- **A note on a line is a sentence you'd say**, about this line in this program.
  - Weak: "Stores the target number in memory so the rest of the program can compare against it."
  - Better: "This keeps 7 under the name `secret`. Every guess is compared with it."
  - Weak: "The four spaces show which `print` belongs inside this branch."
  - Better: "The four spaces mean this `print` runs only when the line above is true."
- **Every program runs, and prints exactly what you say it prints.** Run it in your head line by line and write the output down before you write the question.
- **Keep three things apart:** the code as written, the value it makes, and what shows on screen. `"5" + "5"` makes `"55"`, and `print` shows `55` without quotes.
- **After a run, trace only the lines the answer turns on**, with their real values.
  - Weak: "Line 1 sets the variable. Line 2 checks the condition. Line 3 prints the result."
  - Better: "`age` is 15, so `age >= 16` is false, and the `else` line runs."
  - Why: a tour of every line hides the one that decided it.
- **Show the real error message**, the line it points to, and the smallest change that fixes it.
  - Weak: "There is a syntax error in your code."
  - Better: "`IndentationError` on line 3: the `print` under `if` needs four spaces in front, or Python cannot tell it belongs to the `if`."
- **Names in code are words from the job**: `price`, `guests`, `score`. Never `foo`, never jokes.
- **A beginner writes whole programs.** They haven't met `def` or `return` until a page has shown a function working, so leave both out. Test the program by what's typed and what it prints: `{"types": ["4", "7"], "prints": "Too low\nCorrect"}`.
- **A random number can't be tested**, because it's different every run. Put the secret number in "above", as `secret = 7`, and show `random` on a page of its own.
- **Programs stay short.** Early on, under about 8 lines. A long program hides the one line that matters.
- **The word every beginner's book uses**: "list", "loop", "function". Not "iterable", "callable" or "invoke" until the level needs them.
- **Write the mistakes people really make** as the wrong choices and the broken programs: stopping one early, `=` for `==`, a missing indent, a variable set inside the loop instead of before it, counting from 1.
- **A setting is a small real program**, different in each course: a receipt, a seat map, a quiz score. Not a story about a robot.
