"""Builds the benchmark Java course (chapter 1) as a Syntax course file.

Run: python3 -I java_course.py OUT.syntax
Every workspace solution and every error claimed in the words is checked separately by check_java.py.
"""
import json
import re
import sys

PROGRAM = """public class Main {{
    public static void main(String[] args) {{
{body}
    }}
}}
"""


def program(*lines, blank=False):
    body = "\n".join("        " + line for line in lines) if lines else ""
    if blank and not lines:
        body = ""
    return PROGRAM.format(body=body)


def text(pid, title, body):
    return {"id": pid, "kind": "text", "input": {"title": title, "body": body}}


def read_code(pid, title, body, code, notes):
    return {"id": pid, "kind": "read-code", "input": {"title": title, "body": body, "language": "java", "code": code, "notes": notes}}


def choose_one(pid, prompt, choices, answer, why, before=None):
    page = {"id": pid, "kind": "choose-one", "input": {"prompt": prompt, "choices": choices, "answer": answer, "why": why}}
    if before:
        page["before"] = [{"text": "```java\n" + before + "\n```"}]
    return page


def choose_many(pid, prompt, choices, answers, why):
    return {"id": pid, "kind": "choose-many", "input": {"prompt": prompt, "choices": choices, "answers": answers, "why": why}}


def put_in_order(pid, prompt, items, why, output=None):
    page = {"id": pid, "kind": "put-in-order", "input": {"prompt": prompt, "items": items, "why": why}}
    if output:
        page["before"] = [{"text": "```text\n" + output + "\n```"}]
    return page


def workspace(pid, title, teach, prompt, code, solution, tests, hints, why):
    return {"id": pid, "kind": "workspace", "input": {
        "title": title, "teach": teach, "prompt": prompt, "language": "java",
        "files": [{"name": "Main.java", "code": code, "solution": solution}],
        "tests": tests, "hints": hints, "why": why,
    }}


def first(page):
    page["input"]["questionFirst"] = True
    return page


def c(cid, label, hint=None):
    out = {"id": cid, "label": label}
    if hint:
        out["hint"] = hint
    return out


# ---------------------------------------------------------------- Lesson 1: Meet Java

meet_java = {"id": "meet-java", "name": "Meet Java", "pages": [
    text("what-java-is", "What Java Is", """## A Language for Instructions
Java is a programming language. You write instructions in it, and the computer carries them out one at a time, in the order you wrote them. Together, these instructions are called a **program**.

## Where Java Is Used
Java has been in use since 1995. Programmers use it to build Android apps, Minecraft: Java Edition, and the systems behind banks, online shops and airlines.

## What You Will Do
Each lesson shows a few lines of Java, what they do when they run, and why. Then you write and run the code yourself, with nothing to install. By the end of this chapter, you'll have written a program that prints a launch report."""),

    read_code("whole-program", "A Whole Java Program",
              "This is a complete Java program. When it runs, it prints one line of text. The notes go through it line by line.",
              program('System.out.println("Ready for launch");').rstrip("\n"),
              [
                  {"on": "public class Main {",
                   "say": "All Java code goes inside a **class**. This class is named `Main`. The curly brace `{` at the end of this line opens the class, and the last `}` in the program closes it."},
                  {"on": "public static void main(String[] args) {",
                   "say": "This line starts `main`, the part of the program Java runs first. You type it the same way in every program. `public`, `static`, `void` and `String[] args` each have a job that later chapters explain. For now, your code goes between this `{` and its matching `}`."},
                  {"on": 'System.out.println("Ready for launch");',
                   "say": "`System.out.println()` prints whatever you put between its parentheses, the round brackets `( )`. Text goes inside double quotes, so this program prints `Ready for launch`. The semicolon `;` marks where the instruction ends."},
              ]),

    first(workspace("run-first-program", "Run Your First Program",
              """## Run It
Press **Run**. What the program prints appears under the code, in the **Output** panel.

## Change It
The program prints the text between the double quotes. Change that text, press **Run** again, and the output changes with it.""",
              """Run the program and check that it prints `Ready for launch`.

Then change the text between the double quotes so the program prints:

```text
Countdown starting
```""",
              program('System.out.println("Ready for launch");'),
              program('System.out.println("Countdown starting");'),
              [{"prints": "Countdown starting",
                "hint": "Change only the words between the double quotes. Keep both quotes, the parentheses and the semicolon at the end."}],
              ["The text to change is on the third line, between the double quotes.",
               "Replace Ready for launch with Countdown starting, and keep the double quotes around it."],
              "`println` prints exactly what is between the double quotes, so when you change that text, the output changes too.")),

    choose_one("which-part-to-change", "To print a different message, which part of this line do you change?",
               [c("text", "The text between the double quotes"),
                c("println", "println", "println is the name of the instruction. Java knows println, so a different word there gives an error."),
                c("system", "System.out", "System.out is where the text goes: the screen. Change it, and Java won't know where to print.")],
               "text",
               "`println` prints whatever is between the double quotes, so the text there is the part you choose.",
               before='System.out.println("Countdown starting");'),
]}

# ---------------------------------------------------------------- Lesson 2: Print Text

print_text = {"id": "print-text", "name": "Print Lines of Text", "pages": [
    text("println-text", "Print Lines of Text", """## One Line
`System.out.println()` prints the text you put between its parentheses. The name `println` is short for "print line". The text goes inside double quotes:
```java
System.out.println("Fuel tanks full");
```
This prints:
```text
Fuel tanks full
```
The double quotes mark where the text starts and ends. They are not printed.

## More Lines
An instruction like this, ending in a semicolon, is called a **statement**. Each `println` statement prints its text and then moves to a new line, so two statements print two lines, in the order you wrote them:
```java
System.out.println("Fuel tanks full");
System.out.println("Engines ready");
```
This prints:
```text
Fuel tanks full
Engines ready
```"""),

    put_in_order("order-the-lines", "Put the statements in order so the program prints these three lines.",
                 [{"id": "crew", "label": 'System.out.println("Crew on board");'},
                  {"id": "hatch", "label": 'System.out.println("Hatch closed");'},
                  {"id": "lift", "label": 'System.out.println("Lift off");'}],
                 "Java runs the statements in `main` from top to bottom, and each `println` prints one line, so the output follows the order of your code.",
                 output="Crew on board\nHatch closed\nLift off"),

    workspace("print-a-checklist", "Print a Checklist",
              """## Add a Line
To print another line, write another `println` statement under the first one, inside `main`:
```java
System.out.println("Hatch closed");
System.out.println("Seat belts on");
```
End each statement with a semicolon `;`, as the first one does. The semicolon tells Java where one statement ends and the next begins.""",
              """The program prints one line. Add two more `println` statements so it prints:

```text
Oxygen: OK
Power: OK
Radio: OK
```""",
              program('System.out.println("Oxygen: OK");'),
              program('System.out.println("Oxygen: OK");', 'System.out.println("Power: OK");', 'System.out.println("Radio: OK");'),
              [{"prints": "Oxygen: OK\nPower: OK\nRadio: OK",
                "hint": "Each line of output needs its own println statement, in the same order as the lines."}],
              ["Copy the first println line, then change the text in the copy.",
               "Put each new statement on its own line inside main, under the first one, and end it with a semicolon."],
              "Each `println` printed one line, and Java ran the statements from top to bottom."),

    choose_one("what-prints-quotes", "What does this statement print?",
               [c("text", "Radio: OK"),
                c("quoted", '"Radio: OK"', "The double quotes mark where the text starts and ends. Java doesn't print them."),
                c("whole", 'System.out.println("Radio: OK")',
                  "This is the instruction itself. It prints only the text inside the double quotes.")],
               "text",
               "`println` prints the text between the double quotes, without the quotes.",
               before='System.out.println("Radio: OK");'),
]}

# ---------------------------------------------------------------- Lesson 3: Read an Error

read_errors = {"id": "read-an-error", "name": "Read an Error", "pages": [
    text("java-checks-first", "When Java Finds a Mistake", """## Checked Before It Runs
Before Java runs a program, it checks the whole program. If it finds a mistake, it runs none of it, not even the lines above the mistake. Instead, Java shows an **error**: a message that says what is wrong and on which line. Here, the line with the mistake turns yellow, with a note on how to fix it, and Java's own message is under **What Java Said**.

## A Missing Semicolon
Each statement inside `main` ends with a semicolon `;`. The lines that open the class and `main` end with `{` instead. This statement has no semicolon:
```java
System.out.println("Engines ready")
```
Java's message is:
```text
error: ';' expected
```
`';' expected` means Java expected a semicolon at the end of the statement. Add the `;` and the program runs."""),

    text("two-more-errors", "Two More Errors", """## Text Without Quotes
Text must be inside double quotes. Without them, Java reads `Ready` as a name, like `System` or `println`, and looks for something with that name:
```java
System.out.println(Ready);
```
Nothing in this program is named `Ready`, so Java stops:
```text
error: cannot find symbol
```
In Java's messages, a **symbol** is a name. `cannot find symbol` means Java looked for something named `Ready` and couldn't find it.

## Capital Letters Matter
Java is **case-sensitive**: it treats `S` and `s` as different letters, so `System` and `system` are different names. `System` must start with an uppercase S:
```java
system.out.println("Ready");
```
```text
error: package system does not exist
```
Java knows `System`, but nothing called `system`. The word *package* is Java's guess at what `system` was meant to be, and you can ignore it."""),

    read_code("try-the-errors", "Try Each Mistake",
              "This program runs without errors. Each note below lets you make one of the three mistakes. Try each one and read the error Java gives.",
              program('System.out.println("Engines ready");', 'System.out.println("Ready");', 'System.out.println("Lift off");').rstrip("\n"),
              [
                  {"on": 'System.out.println("Engines ready");',
                   "say": "This statement ends with its semicolon. Try it without one.",
                   "try": {"put": 'System.out.println("Engines ready")', "see": "error: ';' expected"}},
                  {"on": 'System.out.println("Ready");',
                   "say": "The text `Ready` is inside double quotes. Try it without them.",
                   "try": {"put": "System.out.println(Ready);", "see": "error: cannot find symbol"}},
                  {"on": 'System.out.println("Lift off");',
                   "say": "`System` starts with an uppercase S. Try it with a lowercase s.",
                   "try": {"put": 'system.out.println("Lift off");', "see": "error: package system does not exist"}},
              ]),

    choose_one("error-stops-all", "The second statement has no semicolon. What happens when you run this code?",
               [c("error", "Java shows an error, and nothing is printed"),
                c("half", "It prints Hatch closed, then shows an error",
                  "Java checks the whole program before it runs any of it, so a missing semicolon stops it before the first line is printed."),
                c("both", "It prints both lines",
                  "Every statement needs its semicolon. Java won't run the program until the missing one is added.")],
               "error",
               "Java checks the whole program first. It finds the missing semicolon, shows `error: ';' expected` and runs nothing.",
               before='System.out.println("Hatch closed");\nSystem.out.println("Lift off")'),

    workspace("fix-the-program", "Fix the Program",
              """## Read the Error First
When you press **Run**, the line with the first mistake turns yellow, with a note on how to fix it. Fix that line, run the program again, and read the next error if there is one.

The three mistakes from this lesson give these messages from Java:

- `error: ';' expected`: a statement is missing its semicolon.
- `error: cannot find symbol`: Java found a name it doesn't know, here a word that should be text in double quotes.
- `error: package system does not exist`: `System` was written with a lowercase s.""",
              """This program has three mistakes. Fix them so it prints:

```text
Fuel tanks full
Engines ready
Launch
```""",
              program('System.out.println("Fuel tanks full")', 'system.out.println("Engines ready");', 'System.out.println(Launch);'),
              program('System.out.println("Fuel tanks full");', 'System.out.println("Engines ready");', 'System.out.println("Launch");'),
              [{"prints": "Fuel tanks full\nEngines ready\nLaunch",
                "hint": "Run the program and fix the line each error names. There are three mistakes in all."}],
              ["Press Run and read the first error. Fix that line, then run again.",
               "The first statement needs a semicolon, the second needs an uppercase S, and the word in the third needs double quotes."],
              "Each error named one mistake. With the semicolon, the uppercase S and the quotes in place, Java could run the program."),
]}

