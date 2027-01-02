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

- **Every program runs as it stands, and prints exactly what you say.** Run it in your head line by line. `while total < 100:` needs `total = 0` above it.
- **Keep apart the code, the value it makes, and what shows on screen.** `"5" + "5"` makes `"55"`, and `print` shows `55` without quotes.
- **A reply traces only the lines the answer turns on**, with their real values: "`age` is 15, so `age >= 16` is false, and the `else` line runs."
- **Show the real error message**, the line it points to, and the smallest change that fixes it.
- **Names in code are words from the job**: `songs`, `price`, `score`.
- **A beginner writes whole programs**, with no `def` or `return` until a page has shown a function working. Test by what's typed and what it prints: `{"types": ["4", "7"], "prints": "Too low\nCorrect"}`.
- **A random number can't be tested.** Put it in "above", as `secret = 7`.
- **Programs stay short**, under about 8 lines early on.

## A Whole Coding Lesson

From the middle of a course whose job is a playlist app. They know `print` and names for values. A page shows the list, they add a song, a page shows `len`, they count with it twice, and last they write it alone. Each line is one page, as you send it.

```
{"kind": "text", "say": "Your app keeps its songs together now. Read it line by line. Does that make sense?", "title": "Keeping Songs in a List", "body": "Two songs under one name, in order:\n\n```python\nsongs = [\"Intro\", \"Rain\"]\nprint(songs)\n```\n\nSquare brackets make a **list**, and a comma keeps the songs apart. `print` shows the list with its brackets: `['Intro', 'Rain']`."}
{"kind": "run-code", "say": "Same list. The third song is yours to add.", "prompt": "Add \"Storm\" at the end.", "language": "python", "code": "songs = [\"Intro\", \"Rain\", ___]\nprint(songs)", "holes": [{"answer": "\"Storm\"", "others": [{"put": "Storm", "say": "Without quotes, Python looks for something called Storm and stops."}]}], "why": "The comma after \"Rain\" keeps the songs apart, and the new one goes last."}
{"kind": "text", "say": "One new word on the last line. It counts the songs.", "point": "line 2", "title": "Counting With len", "body": "```python\nsongs = [\"Intro\", \"Rain\", \"Storm\"]\nprint(len(songs))\n```\n\n`len` counts what is in a list. This list has 3 songs, so it prints `3`."}
{"kind": "keypad", "say": "Same program, one more song.", "help": {"ask": "Count the songs between the brackets: Intro is one, Rain is two. Go on."}, "before": [{"figure": {"type": "code", "language": "python", "code": "songs = [\"Intro\", \"Rain\", \"Storm\", \"Sun\"]\nprint(len(songs))"}}], "prompt": "What does it print?", "sameAs": "4", "form": "number", "mistakes": [{"entry": "3", "say": "That was before \"Sun\" came in. Count the songs in the list now."}, {"entry": "17", "say": "17 is every letter of the songs. `len` of a list counts its songs."}], "whyRight": "Four songs in the list, so `len` counts 4."}
{"kind": "run-code", "say": "The counting word is gone. Put it back.", "prompt": "Make it print how many songs there are.", "language": "python", "code": "songs = [\"Intro\", \"Rain\", \"Storm\", \"Sun\"]\nprint(___(songs))", "holes": [{"answer": "len", "others": [{"put": "print", "say": "That shows the songs themselves. Which word counted them?"}]}], "why": "`len(songs)` counts the 4 songs, and `print` shows the number."}
{"kind": "write-code", "say": "Now a playlist of your own, from an empty page.", "help": {"ask": "Start with the list: `songs = [\"Intro\", \"Rain\", \"Storm\"]`. What goes on the next line to count it?"}, "prompt": "Make a list of three songs and print how many.", "language": "python", "code": "# Your playlist\n", "solution": "songs = [\"Intro\", \"Rain\", \"Storm\"]\nprint(len(songs))", "tests": [{"prints": "3"}], "hints": ["Start with a name, `=`, and three songs in square brackets.", "Then `print`, with `len` of your list inside."], "why": "Your list holds three songs, so `len` counts 3."}
{"kind": "text", "say": "The app can hold songs now. Next, it plays them in order.", "body": "Your playlist app now keeps its songs in a list, and counts them with `len`."}
```
