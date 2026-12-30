# Chapters: how programs group lessons under a bigger idea

Read on 30 December 2026.

## Duolingo

- **A course is units, each built around a goal.** "Each Duolingo course is made up of units that focus on communication goals", covering "the vocabulary and grammar needed for that goal". Unit headers say what you will do, "get directions", not "City 3" ([Duolingo 101](https://blog.duolingo.com/duolingo-101-how-to-learn-a-language-on-duolingo), [new home screen](https://blog.duolingo.com/new-duolingo-home-screen-design)).
- **Each unit has a guidebook**: the tips and explanations for the unit, at the top of the unit, open to review at any time ([new home screen](https://blog.duolingo.com/new-duolingo-home-screen-design)).
- **Inside a unit:** "just a few vocabulary and grammar topics in bite-sized lessons". "Units begin with easier exercise types, and they get a bit more challenging as you progress." A new word is first recognised, "and eventually you'll be typing it out yourself" ([Duolingo 101](https://blog.duolingo.com/duolingo-101-how-to-learn-a-language-on-duolingo)).
- **Review is mixed in:** each unit has lessons "that cover previously introduced concepts you need to review", and personal practice lessons built from the learner's own mistakes.
- **A unit ends on a challenge for the whole unit** (Legendary).
- **Units should not run long.** Learners found long units "repetitive and abstract", so intermediate units became mini units of about eight nodes that use the new words "right away" in stories and conversations ([mini units](https://blog.duolingo.com/intermediate-mini-units)).

## W3Schools

- Java chapters in order: Syntax, Output, Comments, Variables, Data Types, Casting, Operators, Strings, Math, Booleans, If...Else, Switch, While Loop, For Loop, Break/Continue, Arrays, Methods, Classes ([Java tutorial](https://www.w3schools.com/java/default.asp)).
- A chapter is several short pages on one bigger idea (If...Else holds if, else, else if, short hand, nested, logical operators, real-life examples) and ends with its own Code Challenge.
- Exercises are grouped by chapter, and "the answer can be found in the corresponding tutorial chapter" ([exercises](https://www.w3schools.com/java/java_exercises.asp)).

## Illustrative Mathematics and the textbook

- An IM unit has sections, each a bigger idea (Writing and Modeling with Equations; Manipulating Equations; Systems of Linear Equations in Two Variables), with several lessons each ([Algebra 1 Unit 2](https://im.kendallhunt.com/HS/teachers/1/2/index.html)).
- The Grade 10 text's chapter on light has sections (properties of light, reflection, images in plane mirrors), each ending with review questions ([section 10.2](https://learningcentre.nelson.com/teacher/9780070722224/olc2/dl/699370/ONS10_se_Ch10_sec10_2_page411to418.pdf)).

## What a chapter is for

1. **It gives the learner the bigger idea.** A heading that says what they will be able to do, and a short introduction they can reopen, like Duolingo's guidebook. A flat list of lessons hides it.
2. **It is the unit of planning.** Programs plan the chapters of a course first and the lessons inside each as they write it. The number of lessons in a chapter comes from its idea, not a rule.
3. **It climbs.** Easy first, harder later, ending on a challenge for the whole chapter.
4. **It brings earlier chapters back** in its practice.
5. **It stays short enough to feel like progress.**

## What Syntax has today

A course is a flat list of lessons (`packages/course/src/doc.ts`). The AI's plan has `units`, but only as strings for the AI's working paper: the learner never sees them, and a unit is only a reminder of what to plan next. So the design adds chapters to the course itself, with their introductions shown in the app, while progress stays per lesson.