# ---------------------------------------------------------------- Lesson 4: Print Numbers

print_numbers = {"id": "print-numbers", "name": "Print Numbers and Calculations", "pages": [
    text("numbers-and-sums", "Numbers and Calculations", """## Numbers Need No Quotes
`println` prints numbers too. A number is written without quotes:
```java
System.out.println(42);
```
This prints `42`.

## Java Works Out the Answer
When a calculation has no quotes around it, Java works it out and prints the answer. `+` adds, `-` subtracts and `*` multiplies:
```java
System.out.println(30 + 12);
System.out.println(50 - 8);
System.out.println(6 * 7);
```
Each of these lines prints `42`. Dividing comes in a later chapter, because Java divides whole numbers in a way that can surprise you.

## Quotes Make It Text
Put the same calculation inside double quotes, and it becomes text, so Java prints it exactly as written:
```java
System.out.println("6 * 7");
```
This prints `6 * 7`."""),

    choose_one("quoted-sum", "What does this statement print?",
               [c("text", "The text 3 * 4"),
                c("twelve", "The number 12", "The double quotes make 3 * 4 text, so Java prints it as written and calculates nothing."),
                c("quoted", 'The text "3 * 4" with quotes', "The double quotes mark where the text starts and ends. Java doesn't print them.")],
               "text",
               "Inside double quotes, `3 * 4` is text, so Java prints those characters. The quote marks are Java syntax; they don't appear in the output.",
               before='System.out.println("3 * 4");'),

    choose_many("which-print-twenty", "Which of these statements print 20?",
                [c("times", "System.out.println(4 * 5);"),
                 c("minus", "System.out.println(25 - 5);"),
                 c("text", 'System.out.println("20");'),
                 c("quoted-sum", 'System.out.println("4 * 5");', "The quotes make 4 * 5 text, so this prints 4 * 5."),
                 c("plus", "System.out.println(2 + 10);", "2 + 10 is 12, so this prints 12.")],
                ["times", "minus", "text"],
                "Java works out `4 * 5` and `25 - 5`, and both give 20. `\"20\"` is text, not a number, but the text is 20, so it prints 20 too."),

    workspace("count-the-seats", "Count the Seats",
              """## Let Java Calculate
Put a calculation inside `println`, with no quotes, and Java prints the result:
```java
System.out.println(4 * 9);
```
This prints `36`.""",
              """A shuttle has 6 rows of seats, with 4 seats in each row. Make the program print how many seats there are. Let Java do the work: write the calculation `6 * 4` inside `println`.

It should print:

```text
24
```""",
              program(blank=True),
              program("System.out.println(6 * 4);"),
              [{"prints": "24", "hint": "Write the calculation without quotes, so Java works it out."}],
              ["Write one println statement inside main.",
               "Put 6 * 4 between the parentheses, with no quotes, and end the line with a semicolon."],
              "Without quotes, Java worked out `6 * 4` and printed the result, 24."),
]}

# ---------------------------------------------------------------- Lesson 5: print and comments

print_and_comments = {"id": "print-and-comments", "name": "Print on One Line, and Comments", "pages": [
    text("print-stays", "Print on One Line", """## print and println
`System.out.print()` prints its text and stays on the same line, so the next output continues right after it. `println` prints and then moves to a new line:
```java
System.out.print("Fuel: ");
System.out.println(80);
System.out.println("Done");
```
This prints:
```text
Fuel: 80
Done
```
`print` prints `Fuel: ` and stays on the line, so `80` comes straight after it. `println` then ends that line, so `Done` starts a new one.

The space inside `"Fuel: "` keeps the colon and the number apart. Java adds no spaces of its own."""),

    choose_one("go-go-go", "What does this code print?",
               [c("joined", "GoGoGo"),
                c("spaced", "Go Go Go", "print adds no space. A space is printed only where the text has one."),
                c("lines", "Go, Go and Go on three lines", "print stays on the same line. Only println moves to a new line, and it comes last here.")],
               "joined",
               "Each `print` stays on the line, and none of the texts has a space, so the three Go's are printed side by side.",
               before='System.out.print("Go");\nSystem.out.print("Go");\nSystem.out.println("Go");'),

    text("comments", "Comments", """## Notes for People
A **comment** is a note in the code for people to read. Java skips comments when it runs the program.

A comment that starts with `//` runs to the end of the line:
```java
// Print the fuel level
System.out.println(80);
```
A comment that starts with `/*` and ends with `*/` can run over several lines:
```java
/* This program prints
   a short launch report. */
```

## Switching a Line Off
Put `//` in front of a statement, and Java skips the whole line, even if the code in it has mistakes. Turning a line into a comment like this is called **commenting it out**. It stops a line from running without deleting it:
```java
System.out.println("Engines ready");
// System.out.println("Engines off");
```
This prints only `Engines ready`."""),

    workspace("switch-a-line-off", "Switch a Line Off",
              """## Comment It Out
Java skips any line that starts with `//`:
```java
System.out.println("Hatch closed");
// System.out.println("Hatch open");
```
This prints only `Hatch closed`.""",
              """One line of this report is wrong. Comment it out with `//` so the program prints:

```text
Pre-launch check
Fuel: OK
Engines: OK
```""",
              program('System.out.println("Pre-launch check");', 'System.out.println("Fuel: OK");', 'System.out.println("Fuel: EMPTY");', 'System.out.println("Engines: OK");'),
              program('System.out.println("Pre-launch check");', 'System.out.println("Fuel: OK");', '// System.out.println("Fuel: EMPTY");', 'System.out.println("Engines: OK");'),
              [{"prints": "Pre-launch check\nFuel: OK\nEngines: OK",
                "hint": "The report should not say Fuel: EMPTY. Put // at the start of that line."}],
              ["Compare the output with the report you want. One line is extra.",
               "Put // in front of the line that prints Fuel: EMPTY."],
              "Java skipped the line that starts with `//`, so the report printed only the three lines you wanted."),
]}

# ---------------------------------------------------------------- Lesson 6: chapter check

chapter_check = {"id": "launch-report", "name": "Chapter Check: Launch Report", "pages": [
    choose_one("name-the-error", "Which error does this statement give?",
               [c("symbol", "error: cannot find symbol"),
                c("semi", "error: ';' expected", "The statement ends with its semicolon. Look at the word between the parentheses."),
                c("prints", "No error. It prints Countdown", "Without double quotes, Countdown isn't text. Java reads it as a name it doesn't know.")],
               "symbol",
               "`Countdown` has no double quotes, so Java looks for something named Countdown, finds nothing and stops with `cannot find symbol`.",
               before="System.out.println(Countdown);"),

    choose_one("seats-line", "What does this code print?",
               [c("one-line", "Seats: 24"),
                c("text-sum", "Seats: 3 * 8", "3 * 8 has no quotes, so Java works it out before printing."),
                c("two-lines", "Seats: on one line and 24 on the next", "print stays on the line, so the number follows straight after the text.")],
               "one-line",
               "`print` leaves the line open after `Seats: `, and `println` prints the result of `3 * 8` on the same line.",
               before='System.out.print("Seats: ");\nSystem.out.println(3 * 8);'),

    choose_many("which-run", "Which of these lines cause no error?",
                [c("ok", 'System.out.println("Launch");'),
                 c("comment", '// System.out.println(Launch)'),
                 c("number", "System.out.println(7 * 6);"),
                 c("small-s", 'system.out.println("Launch");', "System needs an uppercase S."),
                 c("no-semi", 'System.out.println("Launch")', "This statement has no semicolon at the end.")],
                ["ok", "comment", "number"],
                "Java skips the comment, mistakes and all. `System.out.println(\"Launch\");` and `System.out.println(7 * 6);` are complete statements, so they run."),

    workspace("write-launch-report", "Write a Launch Report",
              """## What You Can Use

- `System.out.println()` prints and moves to a new line.
- `System.out.print()` prints and stays on the line.
- Text goes inside double quotes. Numbers and calculations don't.
- Every statement inside `main` ends with a semicolon.""",
              """The shuttle has 6 seats and a crew of 4. Write a program that prints this report. Work out the seats left with the calculation `6 - 4`.

```text
Launch report
Crew: 4
Seats left: 2
Status: ready
```""",
              program(blank=True),
              program('System.out.println("Launch report");', 'System.out.println("Crew: 4");', 'System.out.print("Seats left: ");', "System.out.println(6 - 4);", 'System.out.println("Status: ready");'),
              [{"prints": "Launch report\nCrew: 4\nSeats left: 2\nStatus: ready",
                "hint": "Check each line against the report: the words, the spaces after each colon, and the uppercase letters."}],
              ["Write one statement for each line of the report, in order.",
               "For the third line, use print for the text Seats left: and then println for 6 - 4."],
              "`print` kept the third line open, so the result of `6 - 4` was printed right after its label."),
]}


# ================================================================ Chapter 2: variables

make_a_variable = {"id": "make-a-variable", "name": "Make a Variable", "pages": [
    text("name-for-a-value", "A Name for a Value", """## Store a Value
A **variable** is a name that holds a value, so the program can use the value later. This statement makes a variable named `fuel` that holds the whole number `80`:
```java
int fuel = 80;
```
`int` says what kind of value the variable holds: a whole number. `fuel` is its name. The `=` stores the value on its right, `80`, in the variable on its left. In Java, `=` doesn't mean *equals* as it does in maths. It means *store this value*.

## Use the Name
From then on, `fuel` stands for 80. To print the value, put the name in `println` without quotes:
```java
int fuel = 80;
System.out.println(fuel);
```
This prints `80`."""),

    text("name-or-text", "A Name or a Word", """## Quotes Make the Difference
Without quotes, `fuel` is the variable's name, so Java prints its value. With quotes, `"fuel"` is text, so Java prints the word:
```java
int fuel = 80;
System.out.println(fuel);
System.out.println("fuel");
```
This prints:
```text
80
fuel
```

## A Name Java Doesn't Know
A variable has to be made before it is used. This line tries to print a variable that was never made:
```java
System.out.println(speed);
```
Java's message is the one from text without quotes:
```text
error: cannot find symbol
```
In both cases, Java looked for a variable with that name and found none."""),

    choose_one("crew-in-quotes", "What does this code print?",
               [c("word", "crew"),
                c("value", "4", "The quotes make crew text, so Java prints the word, not the variable's value."),
                c("error", "Java shows an error", "The variable crew exists, and the text in quotes is fine. The code runs.")],
               "word",
               "`\"crew\"` is in quotes, so it is text. Java prints the word and never looks at the variable.",
               before='int crew = 4;\nSystem.out.println("crew");'),

    workspace("store-the-crew", "Store the Crew",
              """## Make It, Then Print It
Make the variable first, then print it by its name, with no quotes:
```java
int fuel = 80;
System.out.println(fuel);
```""",
              """Make an `int` variable named `crew` that holds `6`. Then print it by its name.

The program should print:

```text
6
```""",
              program(blank=True),
              program("int crew = 6;", "System.out.println(crew);"),
              [{"prints": "6", "hint": "Did you make the variable before printing it? Did you leave out the quotes around crew?"}],
              ["The first line is int, then the name, then = and the value, then a semicolon.",
               "Write int crew = 6; and then System.out.println(crew);"],
              "`crew` held 6, and `println(crew)` printed the value, not the name."),
]}

