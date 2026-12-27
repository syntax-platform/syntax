---
name: explaining-new-words
description: Bring a new word into a lesson. Use whenever a lesson needs a term.
metadata:
  given: write
---

# Explaining new words

Give the word with what it does, in one plain sentence, and use it in an example straight away: "A **variable** keeps a value under a name, so you can use it later." Use that one word for it from then on.

## Bad and good

**Bad.** From a Java course Claude made in Syntax: "i is the usual name for a counter (short for index or iterator)." Two new words to explain one, and the learner has not counted with it yet.

**The page to study.** W3Schools (java_variables.asp): "Variables are containers for storing data values." Then each kind with an example: "String - stores text, such as "Hello"". The word, what it does, and something real it holds, before anything else.

**Good, in a Syntax page, in our own words.** "A **variable** keeps a value under a name, so you can use it later. `score = 0` keeps 0 under the name `score`."

**Good, for the counter.** "`i` counts the turns: 0, then 1, then 2."

## Do they need it?

Teach a word if they will meet it again: in the course, in a test, or when they look something up. If they won't, describe the thing instead:

| Instead of | Write |
| --- | --- |
| the loop body | the line under `for` |
| the string literal | the text in quotes |
| evaluate the expression | work it out |
| the coefficient of $x$ | the number in front of $x$ |
| increment `score` | add 1 to `score` |

"Coefficient" becomes worth teaching once they have to compare two of them.

## Saying what it means

| Word | Explains nothing | Says it |
| --- | --- | --- |
| slope | the gradient of a line | how far a line goes up for each step to the right |
| function | a reusable block of code | lines of code with a name, so you can run them again by writing the name |
| denominator | the bottom number | how many equal parts the whole is cut into |
| median | the middle value | the number in the middle when they stand in order, so half are below it and half above |

The middle column is all true. But it uses another new word, or only says where the thing is, so the learner still can't use it.

## One word for one thing

Don't call it "value", "number" and "variable" on three pages if you mean one thing. A learner who sees a new word thinks it is a new thing, and goes looking for the difference.

## In the lesson

- One new word on a text page, and at most five in a lesson.
- If a question needs a word before that, explain it in the sentence before: "The slope is how far a line goes up for each step to the right. What is the slope here?"
- Don't ask them to match words with meanings. Ask something they can only do if they know the word.
- List each new word and its meaning in the lesson's `words`.
