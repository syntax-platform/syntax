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

**If the job needs chance, the computer picks.** A secret number, a dice roll or a shuffle has a "shown" step of its own that teaches `random`, and the last program uses it too: `secret = random.randint(1, 10)`.

**The last program is one they haven't read.** Its step says the one thing more it does, made from parts they know: "Write the whole game alone, and have it count the guesses too."

## Rules for Code

- **Every program runs as it stands, and prints exactly what you say.** Run it in your head line by line. `while total < 100:` needs `total = 0` above it.
- **Keep apart the code, the value it makes, and what shows on screen.** `"5" + "5"` makes `"55"`, and `print` shows `55` without quotes.
- **A reply traces only the lines the answer turns on**, with their real values: "`age` is 15, so `age >= 16` is false, and the `else` line runs."
- **Show the real error message**, the line it points to, and the smallest change that fixes it.
- **Names in code are words from the job**: `songs`, `price`, `score`.
- **A beginner writes whole programs**, with no `def` or `return` until a page has shown a function working. Test by what's typed, what chance gives and what it prints: `{"types": ["Sam", "Lee"], "random": [4, 6], "prints": "Sam rolls 4\nLee rolls 6"}`.
- **Where the computer picks, the test says what comes**: `secret = random.randint(1, 10)` is tested with `"random": [7]`.
- **Programs stay short**, under about 8 lines early on.

## The Introduction

```
{"kind": "introduction", "title": "What Is Python?", "before": [{"figure": {"type": "code", "language": "python", "code": "songs = [\"Intro\", \"Rain\", \"Storm\"]\nprint(len(songs))"}}], "case": "The music app on your phone keeps hundreds of songs, knows how many there are, and plays the next one when a song ends.", "what": "An app like that is a program: lines the computer follows from the top, one at a time. Python is a language for writing them, and people use it for websites, games and science.", "course": "By the end, you'll write a small playlist app of your own that keeps songs, counts them and plays them in order. Every lesson adds one new line of Python to it."}
```

## A Whole Coding Lesson

From the middle of a course whose job is a playlist app. They know `print` and names for values. A page shows the list, they add a song, a page shows `len`, they put it back in, and last they use both alone, in a program no page showed. Each line is one page, as you send it.

```
{"kind": "text", "title": "Keeping Songs in a List", "body": "Two songs under one name, in order:\n\n```python\nsongs = [\"Intro\", \"Rain\"]\nprint(songs)\n```\n\nSquare brackets make a **list**, and a comma keeps the songs apart. `print` shows the list with its brackets: `['Intro', 'Rain']`."}
{"kind": "run-code", "prompt": "Add \"Storm\" at the end.", "language": "python", "code": "songs = [\"Intro\", \"Rain\", ___]\nprint(songs)", "holes": [{"answer": "\"Storm\"", "others": [{"put": "Storm", "say": "Without quotes, Python looks for something called Storm and stops."}]}], "why": "The comma after \"Rain\" keeps the songs apart, and the new one goes last."}
{"kind": "text", "title": "Counting With len", "body": "```python\nsongs = [\"Intro\", \"Rain\", \"Storm\"]\nprint(len(songs))\n```\n\n`len` counts what is in a list. This list has 3 songs, so it prints `3`."}
{"kind": "run-code", "prompt": "Make it print how many songs there are.", "language": "python", "code": "songs = [\"Intro\", \"Rain\", \"Storm\", \"Sun\"]\nprint(___(songs))", "holes": [{"answer": "len", "others": [{"put": "print", "say": "That shows the songs themselves. Which word counted them?"}]}], "why": "`len(songs)` counts the 4 songs, and `print` shows the number."}
{"kind": "write-code", "help": {"step": "Start with the list: `songs = [\"Moon\", \"Tide\", \"Echo\", \"Glow\"]`. What shows it on the screen?"}, "prompt": "Keep Moon, Tide, Echo and Glow in a list. Print the list, then how many songs it has.", "language": "python", "code": "# Your playlist\n", "solution": "songs = [\"Moon\", \"Tide\", \"Echo\", \"Glow\"]\nprint(songs)\nprint(len(songs))", "tests": [{"prints": "['Moon', 'Tide', 'Echo', 'Glow']\n4"}], "hints": ["Start with a name, `=`, and the four songs in square brackets.", "One `print` shows the list, and the next one shows its `len`."], "why": "The first `print` shows the whole list. The second shows 4, because `len` counts the songs in it."}
{"kind": "text", "body": "Your playlist app now keeps its songs in a list, and counts them with `len`."}
```