change_a_variable = {"id": "change-a-variable", "name": "Change a Variable", "pages": [
    text("new-value", "Give It a New Value", """## Store a New Value
A variable can take a new value later. Storing a value in a variable is called **assigning** it. Write the name, `=` and the new value, without `int`, because the variable already exists:
```java
int fuel = 80;
fuel = 65;
System.out.println(fuel);
```
This prints `65`. The new value replaces the old one.

## Use the Current Value
Java works out the right side of `=` before it stores anything, so the right side can use the variable's current value:
```java
int fuel = 80;
fuel = fuel - 15;
System.out.println(fuel);
```
`fuel - 15` is `80 - 15`, which is 65, and 65 becomes the new value of `fuel`. This prints `65`."""),

    read_code("trace-fuel", "Follow the Value",
              "This program changes fuel twice and prints it after each change. The notes follow its value line by line.",
              program("int fuel = 100;", "fuel = fuel - 30;", "System.out.println(fuel);", "fuel = fuel + 10;", "System.out.println(fuel);").rstrip("\n"),
              [
                  {"on": "int fuel = 100;", "say": "The variable `fuel` is made, and it holds 100."},
                  {"on": "fuel = fuel - 30;", "say": "The right side is `100 - 30`, which is 70. Now `fuel` holds 70.",
                   "try": {"put": "int fuel = fuel - 30;", "see": "error: variable fuel is already defined in method main(String[]). Writing int again tries to make a second fuel."}},
                  {"on": "System.out.println(fuel);", "nth": 1, "say": "This prints `70`, the value `fuel` holds right now."},
                  {"on": "fuel = fuel + 10;", "say": "`70 + 10` is 80, so `fuel` now holds 80."},
                  {"on": "System.out.println(fuel);", "nth": 2, "say": "This prints `80`. It is the same statement as the first `println`, but `fuel` changed in between, so it prints a different value."},
              ]),

    choose_one("count-after", "What does this code print?",
               [c("seven", "7"),
                c("six", "6", "6 is the value after the second line. The third line adds 1 to it."),
                c("three", "3", "3 is where count starts. Each line after it changes the value.")],
               "seven",
               "`count` starts at 3, becomes `3 * 2`, which is 6, and then `6 + 1`, which is 7.",
               before="int count = 3;\ncount = count * 2;\ncount = count + 1;\nSystem.out.println(count);"),

    workspace("burn-fuel", "Burn Some Fuel",
              """## Change It by an Amount
To change a variable by an amount, use its own value on the right side of `=`:
```java
int water = 50;
water = water - 10;
```
Now `water` holds 40.""",
              """The program prints the fuel. After that, the engines use 25 units. Under the first `println`, take 25 from `fuel`, then print `fuel` again.

The program should print:

```text
90
65
```""",
              program("int fuel = 90;", "System.out.println(fuel);"),
              program("int fuel = 90;", "System.out.println(fuel);", "fuel = fuel - 25;", "System.out.println(fuel);"),
              [{"prints": "90\n65", "hint": "Change fuel with fuel = fuel - 25; and then print it a second time."}],
              ["Add two lines under the println: one that changes fuel and one that prints it.",
               "Write fuel = fuel - 25; and then System.out.println(fuel);"],
              "`fuel - 25` used the value 90, so `fuel` became 65, and the second `println` printed the new value."),
]}

join_text = {"id": "join-text-and-values", "name": "Join Text and Values", "pages": [
    text("join-with-plus", "Join With +", """## Text + Value
When one side of `+` is text, Java joins the two into one piece of text instead of adding. Joining text like this is called **concatenation**:
```java
int fuel = 80;
System.out.println("Fuel: " + fuel);
```
This prints `Fuel: 80`. The space inside `"Fuel: "` keeps the colon and the number apart.

## Left to Right
Java works through `+` from left to right. Once the left side is text, every `+` after it joins:
```java
System.out.println("Total: " + 2 + 3);
System.out.println("Total: " + (2 + 3));
```
This prints:
```text
Total: 23
Total: 5
```
In the first line, `"Total: " + 2` is the text `Total: 2`, and `+ 3` joins a 3 to it. In the second, the parentheses make Java add `2 + 3` first."""),

    choose_one("crew-plus-two", "What does this code print?",
               [c("joined", "Crew: 42"),
                c("added", "Crew: 6", "The text comes first, so every + after it joins. Parentheses around crew + 2 would make Java add."),
                c("name", "Crew: crew2", "crew has no quotes, so Java uses its value, 4.")],
               "joined",
               "`\"Crew: \" + crew` is the text `Crew: 4`, and `+ 2` joins a 2 to the end of it.",
               before='int crew = 4;\nSystem.out.println("Crew: " + crew + 2);'),

    workspace("status-lines", "Print Status Lines",
              """## Label and Value
Put the label in quotes, then `+` and the variable:
```java
int water = 40;
System.out.println("Water: " + water);
```
This prints `Water: 40`. To work out a calculation before joining, put it in parentheses: `"Left: " + (10 - 4)` gives `Left: 6`.""",
              """The shuttle has 6 seats. Use the two variables to print these three lines. For the last line, work out `6 - crew` in parentheses.

```text
Fuel: 70
Crew: 5
Seats left: 1
```""",
              program("int fuel = 70;", "int crew = 5;", ""),
              program("int fuel = 70;", "int crew = 5;", 'System.out.println("Fuel: " + fuel);', 'System.out.println("Crew: " + crew);', 'System.out.println("Seats left: " + (6 - crew));'),
              [{"prints": "Fuel: 70\nCrew: 5\nSeats left: 1", "hint": "Each line is a label in quotes, then +, then the value. The last value needs parentheses."}],
              ['The first line is System.out.println("Fuel: " + fuel);',
               'For the last line, write "Seats left: " + (6 - crew) inside println.'],
              "Each label was text, so `+` joined the value to it. The parentheses made Java work out `6 - crew` before joining."),
]}

kinds_of_values = {"id": "kinds-of-values", "name": "Kinds of Values", "pages": [
    text("two-kinds-of-number", "Whole Numbers and Decimals", """## The Type Comes First
Every variable has a **type**: the kind of value it holds. You have used `int` for whole numbers. For a number with a decimal point, use `double`:
```java
int crew = 4;
double fuel = 72.5;
System.out.println(crew);
System.out.println(fuel);
```
This prints:
```text
4
72.5
```

## Which One to Pick
Use `int` for things you count: people, seats, tickets. Use `double` for things you measure: fuel, distance, weight."""),

    choose_one("count-or-measure", "A shuttle has a number of seats. Which type fits that number?",
               [c("int", "int"),
                c("double", "double", "Seats are counted, and you can't have half a seat. A double is for things you measure.")],
               "int",
               "You count seats in whole numbers, so `int` fits. `double` is for things you measure, like fuel."),

    text("text-letters-true-false", "Text, Characters and True or False", """## Three More Types
Three more types hold text, a single character, and true or false:
```java
String ship = "Orion";   // text, in double quotes
char rating = 'A';       // one character, in single quotes
boolean ready = true;    // true or false
```
A `String` holds text of any length, and it starts with an uppercase S, like `System`. A `char` holds exactly one character: one letter, digit or symbol, such as `'A'`, `'7'` or `'?'`. A `boolean` holds only `true` or `false`, with no quotes.

They all print the same way:
```java
System.out.println(ship + " is ready: " + ready);
```
This prints:
```text
Orion is ready: true
```"""),

    text("wrong-kind", "When the Kind Is Wrong", """## Java Checks Every Value
Before the program runs, Java checks that each value fits its variable's type. An `int` holds only whole numbers, so this stops the program:
```java
int crew = 4.5;
```
```text
error: incompatible types: possible lossy conversion from double to int
```
`4.5` is a `double`. Putting it in an `int` would lose the `.5`, so Java refuses. Use `double` for a number with a decimal point.

## Single Quotes or Double Quotes
A `char` takes single quotes. Double quotes make text, which is a `String`:
```java
char rating = "A";
```
```text
error: incompatible types: String cannot be converted to char
```
Write `'A'` for a `char` and `"A"` for a `String`."""),

    choose_many("which-declarations-run", "Which of these lines run without an error?",
                [c("double", "double fuel = 72.5;"),
                 c("string", 'String name = "Vega";'),
                 c("boolean", "boolean ready = false;"),
                 c("int-decimal", "int seats = 2.5;", "An int holds only whole numbers. 2.5 needs a double."),
                 c("char-double", 'char rating = "B";', "A char takes single quotes: 'B'. Double quotes make a String.")],
                ["double", "string", "boolean"],
                "`72.5` fits a `double`, `\"Vega\"` a `String` and `false` a `boolean`. `2.5` doesn't fit an `int`, and `\"B\"` is a `String`, not a `char`."),

    workspace("ship-record", "Write a Ship Record",
              """## One Variable for Each Value
Pick each variable's type to match its value:
```java
String planet = "Mars";
double distance = 1.52;
boolean landed = false;
```
Then print each one with `+`, after its label.""",
              """Make five variables, one of each type, and print them so the program shows:

```text
Ship: Orion
Crew: 4
Fuel: 72.5
Rating: A
Ready: true
```""",
              program(blank=True),
              program('String ship = "Orion";', "int crew = 4;", "double fuel = 72.5;", "char rating = 'A';", "boolean ready = true;",
                      'System.out.println("Ship: " + ship);', 'System.out.println("Crew: " + crew);', 'System.out.println("Fuel: " + fuel);',
                      'System.out.println("Rating: " + rating);', 'System.out.println("Ready: " + ready);'),
              [{"prints": "Ship: Orion\nCrew: 4\nFuel: 72.5\nRating: A\nReady: true",
                "hint": "Check each line: the label, the space after the colon, and the value."}],
              ["Use String for Orion, int for 4, double for 72.5, char for A and boolean for true.",
               "The A goes in single quotes, 'A', and true has no quotes at all."],
              "Each value had a type that fits it, and `+` joined each one to its label."),
]}

