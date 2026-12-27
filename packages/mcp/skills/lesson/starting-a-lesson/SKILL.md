---
name: starting-a-lesson
description: Open a course with what the subject is and what it will teach, then start each later lesson with a try. Use for every lesson.
metadata:
  given: write
---

# Starting a lesson

Lesson 1 is the opening. Page 1: what this subject is, beside the smallest example. Page 2: what this course will teach, in sentences, not a list. Then one small try. A later lesson opens on a try, not a text page. On code they may press each line first. Page 1 does not use a new word. A program the question asks about goes above it. The question never holds a fence. No welcome, and no selling. Do not copy a finished first lesson.

## Bad and good

**The page to study.** The start of W3Schools' Java tutorial (w3schools.com/java/java_intro.asp):

> **What is Java?**
>
> Java is a popular and powerful programming language, created in 1995.
>
> It is owned by Oracle, and more than 3 billion devices run Java.

Then: "Java is often used in everyday programming tasks, like saying hello to a user:" and a five-line program. On the opening lesson, take the question and a full page in your own words. Leave "popular and powerful", the history, and any list of why to learn it.

**Good, as the opening of a Syntax course.** Page 1 asks what this subject is and answers in a full page, with the smallest example. Page 2 says what this course will teach, in sentences. Then they try. Write those pages for the subject in front of you.

**Good, in a later Syntax lesson, in our own words.** The first page of a later lesson is a try. The program stands above the question:

```json
{
  "kind": "choose-one",
  "before": [{ "type": "code", "language": "java", "code": "String name = \"John\";\nSystem.out.println(\"Hello \" + name);" }],
  "prompt": "Java is a language for writing programs. This one says hello to John. What does it print?",
  "why": "The name holds John. The print joins Hello, a space, and that name, so it prints Hello John.",
  "choices": [
    { "label": "Hello John", "right": true },
    { "label": "Hello name", "hint": "name is where John is kept. The print uses what is kept there, not the word name." },
    { "label": "John", "hint": "The print starts with Hello, then a space, then the name." }
  ]
}
```

**The page to study.** W3Schools' while loop says what the loop does, then shows the example. Each sentence says what comes next.

**Good, in a Syntax lesson, in our own words.** The first page of a loops lesson is a try. It says "A `while` loop runs the same lines again and again, as long as a test is true. This one counts down from 3." The countdown stands above the question, and the question asks what it prints.

**Bad.** From a Java course Claude made in Syntax: "Loops repeat a block of code. They save time, reduce errors and make code more readable." Nearly W3Schools' words, the wrong ones: it kept the selling line and dropped the example. Copying the words does not copy the quality. The order does.

**Bad.** From a Java course ChatGPT made in Syntax, the first page of the loops lesson: "A loop repeats a block of code. Without loops, printing many numbers or checking every item would require repeated statements. A loop needs a stopping condition. Common bugs include..." Six ideas in 75 words, and no loop to look at.

**Bad.** From a Java course Gemini made in Syntax, the first page of a lesson: "Fix `dropRate` so dividing `drops` (`7`) by `tries` (`2`) keeps the `.5`..." A task, and not one word about what dividing does in Java.

**Good, in maths.** The same shape: "A percentage is a number out of every 100. A shop takes 30% off a £100 coat. How much comes off?"

## The first sentence

| It is | W3Schools says | A sentence of ours in the same shape |
| --- | --- | --- |
| something that keeps a value | "Variables are containers for storing data values." | A list keeps many values under one name. |
| something that does a job | "A method is a block of code which only runs when it is called." | A `for` loop runs the same lines a set number of times. |
| one of two ways | "When you know exactly how many times you want to loop through a block of code, use the for loop instead of a while loop" | When lines should run until something changes, use a `while` loop. |
| a maths idea | | A percentage is a number out of every 100. |
| a rule | | In every triangle, the three angles add up to 180°. |

- Write your own sentence in this shape. Never copy W3Schools' sentences into a course.
- About a dozen words. One idea, and the name of it. If their sentence is longer, keep ours short.
- It has to be true and usable. "A variable is an important part of programming" is true and says nothing they can use.
- It uses only words they know. If it needs a new one, it is the wrong sentence (`explaining-new-words`).

## The example beside it

- The smallest one that shows the whole idea: three or four lines of code, or one shop, one price, one discount.
- Say in a few words what this example does before they look: "This one counts down from 3." They know what to watch for.
- Put the program above the question, as a code figure. A fence in the question is drawn as the marks themselves.
- Then something to do with it straight away. Reading it is not enough.

For code, the first page is often a `read-code`: the sentence and what the example does in `body`, a note on each line, and one `try` that changes a line so they see what it does.

```json
{
  "kind": "read-code",
  "title": "Repeating Code",
  "body": "A `for` loop runs the same lines a set number of times. This one says hello three times.",
  "language": "python",
  "code": "for i in range(3):\n    print(\"Hello\")\nprint(\"Done\")",
  "notes": [
    { "on": "for i in range(3):", "say": "`range(3)` counts 0, 1 and 2, so the loop has three turns.", "try": { "put": "for i in range(5):", "see": "Now there are five turns, so Hello prints five times." } },
    { "on": "print(\"Hello\")", "say": "This line is pushed in under `for`, so it runs once on every turn." },
    { "on": "print(\"Done\")", "say": "This line is not pushed in, so it runs once, after the last turn." }
  ]
}
```

For maths, the sentence leads the first question:

```json
{
  "kind": "choose-one",
  "prompt": "A percentage is a number out of every 100. A shop takes 30% off a £100 coat. How much comes off?",
  "why": "30% means 30 out of every 100. The coat costs exactly 100 pounds, so 30 of them come off: £30.",
  "choices": [
    { "label": "£30", "right": true },
    { "label": "£70", "hint": "£70 is what is left to pay. The question asks how much comes off." },
    { "label": "£3", "hint": "That would be 3 out of every 100, which is 3%." }
  ]
}
```

## The second and third page

Stay with the same example and change one thing each time: five turns in place of three, or 30% of £50 in place of £100. Each page says in its first words what changed. Then the text page explains why it came out that way (`writing-explanations`). A later lesson does not open on a text page.

## For a young child, or a method with several steps

Show it done once before they do anything (`showing-a-worked-example`), and ask them to predict on the second page instead.
