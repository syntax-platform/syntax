# Python

Syntax runs this one, so the learner runs real code from the first lesson on. W3Schools has a page for each of these under "Python".

One new thing a lesson. A small quiz grows through part 1: each lesson adds the line it teaches, and a line that is not needed yet waits. After lesson 6 it greets the player, asks, checks and answers.

End each lesson with a write-code page. There they write or change one to three lines of the quiz, and running it shows what it does. Give the lines from earlier lessons in `code`, so only the new part is theirs to write. Where the program uses `input()`, each test says in `types` what the player types, so the quiz has to work for a right answer and a wrong one. Syntax's Python has `math` and `random`, and no `.title()`, `.ljust()`, `match`, `[::-1]`, files or other imports.

## Part 1: First programs
1. Make It Talk. `print("Hi")`, quotes round text. Trap: forgetting the quotes. (Python Syntax)
2. Give It a Name. Store text, print it, change it. The first page already prints a name, and they guess what shows. Trap: `name` against `"name"`. (Python Variables)
3. Ask the Player. `name = input("Your name? ")` waits, and stores what they type. Say on the page what the player types. Trap: `input()` without a name for the answer. (Python User Input)
4. Say It in a Sentence. `print(f"Hello, {name}!")`. It takes text and numbers alike, so no `str()`. Trap: the missing `f`. (Python Format Strings)
5. Is It Right? `answer == "Paris"` is `True` or `False`. Trap: `=` for `==`, and `"paris"` is not `"Paris"`. (Python Booleans)
6. Decide. `if` and `else`, the colon and the indent. First they guess what a finished `if` and `else` shows, for a right answer and a wrong one; they build one after that. Then one write-code page gives the `if` half and they add the `else` half; no page asks for all four lines at once. Trap: the line outside the indent always runs. (Python If Else)
7. Keep Score. `+ - *`, and `score = score + 10` inside the `if`. Trap: `score + 10` alone changes nothing. (Python Numbers)
8. Text or Number? They guess what `"2" + "3"` shows, then what `"2" + 3` does, and only then meet `int(input())`, with `<` and `>`. (Python Casting)
9. Share It Out. `//` for each share, then `%` for what is left. `/` gives a decimal: a lesson of its own, or none. (Python Operators)
10. The Whole Quiz: a name, two questions, a check, the score, a sentence.

The last lesson of a course, short or long, is the whole program with every line met so far, in the learner's hands: they order it, mend it, then write the missing lines and run it.

When a page with `input()` is right, a Play It button lets them type their own answers. So the very last page is a quiz of their own: write-code that starts from two comment lines, "Make a quiz about something you like: ask one question, check the answer, and reply to a right one and a wrong one." Its only test is `{"types": ["7"]}`, which takes any program that asks once and says something back. Its `why` says: "Press Play It, or hand it to a friend. The quiz is yours."

## Part 2: Many things
1. Both, Either, Not. `!=`, `and`, `or`, `not`, `elif`. Trap: `if x == 1 or 2`. (Python Booleans)
2. Hold Many. Lists: read, change, `append`, counting from 0. (Python Lists)
3. Go Through Them. `for item in list`. Trap: the line outside the indent runs once. (Python For Loops)
4. Count With Range. `range(5)` stops at 4. (Python For Loops)
5. Repeat While. `while` and the line that ends it. (Python While Loops)
6. Look It Up. Dictionaries: a key and its value. Trap: asking for a key that is not there. (Python Dictionaries)

## Part 3: Your own tools
1. Name Your Code. `def`, and calling it. (Python Functions)
2. Give and Get Back. Parameters and `return`. Trap: `print` is not `return`. (Python Functions)
3. Who Can See It. Local and global names. (Python Scope)
4. When It Breaks. Read an error, then `try` and `except`. (Python Try Except)
5. Use What Others Made. `import random`. (Python Modules)
6. Your Own Kind of Thing. `class`, `__init__`, `self`. (Python Classes)
