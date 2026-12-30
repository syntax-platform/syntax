Course: "Ticket Prices in Java", for a Grade 10 student who has never programmed. Goal: write the Java rule that prices a ticket order (3 per ticket, 2 off the whole order at five or more tickets) and print the total.

## How a lesson is written

- **Let them do it first, then name it.** A learner understands a word once they have seen the thing work. Start each new idea with something to do or watch, name what happened in one short sentence, then explain only what the next question needs. In maths: Weak: "A linear equation models a constant rate of change." Strong: "Gym A costs $25 to join and $12 a month. What do 3 months cost?" Then: "That rule is $C = 12x + 25$."
- **Lay a page out like a good tutorial.** One idea to a section, under a short heading (`## ` in "body"). One or two short sentences, then its example right under them: code with what it prints, a formula, a diagram. Things that sit side by side, like uses, reasons or steps, go in a list. In maths: Weak: a paragraph that defines slope and intercept together. Strong: "## Slope", one sentence, "y = 3x + 2 rises 3 for each step right"; then "## Intercept".
- **Use the real word, or none.** Never make up a stand-in for a real term, like "frame", "wrapper" or "magic line". Use the real name with a one-line meaning ("Java code lives inside a `class`."), or leave the line alone until a lesson needs it. In maths: Weak: "the magic number in front of x". Strong: "the coefficient, the number in front of x".
- **Plain words only.** Leave out plans of the course ("In this course you will", "By the end", "That is the program you will build"), a first line that only says the title again ("Run Your First Java Program" over "This is a whole Java program. It is ready to run."), signposts ("First piece:", "Let's", "Now we"), filler ("precisely", "simply", "powerful"), directions about the screen ("Step through it to see"), and dashes between clauses. In maths: Weak: "In this course you will master linear equations." Strong: "A line's equation tells you its height at every x."
- **Talk to the learner like a tutor beside them.** Text that reads like a definition list sounds cold and is harder to follow. Say what they do and what they will see, to "you", in everyday verbs (show, put, use, change), the way a good teacher says it out loud. In maths: Weak: "A variable is a named quantity whose value can vary." Strong: "x stands for the number of visits, so you can try any number in its place."
- **Start each section with what to do.** A learner can act on "Put the text in double quotes". "Words go inside quotes. Java prints them exactly as written." makes them work out the rule, and repeats what the example already shows. Say what to do, show it, then show what goes wrong without it. Exact text to type or print goes in a code box, never mid-sentence beside a full stop. In maths: Weak: "The coefficient is the number multiplying the variable." Strong: "Multiply the visits by 12 first, then add the 25."
- **Put the reason on the line that causes the result.** The learner needs to know which line, step or label made the answer, so they can do it again on a new case. In maths: Weak: "Use substitution to solve the system." Strong: "Both equations give the cost, so 6 + 2v = 4v. Now there is one equation with one unknown."
- **Use the numbers on the screen, and say what each one means.** A rule in general words is hard to use. The same rule with the case in front of them is easy. In maths: Weak: "The intersection is where both lines meet." Strong: "At three visits, both plans cost $12. The 3 counts visits. The 12 is the price."
- **Name what each step of a worked example does.** When a learner knows what a step is for, they can find it in a problem that looks different. In maths: "Set the two costs equal: 6 + 2v = 4v. Get v alone: 6 = 2v, so v = 3. Find the cost: 4 × 3 = 12."
- **A wrong-answer reply says what the learner did and where to look.** "Try again" tells them nothing. Name the answer they gave, the step that produced it, and where to look, without giving the answer. In maths: Weak: "Check your work." Strong: "12 is the price where the lines meet. The question asks for the visits."
- **Cut what does not teach.** Every sentence should help the learner do the next thing. Leave out welcomes, praise, stories the idea does not need and "let's dive in". Call one thing by one name all the way through.
- **Say what is for later.** If a page has to show something you are not teaching yet, say once, in plain words, that it comes later: "Every Java program needs these lines around it. What they mean comes later." Never ask about it until a lesson has explained it.

## The page kinds

- workspace: The learner reads one new thing and writes a real program that uses it, in an editor with files, output and tests. Main.java runs.
  title, teach (the panel beside the editor), prompt (the task), language: java, files: [{name, code, solution?}], tests: [{run?, gives?, prints?, hint?, hidden?}], why
- read-code: The learner reads code one note at a time.
  title?, body?, language, code, notes: [{on, say, try?: {put, see}}]
- choose-one: The learner picks the one right answer from two to five choices.
  prompt, choices: [{id, label, hint?}], answer, why