names_and_final = {"id": "names-and-final", "name": "Names and Constants", "pages": [
    text("naming-rules", "Choosing a Name", """## Rules for Names
A variable's name can use letters, digits, `_` and `$`. It can't start with a digit, can't contain a space, and can't be a **keyword**: a word Java has already claimed, such as `int`, `class` or `public`. These names all follow the rules:
```java
int fuelLeft = 40;
int crew_size = 4;
int stage2 = 1;
```

## Case Matters
Java is case-sensitive, so `fuel` and `Fuel` are two different names. Make `fuel` and then print `Fuel`, and Java gives `cannot find symbol`.

## Names People Can Read
Java programmers start variable names with a lowercase letter. When a name is several words, each new word starts with an uppercase letter: `fuelLeft`, `crewOnBoard`. This is called **camelCase**. A name like `fuelLeft` tells the reader what the value is, and `x` or `n` doesn't."""),

    choose_many("valid-names", "Which of these can be variable names in Java?",
                [c("camel", "fuelLeft"),
                 c("underscore", "crew_size"),
                 c("digit-end", "stage2"),
                 c("digit-start", "2ndStage", "A name can't start with a digit."),
                 c("space", "fuel left", "A name can't have a space in it."),
                 c("keyword", "int", "int is a keyword, a word Java has already claimed, so it can't be a name.")],
                ["camel", "underscore", "digit-end"],
                "Names can use letters, digits and `_`, but they can't start with a digit, contain a space or be a keyword like `int`."),

    text("final-values", "Values That Never Change", """## Values That Never Change
Put `final` in front of a variable, and its value can never change. A value like this is called a **constant**, and its name is written in uppercase:
```java
final int SEATS = 6;
SEATS = 7;
```
```text
error: cannot assign a value to final variable SEATS
```
Java stops at the second line with this error, and the program doesn't run. A `final` value can't be changed.

## When to Use It
Use `final` for a value that should stay the same while the program runs, such as the number of seats in a shuttle. A constant's name is all uppercase, with `_` between words: `MAX_CREW`."""),

    workspace("fix-the-constant", "Fix the Constant",
              """## Constant or Variable
A `final` value can't change. A value the program changes needs to be an ordinary variable, without `final`:
```java
final int MAX_CREW = 8;
int crew = 3;
crew = crew + 1;
```""",
              """The crew grows by one, but the program stops with an error. Make it run so it prints the line below. Keep `SEATS` as a constant.

```text
Seats left: 1
```""",
              program("final int SEATS = 6;", "final int crew = 4;", "crew = crew + 1;", 'System.out.println("Seats left: " + (SEATS - crew));'),
              program("final int SEATS = 6;", "int crew = 4;", "crew = crew + 1;", 'System.out.println("Seats left: " + (SEATS - crew));'),
              [{"prints": "Seats left: 1", "hint": "crew changes, so it can't be final. SEATS stays final."}],
              ["Run it and read the error. It names the variable that can't change.",
               "Take final out of the line that makes crew."],
              "`crew` changes, so it had to be an ordinary variable. `SEATS` never changes, so it stays a constant."),
]}

chapter2_check = {"id": "mission-status", "name": "Chapter Check: Mission Status", "pages": [
    choose_one("track-value", "What does this code print?",
               [c("right", "Water: 35"),
                c("start", "Water: 50", "The second line changes water before it is printed."),
                c("joined", "Water: 50 - 15", "There are no quotes around water - 15, so Java works it out.")],
               "right",
               "`water - 15` is `50 - 15`, which is 35, and that becomes the value that gets printed.",
               before='int water = 50;\nwater = water - 15;\nSystem.out.println("Water: " + water);'),

    choose_one("pick-type", "Which line makes a variable for the fuel level 64.5?",
               [c("double", "double fuel = 64.5;"),
                c("int", "int fuel = 64.5;", "An int holds only whole numbers, so Java stops with a possible lossy conversion error."),
                c("string", 'String fuel = 64.5;', "A String holds text in double quotes. 64.5 is a number.")],
               "double",
               "64.5 has a decimal point, so it needs a `double`."),

    choose_one("sum-or-join", "What does this code print?",
               [c("joined", "Seats: 24"),
                c("added", "Seats: 6", "The text comes first, so + joins the 2 and then the 4."),
                c("error", "Java shows an error", "Joining numbers to text is allowed. The code runs.")],
               "joined",
               "`\"Seats: \" + 2` is the text `Seats: 2`, and `+ 4` joins a 4 to it. Parentheses around `2 + 4` would print `Seats: 6`.",
               before='System.out.println("Seats: " + 2 + 4);'),

    workspace("mission-status", "Write a Mission Status",
              """## What You Can Use

- A variable is made with its type, its name, `=` and a value.
- `name = name - 5;` changes a variable using its own value.
- `"Label: " + value` joins a value to text. Put a calculation in parentheses to have Java work it out first.
- `final` keeps a value from changing.""",
              """Write a program that creates these, and then prints the report below:

- a constant `MAX_FUEL` that holds `100`
- a `String` named `ship` that holds `Vega`
- an `int` named `fuel` that starts at `100` and then drops by `40`

For the last line, work out `MAX_FUEL - fuel` in parentheses.

```text
Ship: Vega
Fuel: 60
Used: 40
```""",
              program(blank=True),
              program("final int MAX_FUEL = 100;", 'String ship = "Vega";', "int fuel = 100;", "fuel = fuel - 40;",
                      'System.out.println("Ship: " + ship);', 'System.out.println("Fuel: " + fuel);', 'System.out.println("Used: " + (MAX_FUEL - fuel));'),
              [{"prints": "Ship: Vega\nFuel: 60\nUsed: 40",
                "hint": "Check the order of the lines and the parentheses around MAX_FUEL - fuel."}],
              ["Make the three variables first, then change fuel, then print.",
               'The last line is System.out.println("Used: " + (MAX_FUEL - fuel));'],
              "`fuel` changed from 100 to 60, and the parentheses made Java work out `MAX_FUEL - fuel` before joining it to the label."),
]}

# ---------------------------------------------------------------- Chapter 3: Calculate with Operators

divide_numbers = {"id": "divide-numbers", "name": "Divide Whole Numbers", "pages": [
    text("whole-number-division", "Dividing", """## Whole Numbers Stay Whole
`/` divides. When both numbers are whole numbers, Java gives a whole-number answer and drops anything after the decimal point:
```java
System.out.println(8 / 2);
System.out.println(7 / 2);
```
This prints:
```text
4
3
```
`7 / 2` is 3.5 in maths, but both numbers are whole numbers, so Java keeps only the whole part, 3. It doesn't round: `9 / 4` gives 2.

## Getting the Decimal
When at least one of the numbers is a `double`, like `7.0`, the answer keeps its decimal part:
```java
System.out.println(7.0 / 2);
```
This prints `3.5`."""),

    choose_one("predict-division", "What does this statement print?",
               [c("two", "2"),
                c("decimal", "2.75", "Both values are integers. There are two full groups of 4 in 11, so Java prints `2`."),
                c("three", "3", "Java doesn't round. It drops everything after the decimal point.")],
               "two",
               "`11 / 4` is 2.75 in maths. Both numbers are `int`s, so Java keeps only the whole part, 2.",
               before="System.out.println(11 / 4);"),

    text("remainder", "The Remainder", """## What Is Left Over
`%` gives the **remainder**: what is left over when one whole number is divided by another. 14 crew sit in rows of 4:
```java
System.out.println(14 / 4);
System.out.println(14 % 4);
```
This prints:
```text
3
2
```
That is 3 full rows, with 2 people left over. Together, `/` and `%` split a number into equal groups and what doesn't fit."""),

    workspace("pack-the-cargo", "Pack the Cargo",
              """## Groups and What Is Left
`/` counts the full groups, and `%` counts what is left:
```java
int boxes = 10;
System.out.println(boxes / 3);
System.out.println(boxes % 3);
```
This prints `3`, then `1`.""",
              """23 boxes go into carts that hold 5 boxes each. Use the two variables to print how many carts are full, then how many boxes are left over:

```text
Full carts: 4
Boxes left: 3
```""",
              program("int boxes = 23;", "int perCart = 5;", ""),
              program("int boxes = 23;", "int perCart = 5;",
                      'System.out.println("Full carts: " + (boxes / perCart));',
                      'System.out.println("Boxes left: " + (boxes % perCart));'),
              [{"prints": "Full carts: 4\nBoxes left: 3",
                "hint": "Is each calculation in parentheses, so Java works it out before joining it to its label?"}],
              ["Full carts comes from /, and boxes left from %.",
               'The first line is System.out.println("Full carts: " + (boxes / perCart));'],
              "`23 / 5` gave the 4 full carts, and `23 % 5` gave the 3 boxes that didn't fill a cart."),
]}

order_of_operations = {"id": "order-of-operations", "name": "Which Part Comes First", "pages": [
    text("multiply-first", "The Order of a Calculation", """## Multiply Before Adding
Java works out a calculation in the same order as maths: `*`, `/` and `%` come before `+` and `-`:
```java
System.out.println(2 + 3 * 4);
```
This prints `14`, because `3 * 4` is worked out first.

## Parentheses Go First
Put part of a calculation in parentheses to have Java work it out first:
```java
System.out.println((2 + 3) * 4);
```
This prints `20`.

## Then Left to Right
Operators at the same level go from left to right: `20 - 5 - 3` is `15 - 3`, which is 12."""),

    choose_one("predict-order", "What does this statement print?",
               [c("four", "4"),
                c("twenty-four", "24", "That works out 10 - 2 first. Java multiplies before it subtracts."),
                c("eight", "8", "That leaves out the 3. Java works out 2 * 3 first, which is 6.")],
               "four",
               "Java works out `2 * 3` first, which is 6, and then `10 - 6`, which is 4.",
               before="System.out.println(10 - 2 * 3);"),

    choose_many("which-make-sixteen", "Which of these calculations give 16?",
                [c("brackets", "(4 + 4) * 2"),
                 c("plus-times", "4 + 6 * 2"),
                 c("minus-divide", "20 - 8 / 2"),
                 c("no-brackets", "4 + 4 * 2", "Java multiplies first: 4 * 2 is 8, and 4 + 8 is 12."),
                 c("divide-brackets", "(20 - 4) / 2", "The parentheses go first: 20 - 4 is 16, and 16 / 2 is 8.")],
                ["brackets", "plus-times", "minus-divide"],
                "`(4 + 4) * 2` is 8 * 2. `4 + 6 * 2` is 4 + 12. `20 - 8 / 2` is 20 - 4. Each gives 16."),

    workspace("supply-run", "Count the Water Packs",
              """## Let the Order Work for You
A calculation can rely on the order, or use parentheses to change it:
```java
int crew = 3;
System.out.println(crew * 2 + 1);
System.out.println((crew * 2 + 1) * 2);
```
This prints `7`, then `14`.""",
              """Each crew member takes 3 water packs, and 2 spare packs go on board as well. Use `crew` to print the packs for one trip, then for 2 trips:

```text
Water packs: 14
For 2 trips: 28
```""",
              program("int crew = 4;", ""),
              program("int crew = 4;",
                      'System.out.println("Water packs: " + (crew * 3 + 2));',
                      'System.out.println("For 2 trips: " + ((crew * 3 + 2) * 2));'),
              [{"prints": "Water packs: 14\nFor 2 trips: 28",
                "hint": "For 2 trips, does the whole of crew * 3 + 2 get multiplied by 2?"}],
              ["One trip is crew * 3 + 2. Java multiplies before it adds, so that needs no parentheses of its own.",
               "For 2 trips, put crew * 3 + 2 in parentheses and multiply by 2: (crew * 3 + 2) * 2."],
              "Java multiplied before adding, so `crew * 3 + 2` was 14. The parentheses made the whole 14 double for 2 trips."),
]}

