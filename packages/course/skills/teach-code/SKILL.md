---
name: teach-code
description: Teach programming in a Syntax course, in any language, including those Syntax cannot run. Use when a lesson has code in it.
---

# Teach code

The learner should read, predict, mend and build real code from the first lesson. Being told about code is not learning it.

## The order

- Go in the order of the best known beginner tutorial for the language (W3Schools, or the language's own). If you can open web pages, read the page for each lesson before you write it: take its order and its facts, never its sentences.
- Print something, then variables, types, operators, text, decisions, loops, lists, functions. Objects only after all of those.
- One tutorial page is one lesson, and a long one is two. History of the language, installing, and "why learn it" are not lessons.
- At most three things of one sort in a lesson: whole numbers and text first, true or false when decisions need it.
- A line the language demands before it can be explained, such as Java's `public static void main`, is left out of the code you show. Say so once, in the first lesson: "A whole program has a few more lines round these. You will meet them at the end." Then keep that promise: the last lesson shows the whole file and says what each of those lines is for.

## A lesson

1. Show two to six lines that do something real, and say in plain words what each new part does.
2. Predict: the code again with a new value, "What does this print?"
3. The next small piece, shown and explained, then used.
4. Mend: the mistake beginners make, "Which line stops this?" or "What prints instead?"
5. Build, at least twice a lesson: the learner makes the code. fill-gaps for the parts of a line (leave out exactly what this lesson taught), put-in-order for whole lines, write-code for JavaScript and TypeScript (it runs only those two).

**One program grows.** Choose something small and real when you plan, such as a shop till or a quiz with a score. Each lesson adds the line or two it teaches, and the learner fills them in. The last lesson is the whole program, built by the learner from what they know.

Use names a person would (`price`, `playerName`), from the program that grows.

## Get right

- Every question about code has that code on its own page, in `before`: `{ "figure": { "type": "code", "language": "java", "code": "..." } }`.
- Run each program in your head, line by line, before you say what it prints. Watch whole-number division, off by one, spaces inside text, and `print` against `println`.
- A number the code works out is a keypad page: nothing to guess from.
- The wrong choices are what someone misreading the code would say: the quotes included, the old value, one round too many.
- Show a new word next to the thing it names, once: "`score` is a variable: a name for a value you can change."
- Never send the learner to a terminal, an editor or a download in place of a page.