- keypad: An answer slot and an on-screen keypad. prompt, sameAs, mistakes?: [{entry, say}], whyRight?
- fill-gaps: The learner fills the gaps in a line of code or a sentence by picking tiles. prompt, text, answers, extra, mistakes?: [{put, say}], why
- put-in-order: The learner puts the items in order. prompt, items, why
- text: The learner reads a short explanation. "body" is markdown: a `## ` heading per idea, `- ` lists, and code in ``` with what it prints.
  title?, body?
Any page may have "before": figures above the question, such as {"figure": {"type": "program", "language": "java", "code": "..."}}.

## A first lesson that works, and why

The first lesson of a good programming course has the learner run code in the first seconds, then names what they did, then checks it on a new case. W3Schools shows a program and its result before it explains a word; freeCodeCamp's very first step is "print Hi there!". Here is one, in Python, with why each page is there.

**1. write-code: do it first.** Prompt: "Press Run. Then make it print this, and run it again:" with `Hello, Sam!` in a code box under it. Starter: `print("Hello, World!")`. Test: it prints `Hello, Sam!`.
Why: they do something before reading a word. Exact text sits in its own code box, so a full stop is not taken as part of it.

**2. text: name what they did.** Title: "Printing Text". Body:
```
## Print Text
Use `print()` to show text on the screen:

    print("Hello, World!")

The output panel will say:

    Hello, World!

## Quotes
Put text in quotes. Without them, Python stops with an error:

    print("This works")
    print(This does not)
```
Why: as on W3Schools, each section opens with what to do in one plain sentence; the example does the rest, so the words never repeat the code. It shows what goes wrong, which sticks better. The title names the idea; no line under it repeats the title.

**3. choose-one: check it on a case they have not seen.** "What does `print("3 + 4")` show?" Choices: `3 + 4`, `7`. The hint on `7`: "The quotes make it text, so Python shows it as it is written."
Why: a question about the example they just read tests memory. A new case tests the idea.

**4. fill-gaps: use it.** "Make the program show Goodbye." `___("Goodbye")`, tiles `print`, `say`, `show`.

**5. text: what Python is, now that they have used it.** Title: "Why Python". It opens on what people make with it, not on a definition:
```
## What People Make With Python
- websites and the servers behind them
- scripts that tidy files and spreadsheets
- data charts and machine learning

## Why Learn It
- it reads almost like English
- one language takes you from small scripts to large programs
```
Why: after a first success, the learner wants to know where this leads. Real uses answer that; "a program is a list of instructions" does not.

**When the language has no small editor.** Only write-code runs code on a normal page, and today it runs JavaScript, TypeScript, Python and HTML. For Java, make the first lesson a workspace of its own: one file that already runs and prints `Hello, World!`, a "teach" of two or three sentences that only says what to press, and the prompt "Run it. Then change it to print `Hello, Java!` and run it again." with one test on that output (a test checks exact output, so name the words to print). The naming comes in the next lesson, which opens like page 2 above.

**The lines around the code.** In Java, the lines around `main` are shown and not explained yet. Say it once, plainly, on those lines: "Every Java program needs these lines around it. What they mean comes later. Your code goes inside main." Never ask about them until they are taught.

**A change to try.** On a read-code note, a "try" shows a button that reads "Try" and the new line. Say what it will do ("Press Try to print something else") and let "see" say what changed.

**Start with Hello World.** A beginner's first program prints `Hello, World!`, as most courses do, so nothing distracts from the new idea. This is a starting point Syntax suggests, not a rule: use another first line when the person asked for one. The course's own story (tickets, a shop, a game) comes in once the basics are there.

## Write this now: lesson 1

Chapter 1 of 5: "Make Java Print". At its end the learner can print words and numbers and say what a program will print.
It covers: print text and numbers.
Nothing is taught yet. Start from what the learner knows: A grade 10 student who has never programmed.
This is the course's first lesson. In its first seconds the learner does something: a ready program that prints a line: they change one word in it, or fill one gap, and see what it prints now. Then name what they did in one short sentence. After that first success, one short text page: what Java is, what people use it for and why it is worth learning, a heading and a short list each. Say nothing about the plan of the course.
This is the chapter's first lesson, so it is usually understand: The learner meets a new idea, explained beside an example they can follow, then uses it. Go as slowly as the idea needs. Explain each new piece before any question uses it, then ask about that piece.
When you send it, say in "taught" what it explained, and in "later" what it showed without explaining. If it finishes the chapter, send "endsChapter": true.

## Then write this: chapter 4, lesson 1

Chapter 4 of 5: "Reuse the Rule". At its end the learner can put the price rule in a method that takes the number of tickets and hands back the total.
It covers: write the rule as a method; test it on both sides of five tickets.
Taught so far: println with text and numbers; quotes; sums without quotes; int variables; = to store; * and -; + to join a label and a number; >= comparisons; if with braces; changing a stored value; testing both sides of a boundary.
Open the chapter with something to do that needs its new idea, using what chapter 3 taught: decide with if whether an order gets 2 off. Name the new idea after they have tried it.
This is the chapter's first lesson, so it is usually understand: The learner meets a new idea, explained beside an example they can follow, then uses it. Go as slowly as the idea needs. Explain each new piece before any question uses it, then ask about that piece.
When you send it, say in "taught" what it explained, and in "later" what it showed without explaining. If it finishes the chapter, send "endsChapter": true.
