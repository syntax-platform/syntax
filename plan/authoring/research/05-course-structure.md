# How strong programs structure a whole course

Read on 30 December 2026, from the programs' own pages.

## The rule they all keep: nothing is asked before it is taught

**W3Schools Java** ([tutorial](https://www.w3schools.com/java/default.asp), [Java Syntax](https://www.w3schools.com/java/java_syntax.asp)). The order is Intro, Get Started, Syntax, Output, Comments, Variables, Data Types, Casting, Operators, Strings, Math, Booleans, If...Else, Switch, While, For, Break/Continue, Arrays, Methods, then Classes. Each idea gets its own page, each chapter ends with a Code Challenge on that chapter only.

The Syntax page explains the first program part by part: the class (about 11 sentences), `main` (6), then `System.out.println` (5, plus a list naming `System`, `out` and `println`). What it is not ready to teach, it says so out loud: "For now, you don't need to understand the keywords" `public`, `static` and `void`, "You will learn about them later in this tutorial." The learner is never asked about those words until the chapter that teaches them.

So every piece of code on screen is in one of three states:
1. **Taught:** explained on this page or an earlier one. A question may ask about it.
2. **Shown, for later:** on screen because the program needs it, named as "you'll learn this later". A question may show it, never ask about it.
3. **Not yet seen:** may not appear at all.

This is the rule T'jae described from learning Java there, and the rule the saved Syntax courses broke: the Java Foundations course asked which `float` declaration was right before explaining the `f` suffix.

**W3Schools Python** ([tutorial](https://www.w3schools.com/python/default.asp), [While Loops](https://www.w3schools.com/python/python_while_loops.asp), [If...Else](https://www.w3schools.com/python/python_if_else.asp)). A page has several short sections, each one idea: one or two sentences, an example of 5 to 9 lines, one sentence after, at most one note on the usual mistake. The page teaches; the exercise comes at the end of the chapter.

## Explanation, then guided practice, then a blank page

**freeCodeCamp** ([new Python certification](https://www.freecodecamp.org/news/freecodecamps-new-python-certification-is-now-live/), [why it changed](https://www.freecodecamp.org/news/freecodecamp-turns-10-major-curriculum-updates)). Every module runs: **Lessons** ("your first exposure to new concepts", each ending with three comprehension questions), **Workshops** (guided step-by-step projects), **Labs** (a blank editor and a test suite, with user stories), a **Review** page listing every concept, and a **Quiz** (18 of 20 to pass). They rebuilt it this way because the old curriculum was "100% focused on building projects" and had "swung too far in the direction of 'learning by doing'". Learners asked for the explanation back.
- Syntax made the same swing: interactive pages first, explanation squeezed. freeCodeCamp's fix is the order Understand, Practise, Apply, Review.

**boot.dev** ([Learn Python](https://www.boot.dev/courses/learn-code-python), [Two Lesson Types](https://www.boot.dev/lessons/3968faa9-bd13-453e-a13e-a135c57e730f), [tutorial hell](https://dev.to/bootdotdev/build-your-first-coding-project-and-avoid-tutorial-hell-ioa)). 15 chapters, 167 lessons, about 30 hours, so about 11 minutes a lesson. Chapters: Introduction, Variables, Functions, Scope, Testing and Debugging, Computing, Comparisons, Loops, Lists, Dictionaries, Sets, Errors, Type Hints, then Practice and Quiz. A lesson is a short explanation and an assignment checked by its tests: either the printed output must match exactly, or a function's return values must. Guided projects come between courses; a personal project from a blank page comes only after the fundamentals, because "at some point, it's time to take the training wheels off".
- A lesson is small: one idea, one assignment. The project is its own thing, after the pieces.
- Testing and debugging is taught early (chapter 5), so later lessons can say "run it and read the error".

## Maths and science

**Brilliant** ([how Brilliant teaches math](https://brilliant.org/resources/choosing-brilliant/how-brilliant-teaches-math/)). Each concept is "one manageable idea". It "begins with the simplest useful case, and increases the complexity as the learner's understanding grows". It often asks a question before the procedure, so the attempt gives the explanation a purpose. Support is high early and drops in practice; practice mixes in spaced review. Each concept ends with a skill check; a unit check covers the unit "plus the earlier material it builds on", and a miss that traces back to an earlier idea sends the learner to review it.
- A question before the procedure is fine when the learner can reason it out from what they already know (a price per visit, two numbers to compare). It is not fine when it needs a rule they have not met.

**Khan Academy** ([unit mastery](https://support.khanacademy.org/hc/articles/115002552631-What-are-Course-and-Unit-Mastery-)). Courses are units of skills. Exercises, quizzes, unit tests and course challenges move each skill through Attempted, Familiar, Proficient, Mastered.
- A course is a list of skills, and every task is evidence for named skills. This is the outcomes list.

**Illustrative Mathematics** ([a typical lesson](https://im.kendallhunt.com/HS/teachers/typical_lesson.html)). Warm-up (5 to 10 minutes), activities ("the heart of the mathematical experience"), lesson synthesis (5 to 10 minutes, consolidating what was learned), cool-down (about 5 minutes, "a brief formative assessment").
- Every lesson ends with a short independent check of that lesson's idea.

**OpenSciEd** ([quick start guide](https://portal.ct.gov/-/media/sde/ct-learning-hub/quickstartguide_openscied_science6to8.pdf)). A unit starts from an anchoring phenomenon, tracks questions on a board, investigates when "students identify gaps in their understanding", and regularly puts the pieces together across lessons. Navigation "enables students to experience the unit as a coherent storyline in which each activity has a purpose."
- For the mirror unit: start from a diagram the learner can see, name its parts, then measure, then predict.

## What this means for Syntax

1. **The central rule is teach before ask.** Syntax keeps a ledger of what each page explained. A question can only ask about what the ledger holds. Code that a program needs but the course has not taught yet must be shown on an explaining page first, as "for later". Syntax checks this, because it is a fact about the pages, not a guess about teaching quality.
2. **A lesson is one idea.** About 10 minutes, a few short explanations each beside an example, then questions on that idea only. Not a fixed page count.
3. **A course climbs from explanation to practice to a blank page.** The lesson types (Understand, Explore, Practise, Apply, Master) say what a lesson is for, so the AI can plan the climb. They are guidance in the brief, not page shapes Syntax enforces.
4. **Every lesson ends with a short check of its own idea**, and later lessons bring earlier ideas back.
5. **A course is a list of outcomes**, and every task is evidence for one of them.
