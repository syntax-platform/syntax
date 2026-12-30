"""Builds the benchmark Java course (chapter 1) as a Syntax course file.

Run: python3 -I java_course.py OUT.syntax
Every workspace solution and every error claimed in the words is checked separately by check_java.py.
"""
import json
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
Java is a programming language. You write instructions in it, and the computer carries them out one at a time, in the order you wrote them. A set of instructions like this is called a **program**.

## Where Java Runs
Java has been in use since 1995. It runs Android apps, Minecraft: Java Edition, and the systems behind banks, online shops and airlines.

## How You Learn It Here
Each lesson shows a short piece of Java, what it does when it runs, and why. Then you try it yourself on the same page, with nothing to install."""),

    read_code("whole-program", "A Whole Java Program",
              "This is a complete Java program. When it runs, it prints one line of text. The notes go through it line by line.",
              program('System.out.println("Ready for launch");').rstrip("\n"),
              [
                  {"on": "public class Main {",
                   "say": "A Java program lives inside a **class**. This class is named `Main`. The curly brace `{` at the end of this line opens the class, and the last `}` in the program closes it."},
                  {"on": "public static void main(String[] args) {",
                   "say": "This line starts the **main method**, where the program begins. Java runs the lines between this `{` and its matching `}`, from top to bottom. The words `public`, `static`, `void` and `String[] args` are explained in later chapters. For now, your code goes inside `main`."},
                  {"on": 'System.out.println("Ready for launch");',
                   "say": "This is the line that prints. `System.out.println()` prints the text inside its brackets, and the text is written inside double quotes. So this program prints `Ready for launch`."},
              ]),

    first(workspace("run-first-program", "Run Your First Program",
              """## Run It
Press **Run** to run the program. What it prints appears under the code, in the **Output** panel.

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
                "hint": "Change only the words between the double quotes. Keep both quotes, the brackets and the semicolon at the end."}],
              ["The text to change is on the third line, between the double quotes.",
               "Replace Ready for launch with Countdown starting, and keep the double quotes around it."],
              "`println` prints exactly the text between the double quotes, so new text there gives new output.")),

    choose_one("which-line-prints", "Which line of the program prints the text?",
               [c("println", 'System.out.println("Countdown starting");'),
                c("class", "public class Main {",
                  "This line opens the class that holds the program. It prints nothing."),
                c("main", "public static void main(String[] args) {",
                  "This line starts main, where the program begins. The printing happens on a line inside main.")],
               "println",
               "`System.out.println()` is the instruction that prints. The other two lines set up the class and the main method around it.",
               before=program('System.out.println("Countdown starting");').rstrip("\n")),
]}

# ---------------------------------------------------------------- Lesson 2: Print Text

