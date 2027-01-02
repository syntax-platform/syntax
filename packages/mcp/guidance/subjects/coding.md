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

## Rules for Code

- **A program is on the screen before they write one.** First they say what it shows, then change one line, and only then write their own. A call they must write has run on an earlier page, with what it gives.
- **A line that changes a value is new the first time.** `guess = guess + 1` looks like a sum that can't be true. Show it with real values: "`guess` is 2. Python works out `guess + 1` first, and that is 3. Then it keeps 3 under the name `guess`."
- **Every program runs, and prints exactly what you say it prints.** Run it in your head line by line, and write the output down before the question.
- **Keep apart the code, the value it makes, and what shows on screen.** `"5" + "5"` makes `"55"`, and `print` shows `55` without quotes.
- **A reply traces only the lines the answer turns on**, with their real values: "`age` is 15, so `age >= 16` is false, and the `else` line runs."
- **Show the real error message**, the line it points to, and the smallest change that fixes it.
- **Names in code are words from the job**: `price`, `guests`, `score`. A setting is a small real program, not a story about a robot.
- **A beginner writes whole programs**, with no `def` or `return` until a page has shown a function working. Test by what's typed and what it prints: `{"types": ["4", "7"], "prints": "Too low\nCorrect"}`.
- **A random number can't be tested.** Put the secret number in "above", as `secret = 7`, and show `random` on a page of its own.
- **Programs stay short**, under about 8 lines early on.
- **Wrong choices are the mistakes people really make**: stopping one early, `=` for `==`, a missing indent, a variable set inside the loop, counting from 1.

## A Whole Coding Lesson

Not the first lesson of a course, so it needs no opening. They know `print`. Six pages, one program: they say what a loop shows, change it, a page names it, then they use it and last write one alone. Each line is one page, as you send it.

```
{"kind": "choose-one", "before": [{"figure": {"type": "code", "language": "python", "code": "for n in range(3):\n    print(\"Hip hip hooray\")"}}], "prompt": "What does this program show?", "choices": [{"id": "three", "label": "Hip hip hooray, on three lines"}, {"id": "one", "label": "Hip hip hooray, once", "hint": "The line under `for` runs more than once. How many numbers does `range(3)` give?"}, {"id": "nums", "label": "0, 1 and 2", "hint": "Only what is in the `print` is shown, and it prints words, not `n`."}], "answer": "three", "why": "The line under `for` runs once for each number in `range(3)`: 0, 1 and 2. That is three times."}
{"kind": "run-code", "prompt": "Make it cheer 5 times.", "language": "python", "code": "for n in range(___):\n    print(\"Hip hip hooray\")", "holes": [{"answer": "5", "others": [{"put": "4", "say": "It cheered 4 times, one short."}, {"put": "6", "say": "It cheered 6 times, one too many."}]}], "why": "`range(5)` gives 5 numbers, so the line under it runs 5 times."}
{"kind": "text", "title": "Repeating With for", "body": "You could write the same `print` five times. `for` does it for you: the lines indented under it run once for each number `range` gives.\n\n```python\nfor n in range(5):\n    print(\"Hip hip hooray\")\n```\n\nThis is a **loop**. The four spaces in front of `print` put it inside the loop."}
{"kind": "choose-one", "before": [{"figure": {"type": "code", "language": "python", "code": "for n in range(3):\n    print(n)"}}], "prompt": "What does this program show?", "choices": [{"id": "zero", "label": "0, 1, 2"}, {"id": "one", "label": "1, 2, 3", "hint": "`range` starts counting at 0."}, {"id": "three", "label": "3", "hint": "`print(n)` runs each time round, not only at the end."}], "answer": "zero", "why": "Each time round, `n` is the next number from `range(3)`, and that starts at 0. So it shows 0, then 1, then 2."}
{"kind": "run-code", "prompt": "Make it count from 1 to 5.", "language": "python", "code": "for n in range(5):\n    print(___)", "holes": [{"answer": "n + 1", "others": [{"put": "n", "say": "That counts 0 to 4. Each number needs to be 1 bigger."}, {"put": "5", "say": "That shows 5 every time round. Use `n`, which changes."}]}], "why": "`n` goes 0 to 4, so `n + 1` goes 1 to 5."}
{"kind": "write-code", "prompt": "Print the 7 times table, from 7 to 35, one number on each line.", "language": "python", "code": "# Write your loop here\n", "solution": "for n in range(5):\n    print(7 * (n + 1))", "tests": [{"prints": "7\n14\n21\n28\n35"}], "hints": ["Start from the loop that counted 1 to 5.", "Each line is 7 times the count."], "why": "The count goes 1 to 5, and each line shows 7 times it."}
```