shorter_changes = {"id": "shorter-changes", "name": "Change a Variable the Short Way", "pages": [
    text("compound", "Shorter Ways to Change a Value", """## Add to a Variable
You've written `fuel = fuel + 10;` to add to a variable. `+=` does the same in less space:
```java
int fuel = 50;
fuel += 10;
System.out.println(fuel);
```
This prints `60`. `-=`, `*=` and `/=` work the same way: `fuel -= 5;` means `fuel = fuel - 5;`.

## Add or Take Away One
`++` adds 1 to a variable, and `--` takes 1 away. Write each one as a statement of its own:
```java
int crew = 3;
crew++;
crew++;
crew--;
System.out.println(crew);
```
This prints `4`."""),

    read_code("trace-changes", "Follow the Values",
              "This program changes two variables the short way. The notes follow each value.",
              program("int fuel = 100;", "fuel -= 30;", "fuel *= 2;", "int stage = 1;", "stage++;",
                      'System.out.println("Fuel: " + fuel);', 'System.out.println("Stage: " + stage);'),
              [{"on": "fuel -= 30;", "say": "The same as `fuel = fuel - 30;`. `fuel` goes from 100 to 70."},
               {"on": "fuel *= 2;", "say": "The same as `fuel = fuel * 2;`. `fuel` goes from 70 to 140."},
               {"on": "stage++;", "say": "`stage` goes up by one, from 1 to 2."},
               {"on": 'System.out.println("Fuel: " + fuel);', "say": "This prints `Fuel: 140`."},
               {"on": 'System.out.println("Stage: " + stage);', "say": "This prints `Stage: 2`."}]),

    choose_one("predict-short", "What does this code print?",
               [c("seven", "7"),
                c("eight", "8", "8 is the value after += 3. The line after it takes 1 away."),
                c("four", "4", "+= 3 adds 3 to count. It doesn't make count 3.")],
               "seven",
               "`count` starts at 5, becomes 8 with `+= 3`, and then 7 with `--`.",
               before="int count = 5;\ncount += 3;\ncount--;\nSystem.out.println(count);"),

    workspace("boarding", "Count the Boarding",
              """## Changing by One, or by More
```java
int seats = 6;
seats--;
seats -= 2;
```
Now `seats` holds 3.""",
              """Three crew members board, one at a time: use `++` on `onBoard` once for each of them. Then the engines warm up and use 25 fuel: take it away with `-=`. Then print:

```text
On board: 3
Fuel: 75
```""",
              program("int onBoard = 0;", "int fuel = 100;", ""),
              program("int onBoard = 0;", "int fuel = 100;", "onBoard++;", "onBoard++;", "onBoard++;", "fuel -= 25;",
                      'System.out.println("On board: " + onBoard);', 'System.out.println("Fuel: " + fuel);'),
              [{"prints": "On board: 3\nFuel: 75",
                "hint": "Did all three crew members board, and did the fuel go down by 25?"}],
              ["Write onBoard++; three times, each on its own line.",
               "Then write fuel -= 25; and print both variables after their labels."],
              "Each `onBoard++` added one, so three of them made 3. `fuel -= 25` took 25 from 100."),
]}

mix_types = {"id": "mix-int-double", "name": "Mix Whole and Decimal Numbers", "pages": [
    text("double-wins", "Whole and Decimal Together", """## The Answer Is a double
When a calculation mixes an `int` and a `double`, the answer is a `double`:
```java
int crew = 4;
double ration = 2.5;
System.out.println(crew * ration);
```
This prints `10.0`. The `.0` shows that the answer is a `double`, even though it is a whole number.

## Two Whole Numbers Still Divide as Whole Numbers
```java
int total = 7;
int crew = 2;
System.out.println(total / crew);
```
This prints `3`. Both variables are `int`s, so Java drops the `.5`, as it does with `7 / 2`."""),

    text("casting", "Change the Type", """## Use an int as a double
Put `(double)` in front of a value to use it as a `double`. Changing a value's type like this is called **casting**:
```java
int total = 7;
int crew = 2;
System.out.println((double) total / crew);
```
This prints `3.5`. Java turns `total` into `7.0` first, so the division keeps its decimal part.

## Use a double as an int
`(int)` does the opposite. It drops everything after the decimal point, without rounding:
```java
double fuel = 72.9;
System.out.println((int) fuel);
```
This prints `72`."""),

    choose_many("which-print-two-point-five", "Each of these goes inside `println`. Which of them print 2.5?",
                [c("decimal", "5 / 2.0"),
                 c("cast", "(double) 5 / 2"),
                 c("whole", "5 / 2", "Both numbers are whole numbers, so this prints 2."),
                 c("cast-late", "(double) (5 / 2)", "The parentheses go first: 5 / 2 is 2, and casting 2 gives 2.0.")],
                ["decimal", "cast"],
                "In `5 / 2.0` and `(double) 5 / 2`, one number is a `double` before the division, so the answer keeps its `.5`."),

    workspace("share-rations", "Share the Rations",
              """## Decimal or Whole
```java
int water = 10;
int crew = 4;
System.out.println((double) water / crew);
System.out.println(water / crew);
```
This prints `2.5`, then `2`.""",
              """Share 9 rations between 4 crew. Print each one's share as a decimal, then the whole rations each one gets:

```text
Share: 2.25
Whole rations each: 2
```""",
              program("int rations = 9;", "int crew = 4;", ""),
              program("int rations = 9;", "int crew = 4;",
                      'System.out.println("Share: " + ((double) rations / crew));',
                      'System.out.println("Whole rations each: " + (rations / crew));'),
              [{"prints": "Share: 2.25\nWhole rations each: 2",
                "hint": "Which line needs (double) so the division keeps its decimal part?"}],
              ["The share needs (double) in front of rations. The whole rations don't.",
               'The first line is System.out.println("Share: " + ((double) rations / crew));'],
              "Casting `rations` to a `double` kept the `.25`. Without it, the two `int`s divided to the whole number 2."),
]}

math_methods = {"id": "math-methods", "name": "Java's Math Helpers", "pages": [
    text("max-min", "Larger and Smaller", """## Ready-Made Calculations
Java comes with ready-made calculations, under the name `Math`. You give one some numbers in parentheses, and it gives back an answer:
```java
System.out.println(Math.max(4, 9));
System.out.println(Math.min(4, 9));
```
This prints:
```text
9
4
```
`Math.max` gives the larger of two numbers, and `Math.min` gives the smaller one."""),

    choose_one("predict-max", "What does this statement print?",
               [c("twelve", "12"),
                c("seven", "7", "7 is the smaller number. Math.max gives the larger one."),
                c("nineteen", "19", "Math.max doesn't add. It gives the larger of the two numbers.")],
               "twelve",
               "`Math.max` gives the larger of its two numbers, and 12 is larger than 7.",
               before="System.out.println(Math.max(12, 7));"),

    text("roots-rounding", "Roots, Rounding and Distance", """## Three More
```java
System.out.println(Math.sqrt(64));
System.out.println(Math.round(2.6));
System.out.println(Math.abs(-5));
```
This prints:
```text
8.0
3
5
```
`Math.sqrt` gives the square root, always as a `double`. `Math.round` rounds to the nearest whole number, and a number ending in .5 or more rounds up. `Math.abs` gives the number without its minus sign: how far it is from 0."""),

    workspace("check-readings", "Check the Readings",
              """## Keep an Answer to Use Again
An answer from `Math` can go into a variable, like any other value:
```java
double highest = Math.max(3.2, 4.8);
System.out.println(Math.round(highest));
```
This prints `5`.""",
              """Two sensors give the readings in `left` and `right`. Print the higher reading, then the lower reading rounded to a whole number:

```text
Highest: 9.2
Lowest, rounded: 8
```""",
              program("double left = 7.6;", "double right = 9.2;", ""),
              program("double left = 7.6;", "double right = 9.2;",
                      'System.out.println("Highest: " + Math.max(left, right));',
                      "double lowest = Math.min(left, right);",
                      'System.out.println("Lowest, rounded: " + Math.round(lowest));'),
              [{"prints": "Highest: 9.2\nLowest, rounded: 8",
                "hint": "Did you round the lower reading, and leave the higher one as it is?"}],
              ["Math.max(left, right) gives the higher reading.",
               "Keep Math.min(left, right) in a double named lowest, then print Math.round(lowest)."],
              "`Math.max` picked 9.2. `Math.min` picked 7.6, and `Math.round` rounded it up to 8."),
]}

fuel_planner = {"id": "fuel-planner", "name": "Chapter Check: Fuel Planner", "pages": [
    choose_one("check-divide", "What does this statement print?",
               [c("three", "3"),
                c("decimal", "3.4", "Both values are integers. Java computes a whole-number quotient before any conversion."),
                c("two", "2", "2 is the remainder. / gives the number of whole 5s in 17.")],
               "three",
               "17 holds three whole 5s, and both numbers are `int`s, so Java prints 3.",
               before="System.out.println(17 / 5);"),

    choose_one("check-remainder", "What does this statement print?",
               [c("two", "2"),
                c("three", "3", "3 is how many whole 5s fit in 17. % gives what is left over."),
                c("decimal", "3.4", "% gives the remainder, a whole number, not the answer of a division.")],
               "two",
               "Three 5s make 15, and 17 - 15 leaves 2.",
               before="System.out.println(17 % 5);"),

    choose_one("check-short", "What does this code print?",
               [c("twenty-six", "26"),
                c("twenty-five", "25", "25 is the value after -= 15. The ++ after it adds one more."),
                c("fifty-six", "56", "-= takes 15 away. It doesn't add it.")],
               "twenty-six",
               "`fuel` goes from 40 to 25 with `-= 15`, then to 26 with `++`.",
               before="int fuel = 40;\nfuel -= 15;\nfuel++;\nSystem.out.println(fuel);"),

    choose_one("check-cast", "Which of these statements prints 3.5?",
               [c("cast", "System.out.println((double) 7 / 2);"),
                c("cast-late", "System.out.println((double) (7 / 2));", "7 / 2 in parentheses goes first and gives 3, so this prints 3.0."),
                c("whole", "System.out.println(7 / 2);", "Both numbers are whole numbers, so this prints 3.")],
               "cast",
               "`(double) 7` makes 7.0 before the division, so the answer keeps its decimal part."),

    workspace("plan-the-fuel", "Plan the Fuel",
              """## What You Can Use

- `/` gives whole groups, and `%` gives what is left over.
- `*`, `/` and `%` come before `+` and `-`. Parentheses come first of all.
- `+=`, `-=`, `++` and `--` change a variable the short way.
- `(double)` keeps the decimal part of a division.""",
              """The tank holds 250 fuel, and each trip uses 60. Print how many whole trips the fuel covers and how much is left over. Then keep what is left over in a variable, add a refill of 100 to it with `+=`, and print it:

```text
Trips: 4
Left over: 10
After refill: 110
```""",
              program("int fuel = 250;", "int perTrip = 60;", ""),
              program("int fuel = 250;", "int perTrip = 60;",
                      'System.out.println("Trips: " + (fuel / perTrip));',
                      "int left = fuel % perTrip;",
                      'System.out.println("Left over: " + left);',
                      "left += 100;",
                      'System.out.println("After refill: " + left);'),
              [{"prints": "Trips: 4\nLeft over: 10\nAfter refill: 110",
                "hint": "Check each line: whole trips with /, what is left with %, and the refill added to what was left."}],
              ["Trips is fuel / perTrip, and what is left over is fuel % perTrip.",
               "Write int left = fuel % perTrip; then left += 100; before printing the last line."],
              "`/` counted 4 whole trips, `%` found the 10 left over, and `+=` added the refill to it."),
]}

CHAPTER3 = [divide_numbers, order_of_operations, shorter_changes, mix_types, math_methods, fuel_planner]


