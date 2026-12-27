---
subject: code
topics: python
---

# Python

Lesson 1 is the opening: what Python is, what this course will teach, then one print. It is not a lesson named Printing Text. A five-lesson quiz then stores a word, asks the player, checks with if and else, and ends on a whole quiz. f-strings, booleans on their own, numbers and the rest wait in later, in this order.

Syntax runs this one, so the learner runs real code from the first lesson on. W3Schools has a page for each of these under "Python".

One new thing a lesson. A small quiz grows through part 1: each lesson adds the line it teaches, and a line that is not needed yet waits. By If and Else it greets the player, asks, checks and answers.

The main page is read-code or run-code. End each lesson with write-code: they write or change one to three lines of the quiz, and running it shows what it does. On the first print, `code` is empty. After that, earlier lines stand in `code`, so only the new part is theirs. A lesson that has not taught `input()` or `if` must not use them. Where the program uses `input()`, each test says in `types` what the player types, so the quiz has to work for a right answer and a wrong one. Syntax's Python has `math` and `random`, and no `.title()`, `.ljust()`, `match`, `[::-1]`, files or other imports.

Where a lesson is about a function, or a program of two files, a workspace can be the whole lesson: from part 3 on, plan every second one so.

## Part 1: First programs
1. Printing Text. `print("Hi")`, quotes round text. Common mistake: forgetting the quotes. (Python Syntax)
2. Storing Text in a Variable. Store text, print it, change it. The first page already prints a name, and they guess what shows. Common mistake: `name` against `"name"`. (Python Variables)
3. Asking the Player a Question. `name = input("Your name? ")` waits, and stores what they type. Say on the page what the player types. Common mistake: `input()` without a name for the answer. (Python User Input)
4. Putting Values in a Sentence. `print(f"Hello, {name}!")`. It takes text and numbers alike, so no `str()`. Common mistake: the missing `f`. (Python Format Strings)
5. Checking an Answer. `answer == "Paris"` is `True` or `False`. Common mistake: `=` for `==`, and `"paris"` is not `"Paris"`. (Python Booleans)
6. If and Else. `if` and `else`, the colon and the indent. First they guess what a finished `if` and `else` shows, for a right answer and a wrong one; they build one after that. Then one write-code page gives the `if` half and they add the `else` half; no page asks for all four lines at once. Common mistake: the line outside the indent always runs. (Python If Else)
7. Keeping Score. `+ - *`, and `score = score + 10` inside the `if`. Common mistake: `score + 10` alone changes nothing. (Python Numbers)
8. Turning Text Into Numbers. They guess what `"2" + "3"` shows, then what `"2" + 3` does, and only then meet `int(input())`, with `<` and `>`. (Python Casting)
9. Division and Remainders. `//` for each share, then `%` for what is left. `/` gives a decimal: a lesson of its own, or none. (Python Operators)
10. Building the Quiz. a name, two questions, a check, the score, a sentence.

The last lesson of a course, short or long, is the whole program with every line met so far, in the learner's hands: they order it, mend it, then write the missing lines and run it.

When a page with `input()` is right, a Play It button lets them type their own answers. So the very last page is a quiz of their own; Syntax hands you that page with the last lesson.

## Part 2: Many things
1. Combining Conditions. `!=`, `and`, `or`, `not`, `elif`. Common mistake: `if x == 1 or 2`. (Python Booleans)
2. Lists. Lists: read, change, `append`, counting from 0. (Python Lists)
3. Looping Over a List. `for item in list`. Common mistake: the line outside the indent runs once. (Python For Loops)
4. Counting With range. `range(5)` stops at 4. (Python For Loops)
5. While Loops. `while` and the line that ends it. (Python While Loops)
6. Dictionaries. Dictionaries: a key and its value. Common mistake: asking for a key that is not there. (Python Dictionaries)

## Part 3: Your own tools
1. Writing a Function. `def`, and calling it. (Python Functions)
2. Returning a Value. Parameters and `return`. Common mistake: `print` is not `return`. (Python Functions)
3. Where Variables Can Be Used. Local and global names. (Python Scope)
4. Handling Errors. Read an error, then `try` and `except`. (Python Try Except)
5. Importing Modules. `import random`. (Python Modules)
6. Classes. `class`, `__init__`, `self`. (Python Classes)