print_text = {"id": "print-text", "name": "Print Lines of Text", "pages": [
    text("println-text", "Print Lines of Text", """## One Line
`System.out.println()` prints the text you put between its brackets. The name `println` is short for "print line". The text goes inside double quotes:
```java
System.out.println("Fuel tanks full");
```
This prints:
```text
Fuel tanks full
```
The double quotes mark where the text starts and ends. They are not printed.

## More Lines
Each `println` prints its text and then moves to a new line. Two statements print two lines, in the order they are written:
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
                 "Java runs the statements in main from top to bottom, and each `println` prints one line, so the lines come out in the order of the statements.",
                 output="Crew on board\nHatch closed\nLift off"),

    workspace("print-a-checklist", "Print a Checklist",
              """## Add a Line
To print another line, write another `println` statement under the first one, inside `main`:
```java
System.out.println("Fuel tanks full");
System.out.println("Engines ready");
```
End each statement with a semicolon `;`, as the first one does.""",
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
Before Java runs a program, it checks the whole program. If it finds a mistake, it doesn't run the program at all, so nothing is printed, not even the lines above the mistake. Instead, Java gives an **error**: a message that names the problem. Here, Syntax marks the line in yellow and says what to fix, and Java's own message is under **What Java Said**.

## A Missing Semicolon
Each instruction in Java is called a **statement**, and every statement ends with a semicolon `;`. This statement has none:
```java
System.out.println("Engines ready")
```
Java's message is:
```text
error: ';' expected
```
`';' expected` means Java reached the end of the statement and expected a semicolon there. Add the `;` and the program runs."""),

    text("two-more-errors", "Two More Errors", """## Text Without Quotes
Text must be inside double quotes. Without them, Java reads the word as the name of something in your program:
```java
System.out.println(Ready);
```
Nothing in this program is named `Ready`, so Java stops:
```text
error: cannot find symbol
```
A **symbol** is a name in a program. `cannot find symbol` means Java looked for that name and found nothing called that.

## A Small Letter for a Capital
Java is **case-sensitive**: to Java, a capital letter and a small letter are different letters. `System` must start with a capital S:
```java
system.out.println("Ready");
```
```text
error: package system does not exist
```
Java knows `System`, but nothing called `system` with a small s."""),

    read_code("try-the-errors", "Try Each Mistake",
              "This program runs without errors. Each note shows one of the three mistakes. Try it to see the error Java gives.",
              program('System.out.println("Engines ready");', 'System.out.println("Ready");', 'System.out.println("Lift off");').rstrip("\n"),
              [
                  {"on": 'System.out.println("Engines ready");',
                   "say": "This statement ends with its semicolon. Try it without one.",
                   "try": {"put": 'System.out.println("Engines ready")', "see": "error: ';' expected"}},
                  {"on": 'System.out.println("Ready");',
                   "say": "The text `Ready` is inside double quotes. Try it without them.",
                   "try": {"put": "System.out.println(Ready);", "see": "error: cannot find symbol"}},
                  {"on": 'System.out.println("Lift off");',
                   "say": "`System` starts with a capital S. Try it with a small s.",
                   "try": {"put": 'system.out.println("Lift off");', "see": "error: package system does not exist"}},
              ]),

    choose_one("error-stops-all", "The second statement has no semicolon. What happens when you run this program?",
               [c("error", "Java shows an error, and nothing is printed"),
                c("half", "It prints Hatch closed, then shows an error",
                  "Java checks the whole program before it runs any of it, so one mistake stops it before the first line is printed."),
                c("both", "It prints both lines",
                  "Every statement needs its semicolon. Java won't run the program until the missing one is added.")],
               "error",
               "Java checks the whole program first. It finds the missing semicolon, shows `error: ';' expected` and runs nothing.",
               before='System.out.println("Hatch closed");\nSystem.out.println("Lift off")'),

    workspace("fix-the-program", "Fix the Program",
              """## Read the Error First
When you press **Run**, Syntax marks the line with the mistake and says what to fix. Fix that line, run the program again, and read the next error if there is one.

The three mistakes from this lesson give these messages from Java:

- `error: ';' expected`: a statement is missing its semicolon.
- `error: cannot find symbol`: text is missing its double quotes.
- `error: package system does not exist`: `System` was written with a small s.""",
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
               "The first statement needs a semicolon, the second needs a capital S, and the word in the third needs double quotes."],
              "Each error named one mistake. With the semicolon, the capital S and the quotes in place, Java could run the program."),
]}

# ---------------------------------------------------------------- Lesson 4: Print Numbers

print_numbers = {"id": "print-numbers", "name": "Print Numbers and Sums", "pages": [
    text("numbers-and-sums", "Numbers and Sums", """## Numbers Need No Quotes
`println` prints numbers too. A number is written without quotes:
```java
System.out.println(42);
```
This prints `42`.

## Java Works Out the Sum
Without quotes, Java calculates first and prints the result. `+` adds, `-` subtracts and `*` multiplies:
```java
System.out.println(30 + 12);
System.out.println(50 - 8);
System.out.println(6 * 7);
```
Each of these lines prints `42`. Dividing comes in a later chapter, because Java divides whole numbers in a way that can surprise you.

## Quotes Make It Text
Inside double quotes, a sum is only text, and Java prints it exactly as written:
```java
System.out.println("6 * 7");
```
This prints `6 * 7`."""),

    choose_one("quoted-sum", "What does this statement print?",
               [c("text", "3 * 4"),
                c("twelve", "12", "The double quotes make 3 * 4 text, so Java prints it as written and calculates nothing."),
                c("quoted", '"3 * 4"', "The double quotes mark where the text starts and ends. Java doesn't print them.")],
               "text",
               "Inside double quotes, `3 * 4` is text, so Java prints the characters as they are.",
               before='System.out.println("3 * 4");'),

    choose_many("which-print-twenty", "Which of these statements print 20?",
                [c("times", "System.out.println(4 * 5);"),
                 c("minus", "System.out.println(25 - 5);"),
                 c("text", 'System.out.println("20");'),
                 c("quoted-sum", 'System.out.println("4 * 5");', "The quotes make 4 * 5 text, so this prints 4 * 5."),
                 c("plus", "System.out.println(2 + 10);", "2 + 10 is 12, so this prints 12.")],
                ["times", "minus", "text"],
                "`4 * 5` and `25 - 5` are worked out to 20. `\"20\"` is text, and the text is the characters 2 and 0, so it prints 20 as well."),

    workspace("count-the-seats", "Count the Seats",
              """## Let Java Calculate
Put a calculation inside `println`, with no quotes, and Java prints the result:
```java
System.out.println(4 * 9);
```
This prints `36`.""",
              """A shuttle has 6 rows of seats, with 4 seats in each row. Make the program print how many seats there are. Write the calculation `6 * 4` inside `println`, rather than the answer.

It should print:

```text
24
```""",
              program(blank=True),
              program("System.out.println(6 * 4);"),
              [{"prints": "24", "hint": "Write the calculation without quotes, so Java works it out."}],
              ["Write one println statement inside main.",
               "Put 6 * 4 between the brackets, with no quotes, and end the line with a semicolon."],
              "Without quotes, Java worked out `6 * 4` and printed the result, 24."),
]}