# ---------------------------------------------------------------- Chapter 4: Work with Text

text_methods = {"id": "text-methods", "name": "Measure and Change Text", "pages": [
    text("length-and-case", "Ask Text About Itself", """## Methods
A `String` comes with actions of its own, called **methods**. To use one, write the variable, a dot, the method's name and parentheses:
```java
String ship = "Orion";
System.out.println(ship.length());
System.out.println(ship.toUpperCase());
System.out.println(ship.toLowerCase());
```
This prints:
```text
5
ORION
orion
```
`length()` counts the characters. `toUpperCase()` and `toLowerCase()` give back a copy in uppercase or lowercase. The variable itself doesn't change: `ship` still holds `Orion`."""),

    choose_one("predict-length", "What does this code print?",
               [c("eight", "8"),
                c("seven", "7", "The space counts as a character too."),
                c("two", "2", "length() counts characters, not words.")],
               "eight",
               "`length()` counts every character, and the space between the words is one of them: 4 + 1 + 3 is 8.",
               before='String call = "Ares Two";\nSystem.out.println(call.length());'),

    workspace("call-sign", "Print the Call Sign",
              """## Use a Method's Answer
A method's answer can be joined to text like any other value:
```java
String planet = "Mars";
System.out.println("Target: " + planet.toUpperCase());
```
This prints `Target: MARS`.""",
              """Use `name` to print the call sign in uppercase, and then how many characters the name has:

```text
Call sign: VEGA
Letters: 4
```""",
              program('String name = "Vega";', ""),
              program('String name = "Vega";',
                      'System.out.println("Call sign: " + name.toUpperCase());',
                      'System.out.println("Letters: " + name.length());'),
              [{"prints": "Call sign: VEGA\nLetters: 4",
                "hint": "Is each method written after name, with a dot and its parentheses?"}],
              ["toUpperCase() gives the uppercase copy, and length() counts the characters.",
               'The first line is System.out.println("Call sign: " + name.toUpperCase());'],
              "`toUpperCase()` gave back `VEGA`, and `length()` counted its 4 characters."),
]}

find_in_text = {"id": "find-in-text", "name": "Find Characters in Text", "pages": [
    text("positions", "Positions Start at 0", """## Every Character Has a Position
Java numbers the characters of a `String` from **0**, not from 1:
```text
O  r  i  o  n
0  1  2  3  4
```
`charAt()` gives the character at a position, as a `char`. `indexOf()` gives the position where some text first appears:
```java
String ship = "Orion";
System.out.println(ship.charAt(0));
System.out.println(ship.charAt(4));
System.out.println(ship.indexOf("on"));
```
This prints:
```text
O
n
3
```
The last position is always one less than the length: `Orion` has 5 characters, so its last one is at 4."""),

    choose_one("predict-char", "What does this code print?",
               [c("e", "e"),
                c("g", "g", "That is position 0, the first character. Position 1 is the second."),
                c("a", "a", "Count from 0: g is 0, e is 1, m is 2.")],
               "e",
               "Positions start at 0, so `g` is at 0 and `e` is at 1.",
               before='String crew = "gemma";\nSystem.out.println(crew.charAt(1));'),

    text("past-the-end", "A Position That Isn't There", """## Java Stops the Program
Asking for a position past the end is a mistake Java finds only when the program runs:
```java
String ship = "Orion";
System.out.println(ship.charAt(5));
```
`Orion` has positions 0 to 4, so Java stops at that line:
```text
StringIndexOutOfBoundsException
```
This is an **exception**: an error that happens while the program runs, not before. The lines above it have already run.

## Not Found
`indexOf()` gives `-1` when the text isn't there at all: `"Orion".indexOf("x")` is `-1`."""),

    choose_one("predict-not-found", "What does this statement print?",
               [c("minus", "-1"),
                c("zero", "0", "0 is the position of the first character, O. indexOf gives -1 when the text isn't there."),
                c("error", "Java shows an error", "indexOf doesn't stop the program. It gives -1 when the text isn't there.")],
               "minus",
               "There is no `z` in `Orion`, so `indexOf()` gives `-1`.",
               before='System.out.println("Orion".indexOf("z"));'),

    workspace("badge-initials", "Make a Badge",
              """## First and Last
```java
String word = "Lift";
System.out.println(word.charAt(0));
System.out.println(word.charAt(word.length() - 1));
```
This prints `L`, then `t`. `word.length() - 1` is the last position.""",
              """Print the first letter of `first`, the first letter of `last`, and the position where `"ke"` appears in `last`:

```text
First initial: S
Last initial: O
ke at: 1
```""",
              program('String first = "Sam";', 'String last = "Okeke";', ""),
              program('String first = "Sam";', 'String last = "Okeke";',
                      'System.out.println("First initial: " + first.charAt(0));',
                      'System.out.println("Last initial: " + last.charAt(0));',
                      'System.out.println("ke at: " + last.indexOf("ke"));'),
              [{"prints": "First initial: S\nLast initial: O\nke at: 1",
                "hint": "Is the first letter at position 0? Is \"ke\" in double quotes inside indexOf?"}],
              ["The first letter of a String is charAt(0).",
               'For the last line, use last.indexOf("ke").'],
              "`charAt(0)` gave each first letter. In `Okeke`, `ke` first appears at position 1, right after the `O` at 0."),
]}

special_characters = {"id": "special-characters", "name": "Quotes and New Lines in Text", "pages": [
    text("escapes", "Characters That Need a Backslash", """## A Quote Inside Text
A double quote ends the text, so a quote inside the text needs a backslash `\\` in front of it:
```java
System.out.println("The pilot said \\"Go\\".");
```
This prints `The pilot said "Go".` The backslash isn't printed. A backslash and the character after it are called an **escape sequence**.

## A New Line Inside Text
`\\n` starts a new line, and `\\\\` prints one backslash:
```java
System.out.println("Fuel\\nCrew");
```
This prints `Fuel` and `Crew` on two lines."""),

    choose_one("predict-escape", "What does this statement print?",
               [c("quoted", 'Say "yes"'),
                c("slashes", 'Say \\"yes\\"', "The backslashes aren't printed. Each one only lets the quote after it in."),
                c("error", "Java shows an error", "With the backslashes, the inner quotes don't end the text, so this runs.")],
               "quoted",
               '`\\"` puts a double quote in the text, and the backslash itself isn\'t printed.',
               before='System.out.println("Say \\"yes\\"");'),

    choose_many("which-print-a-quote", "Which of these statements print a double quote?",
                [c("alone", 'System.out.println("\\"");'),
                 c("inside", 'System.out.println("Say \\"hi\\"");'),
                 c("backslash", 'System.out.println("\\\\");', "\\\\ prints one backslash, not a quote."),
                 c("single", 'System.out.println("\'");', "This prints a single quote. Only \\\" puts a double quote in the text.")],
                ["alone", "inside"],
                "`\\\"` puts a double quote in the text, alone or inside other words. `\\\\` prints a backslash, and `'` a single quote."),

    workspace("radio-log", "Write the Radio Log",
              """## One Statement, Two Lines
```java
System.out.println("Hatch: \\"closed\\"\\nSeats: 4");
```
This prints `Hatch: "closed"` on one line and `Seats: 4` on the next.""",
              """Print this log with **one** `println`, using `\\"` for the quotes and `\\n` between the lines:

```text
Control: "Go for launch"
Crew: "Copy"
```""",
              program(""),
              program('System.out.println("Control: \\"Go for launch\\"\\nCrew: \\"Copy\\"");'),
              [{"prints": 'Control: "Go for launch"\nCrew: "Copy"',
                "hint": "Does each quote you want printed have a backslash in front of it, and is there a \\n between the two lines?"}],
              ['Each printed quote is written \\" inside the text.',
               'Start with System.out.println("Control: \\"Go for launch\\"\\n and finish the second line the same way.'],
              "`\\\"` let each quote into the text, and `\\n` started the second line inside the same `println`."),
]}

compare_text = {"id": "compare-text", "name": "Compare Text", "pages": [
    text("equals", "Is It the Same Text?", """## equals
To check whether two pieces of text are the same, use `equals()`. It gives back `true` or `false`, a `boolean`:
```java
String code = "ORION";
System.out.println(code.equals("ORION"));
System.out.println(code.equals("orion"));
```
This prints:
```text
true
false
```
`equals()` is case-sensitive, so `ORION` and `orion` are different.

## Ignoring Case
`equalsIgnoreCase()` treats uppercase and lowercase as the same:
```java
System.out.println(code.equalsIgnoreCase("orion"));
```
This prints `true`."""),

    choose_many("which-true", "Each of these goes inside `println`. Which of them print true?",
                [c("same", '"Mars".equals("Mars")'),
                 c("ignore", '"Mars".equalsIgnoreCase("MARS")'),
                 c("case", '"Mars".equals("mars")', "equals() is case-sensitive, so M and m don't match."),
                 c("space", '"Mars".equals("Mars ")', "The second text ends with a space, so the two aren't the same.")],
                ["same", "ignore"],
                "`equals()` matches the same characters, and `equalsIgnoreCase()` the same letters with the case ignored. A different case or an extra space doesn't match."),

    workspace("check-the-code", "Check the Launch Code",
              """## Keep the Answer
The `true` or `false` from `equals()` can go into a `boolean` variable:
```java
String answer = "yes";
boolean agreed = answer.equalsIgnoreCase("YES");
System.out.println(agreed);
```
This prints `true`.""",
              """The crew typed `entered`. Print whether it matches `code` exactly, and then whether it matches when case is ignored:

```text
Exact match: false
Match, ignoring case: true
```""",
              program('String code = "Delta7";', 'String entered = "delta7";', ""),
              program('String code = "Delta7";', 'String entered = "delta7";',
                      'System.out.println("Exact match: " + entered.equals(code));',
                      'System.out.println("Match, ignoring case: " + entered.equalsIgnoreCase(code));'),
              [{"prints": "Exact match: false\nMatch, ignoring case: true",
                "hint": "Which line needs equals, and which needs equalsIgnoreCase?"}],
              ["entered.equals(code) checks the exact text.",
               "entered.equalsIgnoreCase(code) checks it with the case ignored."],
              "`D` and `d` differ, so `equals()` gave `false`. With the case ignored, the rest matched, so it gave `true`."),
]}

