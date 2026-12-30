# Draft 2's weak pages, rewritten as they should read

30 December 2026. These are the pages of [Ticket Prices in Java, Draft 2](ticket-prices-in-java-draft-2.md) that T'jae or the review found weak, each shown as Draft 2 wrote it and as a good course would write it. 

Nothing here is built. The repertoire plan has since been redesigned around the AI's own teaching intent ([../REPERTOIRE-PLAN.md](../REPERTOIRE-PLAN.md)); these rewrites stay as the target the repertoire's examples will be written to, and the yardstick the next pilot is read against.

```
DRAFT 2                                        REWRITTEN
───────────────────────────────────────────    ───────────────────────────────────────────────
Ch 1  L1 run a program that prints "Hello"     L1 Hello, World!: run it, make it say Hello, Java!
         + a panel that repeats the title         + Why Java, right after the first run
      L2 "What You Just Did": 3 stiff sections L2 Printing: 2 sections, each opens with what to do
         + Why Java in the middle of questions    + a line that breaks, and why
      L3 questions with code in the sentence   L3 the same questions, code in a code box
Ch 2  L4 + and - taught only beside the        L4 a page of their own for "Price: " + price
         editor, then used at once                and for -, before the editor needs them
      fill-gaps with program and output        L5 program in one box, the answer in another
         in one box
Ch 3  keypad that does the working for you     the question alone; the working is the hint
Ch 4  methods, parameters, return, static      a chapter of its own: call, then give it a
         in one side panel, one lesson            number, then get a number back
         before the end
      final project: an exact task             your own ticket office: your prices, your
                                                  rule, checked by what it must do
```

## 1. The first page: run it and change it

**Draft 2** (workspace, chapter 1, lesson 1):

> Title: Run Your First Java Program
>
> Panel beside the editor: This is a whole Java program. It is ready to run.
> ## Run It
> Press **Run**. The output panel shows one line:
> `Hello`
> ## Change It
> The words the program prints are the ones inside the quotes, `"Hello"`. Change them, press Run again, and the output changes too.
>
> Task: Run `Main.java`. Then change the words in quotes so it prints `Tickets on sale`. Run it again.