# ---------------------------------------------------------------- Lesson 5: print and comments

print_and_comments = {"id": "print-and-comments", "name": "print and Comments", "pages": [
    text("print-stays", "print Stays on the Line", """## print and println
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
`print` printed `Fuel: ` and stayed on the line, so `80` came straight after it. `println` then ended that line, so `Done` starts a new one.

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
Put `//` in front of a statement, and Java skips the whole line. This stops a line from running without deleting it:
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
This prints only `Hatch closed`. Turning a line into a comment like this is called **commenting it out**.""",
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
                c("semi", "error: ';' expected", "The statement ends with its semicolon. Look at the word between the brackets."),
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

    choose_many("which-run", "Which of these statements run without an error?",
                [c("ok", 'System.out.println("Launch");'),
                 c("comment", '// System.out.println(Launch)'),
                 c("number", "System.out.println(7 * 6);"),
                 c("small-s", 'system.out.println("Launch");', "system needs a capital S."),
                 c("no-semi", 'System.out.println("Launch")', "This statement has no semicolon at the end.")],
                ["ok", "comment", "number"],
                "The comment never runs, so the mistakes inside it don't matter. The first and third are complete statements."),

    workspace("write-launch-report", "Write a Launch Report",
              """## What You Can Use

- `System.out.println()` prints and moves to a new line.
- `System.out.print()` prints and stays on the line.
- Text goes inside double quotes. Numbers and calculations don't.
- Every statement ends with a semicolon.""",
              """Write a program that prints this report. Work out the seats left with the calculation `6 - 4`, not the answer.

```text
Launch report
Crew: 4
Seats left: 2
Status: ready
```""",
              program(blank=True),
              program('System.out.println("Launch report");', 'System.out.println("Crew: 4");', 'System.out.print("Seats left: ");', "System.out.println(6 - 4);", 'System.out.println("Status: ready");'),
              [{"prints": "Launch report\nCrew: 4\nSeats left: 2\nStatus: ready",
                "hint": "Check each line against the report: the words, the spaces after each colon, and the capital letters."}],
              ["Write one statement for each line of the report, in order.",
               "For the third line, use print for the text Seats left: and then println for 6 - 4."],
              "`print` kept the third line open, so the result of `6 - 4` was printed right after its label."),
]}

COURSE = {
    "id": "java-benchmark",
    "kind": "course",
    "name": "Java, Written to Beat W3Schools",
    "colour": "orange",
    "picture": "code-braces-in-white",
    "subject": "Java",
    "levelSize": 4,
    "freeOrder": True,
    "description": "A beginner Java course written by hand, page for page against the W3Schools Java tutorial, to learn what makes a course read well.",
    "schemaVersion": 1,
    "chapters": [
        {"id": "first-program", "name": "Your First Program",
         "about": "Run a real Java program, learn what each of its lines does, and make it print text and numbers. You also meet the three errors every beginner sees first, and what each one means.",
         "lessons": [meet_java["id"], print_text["id"], read_errors["id"], print_numbers["id"], print_and_comments["id"], chapter_check["id"]]},
    ],
    "lessons": [meet_java, print_text, read_errors, print_numbers, print_and_comments, chapter_check],
    "author": "Claude, by hand, for PR 741",
}

if __name__ == "__main__":
    with open(sys.argv[1], "w") as out:
        json.dump(COURSE, out, indent=2, ensure_ascii=False)
        out.write("\n")