build_text = {"id": "build-text", "name": "Build Lines of Text", "pages": [
    text("repeat-and-join", "Repeat and Join", """## Repeat
`repeat()` gives back the text repeated a number of times. It is handy for lines in a report:
```java
System.out.println("=".repeat(12));
```
This prints `============`.

## Methods One After Another
A method's answer is a `String` too, so you can call another method on it, left to right:
```java
String ship = "orion";
System.out.println(ship.toUpperCase().length());
```
`ship.toUpperCase()` gives `ORION`, and `.length()` counts its 5 characters, so this prints `5`."""),

    read_code("trace-title", "Follow a Title",
              "This program keeps each method's answer in a variable, then uses it. The notes follow the values.",
              program('String title = "crew list";', "String upper = title.toUpperCase();", "int size = upper.length();",
                      "System.out.println(upper);", 'System.out.println("-".repeat(size));'),
              [{"on": "String upper = title.toUpperCase();", "say": "`upper` holds `CREW LIST`. `title` still holds `crew list`."},
               {"on": "int size = upper.length();", "say": "`CREW LIST` has 9 characters, space included, so `size` holds 9."},
               {"on": "System.out.println(upper);", "say": "This prints `CREW LIST`."},
               {"on": 'System.out.println("-".repeat(size));', "say": "This prints 9 dashes, as long as the title above it."}]),

    choose_one("predict-chain", "What does this statement print?",
               [c("dashes", "-----"),
                c("three", "---", "repeat(5) repeats the text 5 times."),
                c("five", "5", "repeat() gives back text, not a count.")],
               "dashes",
               '`"-".repeat(5)` gives five dashes in a row.',
               before='System.out.println("-".repeat(5));'),

    workspace("report-header", "Underline the Title",
              """## A Line as Long as the Title
`length()` can tell `repeat()` how many times to repeat:
```java
String title = "Crew";
System.out.println(title);
System.out.println("-".repeat(title.length()));
```
This prints `Crew` with `----` under it.""",
              """Print the title in uppercase, then a line of `=` exactly as long as the title:

```text
LAUNCH CHECK
============
```""",
              program('String title = "Launch check";', ""),
              program('String title = "Launch check";',
                      "System.out.println(title.toUpperCase());",
                      'System.out.println("=".repeat(title.length()));'),
              [{"prints": "LAUNCH CHECK\n============",
                "hint": "Is the line of = as long as the title, space included?"}],
              ["The title has 12 characters, space included. title.length() counts them for you.",
               'The second line is System.out.println("=".repeat(title.length()));'],
              "`title.length()` gave 12, so `repeat()` made a line of 12 `=` signs, as long as the title."),
]}

crew_badge = {"id": "crew-badge", "name": "Chapter Check: Crew Badge", "pages": [
    choose_one("check-length", "What does this code print?",
               [c("six", "6"),
                c("five", "5", "length() counts every character. Theta has 5, and the ! makes 6."),
                c("seven", "7", "Positions go from 0 to 5, but the length is 6.")],
               "six",
               "`Theta!` has 6 characters, so `length()` gives 6.",
               before='String word = "Theta!";\nSystem.out.println(word.length());'),

    choose_one("check-index", "What does this code print?",
               [c("two", "2"),
                c("three", "3", "Positions start at 0: d is 0, e is 1, l is 2."),
                c("minus", "-1", "\"l\" is in Delta, so indexOf doesn't give -1.")],
               "two",
               "Counting from 0, `D` is 0, `e` is 1, and `l` is 2.",
               before='String name = "Delta";\nSystem.out.println(name.indexOf("l"));'),

    choose_one("check-equals", "What does this code print?",
               [c("false", "false"),
                c("true", "true", "equals() is case-sensitive, so A and a don't match."),
                c("error", "Java shows an error", "Comparing two Strings with equals() is fine. It runs.")],
               "false",
               "`equals()` is case-sensitive, and `Apollo` and `apollo` differ in their first letter.",
               before='String a = "Apollo";\nSystem.out.println(a.equals("apollo"));'),

    workspace("crew-badge", "Print a Crew Badge",
              """## What You Can Use

- `length()`, `toUpperCase()` and `toLowerCase()`.
- `charAt()` and `indexOf()`, counting from 0.
- `\\"` and `\\n` inside text.
- `equals()` and `repeat()`.""",
              """Print this badge for `name`. The top and bottom lines are `*` repeated as many times as the name has characters:

```text
*****
NOVA
"Nova" has 4 letters
*****
```""",
              program('String name = "Nova";', ""),
              program('String name = "Nova";',
                      'String line = "*".repeat(name.length() + 1);',
                      "System.out.println(line);",
                      "System.out.println(name.toUpperCase());",
                      'System.out.println("\\"" + name + "\\" has " + name.length() + " letters");',
                      "System.out.println(line);"),
              [{"prints": '*****\nNOVA\n"Nova" has 4 letters\n*****',
                "hint": "Check each line against the badge: the stars, the uppercase name, and the quotes around Nova."}],
              ["The badge's lines of * are 5 long, one more than the name.",
               'The third line joins \\", name, \\" and the length: "\\"" + name + "\\" has " + name.length() + " letters".'],
              "`repeat()` drew the lines, `toUpperCase()` made the name, and `\\\"` put the quotes around it."),
]}

CHAPTER4 = [text_methods, find_in_text, special_characters, compare_text, build_text, crew_badge]


# ---------------------------------------------------------------- Chapter 5: Make Decisions

compare_values = {"id": "compare-values", "name": "Compare Two Values", "pages": [
    text("comparisons", "Is It True?", """## Comparison Operators
A comparison checks two values and gives back `true` or `false`, a `boolean`:
```java
int fuel = 40;
System.out.println(fuel > 20);
System.out.println(fuel < 20);
System.out.println(fuel == 40);
```
This prints:
```text
true
false
true
```
`>` means greater than, `<` less than, `>=` greater than or equal to, and `<=` less than or equal to. `==` means equal to, and `!=` means not equal to."""),

    choose_many("which-are-true", "`crew` holds 4. Each of these goes inside `println`. Which of them print true?",
                [c("ge", "crew >= 4"),
                 c("ne", "crew != 6"),
                 c("lt", "crew < 4", "4 isn't less than 4. crew <= 4 would be true."),
                 c("eq", "crew == 5", "crew holds 4, not 5.")],
                ["ge", "ne"],
                "`4 >= 4` is true because 4 equals 4, and `4 != 6` is true because 4 and 6 differ."),

    text("two-equals", "One = or Two", """## = Stores, == Compares
`=` stores a value, as in `fuel = 50;`. `==` asks whether two values are equal. Writing one `=` where a comparison belongs is a common mistake:
```java
System.out.println(fuel = 50);
```
This doesn't compare. It stores 50 in `fuel` and prints `50`.

## Text Uses equals()
To compare two pieces of text, use `equals()`, which compares the characters. `==` on text doesn't check the characters, so it can give `false` for the same text."""),

    workspace("fuel-checks", "Run the Fuel Checks",
              """## A Comparison Joined to Text
Put the comparison in parentheses, so Java works it out before joining it to the label:
```java
int water = 30;
System.out.println("Enough water: " + (water >= 25));
```
This prints `Enough water: true`.""",
              """The launch needs at least 50 fuel and exactly 4 crew. Print each check:

```text
Enough fuel: false
Full crew: true
```""",
              program("int fuel = 45;", "int crew = 4;", ""),
              program("int fuel = 45;", "int crew = 4;",
                      'System.out.println("Enough fuel: " + (fuel >= 50));',
                      'System.out.println("Full crew: " + (crew == 4));'),
              [{"prints": "Enough fuel: false\nFull crew: true",
                "hint": "\"At least 50\" includes 50 itself. Which operator means greater than or equal to?"}],
              ["At least 50 is fuel >= 50. Exactly 4 is crew == 4, with two equals signs.",
               'The first line is System.out.println("Enough fuel: " + (fuel >= 50));'],
              "45 is less than 50, so the fuel check was `false`. `crew == 4` was `true`."),
]}

decide_with_if = {"id": "decide-with-if", "name": "Decide with if", "pages": [
    text("if-statement", "Run Code Only When", """## if
An `if` statement runs its code only when its condition is `true`. The condition goes in parentheses, and the code to run goes between curly braces:
```java
int fuel = 15;
if (fuel < 20) {
    System.out.println("Refuel now");
}
System.out.println("Check done");
```
This prints:
```text
Refuel now
Check done
```
With `fuel` at 30, the condition is `false`, so Java skips the braces and prints only `Check done`."""),

    read_code("trace-if", "Follow the Decision",
              "Two `if` statements check the same variable. The notes follow what Java does with each.",
              program("int crew = 3;", "if (crew > 2) {", '    System.out.println("Enough crew");', "}",
                      "if (crew > 5) {", '    System.out.println("Too many crew");', "}"),
              [{"on": "if (crew > 2) {", "say": "`3 > 2` is `true`, so Java runs the line inside these braces."},
               {"on": 'System.out.println("Enough crew");', "say": "This prints `Enough crew`."},
               {"on": "if (crew > 5) {", "say": "`3 > 5` is `false`, so Java skips everything up to the matching `}`."},
               {"on": 'System.out.println("Too many crew");', "say": "Java never runs this line, so nothing more is printed."}]),

    choose_one("predict-if", "What does this code print?",
               [c("done-only", "Done"),
                c("both", "Low, then Done on the next line", "50 < 10 is false, so Java skips the line inside the braces."),
                c("nothing", "Nothing", "Done is outside the braces, so it prints whatever the condition is.")],
               "done-only",
               "`50 < 10` is `false`, so Java skips the braces. `Done` comes after them, so it always prints.",
               before='int water = 50;\nif (water < 10) {\n    System.out.println("Low");\n}\nSystem.out.println("Done");'),

    workspace("hatch-alarm", "Sound the Hatch Alarm",
              """## Shape of an if
```java
if (speed > 100) {
    System.out.println("Slow down");
}
```
The condition is in parentheses, with no semicolon after them. The code to run is between the braces.""",
              """When `doorsOpen` is more than 0, print `Close the hatch` before the last line. Add an `if` so it prints:

```text
Close the hatch
Check complete
```""",
              program("int doorsOpen = 1;", "", 'System.out.println("Check complete");'),
              program("int doorsOpen = 1;", "if (doorsOpen > 0) {", '    System.out.println("Close the hatch");', "}",
                      'System.out.println("Check complete");'),
              [{"prints": "Close the hatch\nCheck complete",
                "hint": "Is your if above the last line, with its condition in parentheses and its println inside braces?"}],
              ["The condition is doorsOpen > 0.",
               'Write if (doorsOpen > 0) { on one line, the println on the next, and } after it.'],
              "`1 > 0` was `true`, so Java ran the line inside the braces, then went on to the last line."),
]}

if_else = {"id": "if-else", "name": "One Way or the Other: else", "pages": [
    text("else", "Otherwise", """## else
`else` gives the code to run when the condition is `false`. Exactly one of the two blocks runs:
```java
int fuel = 15;
if (fuel >= 20) {
    System.out.println("Ready");
} else {
    System.out.println("Refuel first");
}
```
This prints `Refuel first`, because `15 >= 20` is `false`. With `fuel` at 20 or more, it prints `Ready` instead."""),

    choose_one("predict-else", "What does this code print?",
               [c("go", "Go"),
                c("hold", "Hold", "20 >= 20 is true, because >= includes equal."),
                c("both", "Go, then Hold on the next line", "Only one of the two blocks ever runs.")],
               "go",
               "`20 >= 20` is `true`, so the `if` block runs and the `else` block is skipped.",
               before='int crewReady = 20;\nif (crewReady >= 20) {\n    System.out.println("Go");\n} else {\n    System.out.println("Hold");\n}'),

    workspace("day-or-night", "Day or Night Landing",
              """## Two Blocks, One Runs
```java
int windSpeed = 12;
if (windSpeed <= 30) {
    System.out.println("Wind OK");
} else {
    System.out.println("Too windy");
}
```
This prints `Wind OK`.""",
              """Print `Day landing` when `hour` is less than 18, and `Night landing` otherwise. With `hour` at 20, it prints:

```text
Night landing
```""",
              program("int hour = 20;", ""),
              program("int hour = 20;", "if (hour < 18) {", '    System.out.println("Day landing");',
                      "} else {", '    System.out.println("Night landing");', "}"),
              [{"prints": "Night landing",
                "hint": "Does each println sit inside its own block, one after if and one after else?"}],
              ["The condition is hour < 18.",
               "Day landing goes in the if block, and Night landing in the else block."],
              "`20 < 18` was `false`, so Java skipped the `if` block and ran the `else` block."),
]}