What is wrong: the first line of the panel only says the title again (T'jae: "useless subtext"). "Shows one line" describes the screen instead of talking to the learner. The task puts exact text mid-sentence beside a full stop, so the highlight takes the full stop with it. Hello is not Hello, World!, the first program almost every course starts with. The ticket story arrives before the learner knows one line of Java.

**Rewritten** (moves: *start where the learner can act*, *exact text in its own box*):

> Title: Hello, World!
>
> Task:
> Press **Run**. The output panel will say:
> ```
> Hello, World!
> ```
> Now change the words in the quotes so it says this, and run it again:
> ```
> Hello, Java!
> ```
>
> Panel beside the editor:
> Java starts at `main` and runs the lines between its `{` and `}`, top to bottom. Your code goes there.
>
> Test: prints `Hello, Java!`. Hint: change only the words between the quotes, and keep the quotes, the brackets and the `;`.

Why it is better: the task is three short lines and two boxes, and the learner has done something real before they read a single explanation. The panel points at one real thing, `main`, says what it does, and tells them where to type. An earlier version of this rewrite said "Every Java program needs the lines around it. What they mean comes later." T'jae rightly called that bad: it points at nothing and gives the learner nothing to do. Today the workspace demands a panel, which is why Draft 2 filled it with the title again; the plan makes the panel optional on a first run (section 7, change C3).

**Right after it** (text, moves: *name it after they've seen it*): the page about Java itself comes here, after the first success, not between questions in the next lesson.

> Title: Why Java
> ```
> ## What People Make With It
> - Android apps
> - the servers behind banks, shops and booking sites
> - Minecraft, which started as a Java program
>
> ## Why Start With It
> - Java checks your program before it runs, so many mistakes show up early
> - the same program runs on Windows, Mac and Linux
> ```

## 2. Naming what they did: printing

**Draft 2** (text, lesson 2, page 1), the page T'jae quoted as "really, really hard to read":

> **What You Just Did**
> ## Printing
> `System.out.println` prints a line of output. What it prints goes inside the brackets.
> ## Quotes
> Words go inside quotes. Java prints them exactly as written. The quotes themselves are not printed.
> ## The Semicolon
> The `;` at the end closes the statement. A **statement** is one instruction. Leave it out and Java will not run the program.

**Rewritten** (moves: *one new idea, one section*, *show what goes wrong*):

> Title: Printing Text
> ```
> ## Print Text
> Use System.out.println() to show text on the screen:
>
>     System.out.println("Hello, World!");
>
> The output panel will say:
>
>     Hello, World!
>
> ## Double Quotes
> Put the text inside double quotes. Without them, Java stops with an error:
>
>     System.out.println("This works");
>     System.out.println(This does not);
>
> End each line of code with a semicolon (;), as above.
> ```

What changed, line by line:
- "What You Just Did" was a title with no meaning, over a second title. Now the title names the idea.
- Each section opens with what to do ("Use…", "Put…"), as W3Schools' Output page does, instead of how Java behaves.
- "Java prints them exactly as written. The quotes themselves are not printed." is gone: the example and its output already show both facts.
- The semicolon is a one-line aside after the example, not a section with a definition of "statement" that no page needs yet.
- A line that breaks sits next to one that works. Learners remember the mistake better than the rule.

**The walkthrough that follows** (read-code, lesson 2, page 2). Draft 2's notes said "Output line 2: `3`. Each println starts a new line, so the 3 sits under the words." Rewritten notes, one per line, in a tutor's voice:

| Line | Rewritten note |
| --- | --- |
| `System.out.println("Price of one ticket:");` | Text in quotes is printed just as you typed it. |
| `System.out.println(3);` | Numbers don't need quotes. Each println starts a new line, so 3 shows up under the words. |
| `System.out.println(3 + 3);` | Without quotes, Java does the sum first, so this line prints 6. |

Draft 2's page also opened with "This program has three println statements. It prints three lines.", which the code already shows. The rewrite has no opening line.

## 3. Questions: code in a code box, one question, a new case

**Draft 2** (keypad, chapter 1, lesson 3):

> **System.out.println(3 + 3 + 3 + 3);. What number does this statement print?**

The code sits inside the sentence, glued to a full stop, and the learner cannot tell where the code ends.

**Rewritten** (move: *check on a case they haven't seen*):

> Code above the question:
> ```java
> System.out.println(3 + 3 + 3 + 3);
> ```
> Question: What does this line print?
> If they give `3333`: "The plus signs are outside quotes, so Java adds."

**Draft 2** (keypad, chapter 3, "Test the Rule on Both Sides"):

> **Work through an order of 7, the same way. Price before the if: 7 * 3 = 21. Is 7 >= 5? Yes, so the if runs. What does the program print after `Price: `?**

The question does the working for the learner and then asks for the last subtraction. It checks arithmetic, not the `if`.

**Rewritten:**

> Code above the question: the same program with `int tickets = 7;`
> Question: What number comes after `Price: `?
> If they give `21`: "21 is the price before the `if`. Is 7 at least 5?"
> If they give `5`: "The 2 comes off the price, not the number of tickets."

The working moved into the replies to wrong answers, where it helps the learner who needs it, and stays out of the way of the one who doesn't.

## 4. A new idea gets its own page before the editor needs it

**Draft 2** (workspace, chapter 2, "Print the Price of an Order"): the panel beside the editor teaches two new ideas, joining text and a number with `+` and subtracting with `-`, and the task needs both at once.

**Rewritten** (moves: *one new idea, one section*, *hand over a little at a time*): one more lesson comes before the workspace.

> Lesson: Words and a Number on One Line
>
> Page 1, text:
> ```
> ## Join Text and a Number
> Use + to put a label in front of a number:
>
>     int tickets = 2;
>     System.out.println("Tickets: " + tickets);
>
> The output panel will say:
>
>     Tickets: 2
>
> Leave a space before the closing quote. Without it you get Tickets:2.
>
> ## Take Away
> Use - to subtract, as on paper:
>
>     int total = 12 - 2;
>
> total now holds 10.
> ```
> Page 2, choose-one on a new case: which line prints `Total: 15` when total holds 15? (Draft 2 already has this question, in the lesson after the editor. It moves here.)
>
> Page 3, fill-gaps: `System.out.println("Price: " ___ price);`

Then the workspace's panel only reminds ("You've already seen everything this program needs: `+` to join a label and a number, and `-` to take 2 off."), which is what freeCodeCamp's workshop steps do: they remind, they don't teach.

## 5. Program in one box, answer in another

**Draft 2** (fill-gaps, chapter 2, lesson 4) put the program and its output in one box, with the gap in the output:

```text
int tickets = 5;
System.out.println("tickets");

Output: ___
```

The learner sees code and output run together, as if `Output:` were a line of Java.

**Rewritten:** the program as a Java code box above the question, and the question as a choose-one with the choices `tickets`, `5`, `"tickets"`. The word `Output:` never appears inside code.

## 6. Methods: a chapter of their own

**Draft 2** (chapter 4, lesson 10): the panel beside the editor taught a method, `static`, a return type, a parameter and `return` in one go, one lesson before the final project, and the task needed all of them.

Why it happened: Syntax tells the author to test printed output "until the task calls for a method". To check the discount on both sides of 5, a test has to call the rule with 4 and with 5, so the author needed a method and added it at the last moment.

**Rewritten** (moves: *one new idea, one section*, *hand over a little at a time*; staged the way W3Schools, CS50 and Exercism all stage methods):

```
Chapter 4: Reuse the Rule
  L1 Call a Method          a method with no number: static void printTicket(), called twice
                            (static is "needed for now, explained later", said once)
  L2 Give It a Number       the same method with int tickets in its brackets: a parameter
  L3 Get a Number Back      return: orderPrice(4) becomes 12; println(orderPrice(4))
  L4 Mixed check            if, println, + and methods together, in mixed order
Chapter 5: Your Own Ticket Office (the project)
```

Each lesson opens from the last one's example with one thing changed, as W3Schools' Return page opens from the Parameters page: "In the last lesson, printTicket printed the price. Now it hands the price back, so main can decide what to do with it."

The plan also gives the Java plug-in one line for the blueprint, so this is decided when the course is planned, not discovered one lesson before the end: if the project has to be checked on several inputs, the learner needs methods, so give them their own chapter before the project.

## 7. The project: theirs, not an exact task

**Draft 2** (chapter 4, lesson 11): "Write the body of orderPrice from nothing: each ticket costs 3, an order of five or more tickets gets 2 off the whole order, return the total."

It is the same task as the lesson before, with the starter code removed. Nothing in it is the learner's.

**Rewritten** (move: *make the project theirs*, from freeCodeCamp's labs, where the structure is fixed and the content is the learner's):

> Title: Your Own Ticket Office
>
> Task:
> Make a ticket office for something you'd go to: a cinema, a match, a concert. You choose the price of a ticket and the size of an order that gets money off.
> - You should have a method `orderPrice(int tickets)` that returns the total for an order.
> - Orders below your size should cost the ticket price times the number of tickets.
> - Orders at your size or above should get your discount.
> - `main` should print one order, with a label, like `Total: 22`.
>
> Panel beside the editor: You've already used everything this needs: variables, `*` and `-`, an `if` with `>=`, a method that returns a number, and println with a label.
>
> Tests: written against the learner's own numbers, which the task asks them to put in two named variables at the top, `PRICE` and `DISCOUNT_FROM`, so the tests can read them.

Whether the tests can read the learner's own numbers is a question for the course format, not for the writing. If they can't yet, the fallback is freeCodeCamp's trivia bot: fixed names and checks, with the theme and every label left to the learner.
