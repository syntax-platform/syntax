---
name: structuring-a-course
description: Decide which lessons a course has, and in what order. Use when planning or adding to a course.
metadata:
  given: plan
---

# Structuring a course

Work back from the goal: what must they do just before it, and before that, until you reach what they can already do. Those steps are the lessons: **5 lessons** unless they asked for another number, each one new thing that needs the one before. The last lesson teaches nothing new: they reach the goal alone.

## Bad and good

**Bad.** From a Java course Claude made in Syntax: "follows the W3Schools Java tutorial page by page", 27 lessons from "Getting Started with Java" to "Exceptions". It is a contents page. No lesson needs the one before it, and nothing is built.

**Bad.** From a Java course Gemini made in Syntax: 17 lessons, and every one is a single page where they write a program. Nothing is tried before it is explained, and no lesson has a question to catch a mistake.

**Good.** Five lessons towards a quiz: printing, asking a question, checking the answer, keeping score, then the whole quiz alone. Take one out and the next one breaks.

## A whole plan

The goal is to find the mistake on a receipt with two discounts.

```json
{
  "subject": "maths",
  "topic": "percentages",
  "level": "middle-school",
  "learner": "knows fractions, and gets lost when a price changes twice",
  "name": "Discounts and Percentages",
  "goal": "find the mistake on a receipt with two discounts",
  "lessons": [
    {
      "name": "Percentages of a Price",
      "can": "find 30% of a price from 10% of it",
      "by": "take-hold: colour parts of a bar of 10 until 30% is coloured",
      "asks": "Why is 30% the same as three parts out of ten?",
      "teach": "Per cent means out of every hundred. A tenth of a hundred is 10, so three tenths are 30.",
      "trap": "reads 30% as 30, and answers £30 for 30% of £50",
      "words": [{ "word": "per cent", "means": "out of every hundred" }]
    },
    {
      "name": "Sale Prices",
      "can": "work out a price after a discount",
      "by": "change-and-see: change the discount until a £50 shirt costs £40",
      "asks": "Why does 20% off leave 80% of the price?",
      "teach": "The whole price is 100%. If 20% of it goes, 80% is left, and that is what you pay.",
      "trap": "stops at the discount, and answers £10 in place of £40",
      "words": [{ "word": "discount", "means": "the part of the price you don't pay" }]
    },
    {
      "name": "Raising and Lowering Prices",
      "can": "say what a price is after it goes down and up",
      "by": "change-and-see: take 20% off £100 and find the rise that brings it back",
      "asks": "Why doesn't adding 20% bring back the 20% that was taken off?",
      "teach": "The rise is 20% of £80, because £80 is the price now. That is less than 20% of £100.",
      "trap": "thinks the two changes cancel, and answers £100 in place of £96",
      "words": []
    },
    {
      "name": "Finding the Original Price",
      "can": "find the old price from the sale price",
      "by": "keypad: find the old price of a £40 shirt from what 10% of it is",
      "asks": "Why can't you just add 20% to the sale price?",
      "teach": "The discount was 20% of the old price, and you only have the new one. £40 is 80% of the old price.",
      "trap": "adds 20% to £40, and answers £48 in place of £50",
      "words": []
    },
    {
      "name": "Two Discounts in a Row",
      "can": "find the mistake on a receipt with two discounts",
      "by": "keypad: work out 20% off and then 10% off, and compare it with the receipt",
      "asks": "Why is 20% off and then 10% off not 30% off?",
      "teach": "The second discount is taken from a price that is already lower, so it takes off less.",
      "trap": "adds the discounts, and answers £70 in place of £72",
      "words": []
    }
  ]
}
```

Each lesson starts from a problem the one before leaves open. After lesson 2 they can lower a price, so lesson 3 raises it again, and the answer surprises them. Lesson 4 goes backwards. Lesson 5 needs all of it.

## A plan that doesn't work

1. Introduction to Percentages
2. Percentages and Fractions
3. Percentages and Decimals
4. Discounts, Tax and Interest
5. Review

This is the contents page of a textbook. Lessons 2 and 3 could swap places, so neither prepares for the next. Lesson 4 teaches three things. They use a percentage for something real only near the end, and lesson 5 has no goal of its own.

## What each field is for

- `can`: what they do by the end of this lesson, as a verb you could watch.
- `by`: the lesson type of the main page, then what they do on it. Choose one where the learner makes the idea happen (`choosing-lesson-types`).
- `asks`: the question the lesson answers. The learner should be wondering it by page 3.
- `teach`: the answer to `asks`, as you will say it on the text page.
- `trap`: the mistake the lesson is built to catch (`predicting-learner-mistakes`).
- `words`: each new word and what it means (`explaining-new-words`).

## Check it

- Take out one lesson. If the next one still works, the lesson isn't needed or is in the wrong place.
- Look at what is new in each lesson. If there are two things, make two lessons.
- What the person asked about comes in lesson 1 or 2, not at the end.
- In maths, at least half the lessons have a main page where something moves: `take-hold`, `plot`, `change-and-see` or `solve-clues`. Syntax refuses the plan otherwise.
- Each lesson after the first brings back something from an earlier one (`bringing-back-earlier-lessons`).