else_if = {"id": "else-if", "name": "More Than Two Ways: else if", "pages": [
    text("else-if-chain", "Several Conditions in Turn", """## else if
`else if` adds another condition. Java checks the conditions from the top and runs the block of the **first** one that is `true`. It skips the rest:
```java
int fuel = 60;
if (fuel >= 80) {
    System.out.println("Full");
} else if (fuel >= 40) {
    System.out.println("Half");
} else {
    System.out.println("Low");
}
```
This prints `Half`. `60 >= 80` is `false`, then `60 >= 40` is `true`, so Java prints `Half` and skips the `else`."""),

    choose_one("predict-chain-order", "What does this code print?",
               [c("big", "Big"),
                c("small", "Small", "Java runs only the first true block. 90 > 50 is true, so it stops there."),
                c("both", "Big, then Small on the next line", "In an if and else if chain, only one block runs.")],
               "big",
               "`90 > 50` is `true`, so Java runs the first block and skips everything after it, though `90 > 10` is true too.",
               before='int size = 90;\nif (size > 50) {\n    System.out.println("Big");\n} else if (size > 10) {\n    System.out.println("Small");\n}'),

    put_in_order("order-the-checks", "Put the lines in order so the program prints `Warm` when `temp` is 25.",
                 [c("if-hot", 'if (temp > 30) {'), c("hot", '    System.out.println("Hot");'), c("else-if", '} else if (temp > 20) {'),
                  c("warm", '    System.out.println("Warm");'), c("close", '}')],
                 "The highest check comes first. 25 isn't above 30, so Java moves to `temp > 20`, which is `true`, and prints `Warm`."),

    workspace("signal-level", "Rate the Signal",
              """## Order Matters
Put the highest check first. Each `else if` is reached only when every check above it was `false`:
```java
if (score >= 90) {
    System.out.println("A");
} else if (score >= 75) {
    System.out.println("B");
}
```""",
              """Print `Strong` when `signal` is at least 70, `Weak` when it is at least 30, and `Lost` otherwise. With `signal` at 45, it prints:

```text
Weak
```""",
              program("int signal = 45;", ""),
              program("int signal = 45;", "if (signal >= 70) {", '    System.out.println("Strong");', "} else if (signal >= 30) {",
                      '    System.out.println("Weak");', "} else {", '    System.out.println("Lost");', "}"),
              [{"prints": "Weak",
                "hint": "Is the check for 70 first? If 30 comes first, 45 stops there, and 90 would print Weak too."}],
              ["Start with if (signal >= 70), then else if (signal >= 30), then else.",
               "Each block holds one println: Strong, Weak, then Lost."],
              "`45 >= 70` was `false` and `45 >= 30` was `true`, so Java printed `Weak` and skipped the `else`."),
]}

combine_conditions = {"id": "combine-conditions", "name": "Combine Conditions", "pages": [
    text("and-or-not", "And, Or, Not", """## Both Sides: `&&`
`&&` means **and**. The whole condition is `true` only when both sides are `true`:
```java
int fuel = 60;
boolean crewReady = true;
System.out.println(fuel >= 50 && crewReady);
```
This prints `true`: `60 >= 50` is `true`, and `crewReady` is `true`.

## At Least One Side: `||`
`||` means **or**. The whole condition is `true` when either side, or both sides, are `true`:
```java
int fuel = 60;
boolean crewReady = true;
System.out.println(fuel >= 80 || crewReady);
```
This prints `true`: `60 >= 80` is `false`, but `crewReady` is `true`.

## The Opposite: `!`
`!` means **not**. It changes `true` to `false`, and `false` to `true`:
```java
boolean doorsShut = true;
System.out.println(!doorsShut);
```
This prints `false`, because `doorsShut` is `true`."""),

    choose_many("which-launch", "`fuel` is 30 and `ready` is `true`. Each of these goes inside `println`. Which of them print true?",
                [c("or", "fuel > 50 || ready"),
                 c("not", "!(fuel > 50)"),
                 c("and", "fuel > 50 && ready", "&& needs both sides true, and 30 > 50 is false."),
                 c("not-ready", "!ready", "ready is true, so !ready is false.")],
                ["or", "not"],
                "`||` needs just one side true, and `ready` is. `30 > 50` is `false`, so `!` turns it to `true`."),

    workspace("go-no-go", "Go or No Go",
              """## A Combined Condition in an if
```java
if (wind <= 30 && !raining) {
    System.out.println("Fly");
}
```
The block runs only when the wind is low enough **and** it isn't raining.""",
              """Print `Go for launch` when `fuel` is at least 80 **and** `crewReady` is `true`. Otherwise print `No go`. With these values, it prints:

```text
No go
```""",
              program("int fuel = 85;", "boolean crewReady = false;", ""),
              program("int fuel = 85;", "boolean crewReady = false;", "if (fuel >= 80 && crewReady) {",
                      '    System.out.println("Go for launch");', "} else {", '    System.out.println("No go");', "}"),
              [{"prints": "No go",
                "hint": "Both have to be true for Go. Which operator needs both sides true?"}],
              ["The condition is fuel >= 80 && crewReady.",
               'Put "Go for launch" in the if block and "No go" in the else block.'],
              "The fuel was enough, but `crewReady` was `false`, so `&&` gave `false` and the `else` block ran."),
]}

launch_decision = {"id": "launch-decision", "name": "Chapter Check: Launch Decision", "pages": [
    choose_one("check-compare", "What does this statement print?",
               [c("true", "true"),
                c("false", "false", "<= includes equal, and 8 equals 8."),
                c("eight", "8", "Evaluate `8 <= 8`: the left number is the same as the right number.")],
               "true",
               "`8 <= 8` is `true`, because `<=` includes equal.",
               before="System.out.println(8 <= 8);"),

    choose_one("check-chain", "What does this code print?",
               [c("orbit", "Orbit"),
                c("launch", "Launch", "100 >= 120 is false, so Java skips that block."),
                c("wait", "Wait", "100 >= 60 is true, so Java stops at that block.")],
               "orbit",
               "`100 >= 120` is `false`, then `100 >= 60` is `true`, so Java prints `Orbit` and skips the `else`.",
               before='int speed = 100;\nif (speed >= 120) {\n    System.out.println("Launch");\n} else if (speed >= 60) {\n    System.out.println("Orbit");\n} else {\n    System.out.println("Wait");\n}'),

    choose_one("check-logic", "What does this code print?",
               [c("false", "false"),
                c("true", "true", "Check each comparison on its own. Does each one give `true`?"),
                c("error", "Java shows an error", "Combining two comparisons with && is fine. It runs.")],
               "false",
               "`5 > 4` is `true`, but `3 > 4` is `false`, and `&&` needs both.",
               before="System.out.println(5 > 4 && 3 > 4);"),

    workspace("launch-decision", "Make the Launch Decision",
              """## What You Can Use

- `>`, `<`, `>=`, `<=`, `==` and `!=` compare values.
- `if`, `else if` and `else` run one block, the first whose condition is true.
- `&&`, `||` and `!` combine conditions.""",
              """Print `Launch` when `fuel` is at least 80 and `wind` is at most 25. Otherwise, print `Hold: refuel` when `fuel` is under 80, or `Hold: wind` when the fuel is at least 80 and the wind is above 25. With these values, it prints:

```text
Hold: wind
```""",
              program("int fuel = 90;", "int wind = 40;", ""),
              program("int fuel = 90;", "int wind = 40;", "if (fuel >= 80 && wind <= 25) {", '    System.out.println("Launch");',
                      "} else if (fuel < 80) {", '    System.out.println("Hold: refuel");', "} else {",
                      '    System.out.println("Hold: wind");', "}"),
              [{"prints": "Hold: wind",
                "hint": "Check the launch first. If it fails and the fuel is fine, the wind must be the reason."}],
              ["Start with if (fuel >= 80 && wind <= 25) for Launch.",
               'Then else if (fuel < 80) for "Hold: refuel", and else for "Hold: wind".'],
              "The wind was over 25, so the launch check was `false`. The fuel was enough, so Java reached the `else` and printed `Hold: wind`."),
]}

CHAPTER5 = [compare_values, decide_with_if, if_else, else_if, combine_conditions, launch_decision]


CHAPTER2 = [make_a_variable, change_a_variable, join_text, kinds_of_values, names_and_final, chapter2_check]

COURSE = {
    "id": "java-benchmark",
    "kind": "course",
    "name": "Java, Written to Beat W3Schools",
    "colour": "orange",
    "picture": "code-braces-in-white",
    "subject": "Java",
    "levelSize": 4,
    "order": "open",
    "description": "A beginner Java course written by hand, page for page against the W3Schools Java tutorial, to learn what makes a course read well.",
    "schemaVersion": 1,
    "chapters": [
        {"id": "first-program", "name": "Your First Program",
         "about": "Run a real Java program, see how it is put together, and make it print text and numbers. You'll also see the three mistakes beginners make most often, and learn to read the message Java gives for each.",
         "lessons": [meet_java["id"], print_text["id"], read_errors["id"], print_numbers["id"], print_and_comments["id"], chapter_check["id"]]},
        {"id": "variables", "name": "Store Values in Variables",
         "about": "Give a value a name, use it, and change it as the program runs. You'll meet the five kinds of value you'll use most: whole numbers, decimal numbers, text, single characters, and true or false.",
         "lessons": [l["id"] for l in CHAPTER2]},
        {"id": "operators", "name": "Calculate with Operators",
         "about": "Divide, find what is left over, and control the order Java works out a calculation in. You'll also change variables the short way, mix whole and decimal numbers, and use Java's ready-made Math calculations.",
         "lessons": [l["id"] for l in CHAPTER3]},
        {"id": "text", "name": "Work with Text",
         "about": "Measure text, change its case, find a character by its position, and compare two pieces of text. You'll also put quotes and new lines inside text, and build report lines from it.",
         "lessons": [l["id"] for l in CHAPTER4]},
        {"id": "decisions", "name": "Make Decisions",
         "about": "Compare values, and have the program choose what to do: one block with if, one of two with else, one of several with else if. You'll also combine conditions with and, or and not.",
         "lessons": [l["id"] for l in CHAPTER5]},
    ],
    "lessons": [meet_java, print_text, read_errors, print_numbers, print_and_comments, chapter_check] + CHAPTER2 + CHAPTER3 + CHAPTER4 + CHAPTER5,
    "author": "Claude, by hand, for PR 741",
}

CODE_LABEL = re.compile(r'^(?://|[A-Za-z_][\w.]*\(|"[^"]*"\.\w+\(|(?:int|double|String|boolean|char|long|final)\s+\w+\s*=|\w+\s*[-+*/]?=\s*[^=])|;\s*$')


def code_font(course):
    """Code in a choice or an item is drawn in code font only between backticks (the code layer of the writing repertoire)."""
    for lesson in course["lessons"]:
        for page in lesson["pages"]:
            for key in ("choices", "items"):
                for entry in page["input"].get(key, []):
                    label = entry.get("label", "")
                    if "`" not in label and CODE_LABEL.search(label):
                        entry["label"] = f"`{label}`"
    return course


if __name__ == "__main__":
    code_font(COURSE)
    with open(sys.argv[1], "w") as out:
        json.dump(COURSE, out, indent=2, ensure_ascii=False)
        out.write("\n")
