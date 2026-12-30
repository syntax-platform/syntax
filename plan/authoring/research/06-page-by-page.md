# Real material, page by page

Read on 30 December 2026. For each program: what each page teaches, in what order, how much is explained before the first question, and whether questions use only what was shown.

## Programming: W3Schools Java, from the start through loops

| Page | Teaches | Explained before anything is asked | Asks |
| --- | --- | --- | --- |
| [Intro](https://www.w3schools.com/java/java_intro.asp) | what Java is and is used for; one whole example program | about 8 sentences and two lists; the program is shown, not explained | nothing; "Try it Yourself" runs it |
| [Syntax](https://www.w3schools.com/java/java_syntax.asp) | the same program, part by part: the class (about 11 sentences), `main` (6), `System.out.println` (5, plus a list naming `System`, `out`, `println`) | everything on screen, except `public static void`, which it defers: "For now, you don't need to understand the keywords", "You will learn about them later" | nothing |
| [Output](https://www.w3schools.com/java/java_output.asp) | `println` makes a new line (3 sentences, 2 examples); text needs double quotes (2, 1); `print` has no new line (4, 1) | each idea in a section of 2 to 4 sentences with its example | nothing on the page |
| [Variables](https://www.w3schools.com/java/java_variables.asp) | a variable holds a value; `type name = value;`; reassigning; `final` | about 16 sentences in four sections | nothing on the page |
| [If...Else](https://www.w3schools.com/java/java_conditions.asp) | a condition is true or false; the six comparisons; `if`; using a boolean; braces | 1 to 5 sentences per section, 10 examples with their output | nothing on the page |
| [While Loop](https://www.w3schools.com/java/java_while_loop.asp) | repeat while true; the counter must change; a loop that never runs | about 13 sentences, 3 examples, 2 notes | nothing on the page |
| [Exercises](https://www.w3schools.com/java/java_exercises.asp) | multiple choice and fill in the blank, grouped by chapter (Syntax 7, Output 5, Variables 6, If 6...) | "The answer can be found in the corresponding tutorial chapter." | only that chapter |

What it does:
- **One idea per section, each with its example and output.** Sections are 1 to 5 sentences. A page holds 3 to 6 sections.
- **Later pages lean on earlier ones and do not re-explain them.** If...Else uses variables and `println` freely, because earlier pages taught them.
- **What it cannot teach yet, it names.** `public static void` is "for later".
- **Questions come after the teaching, about that chapter only.**
- **It slips too:** the Variables page shows `5.99f` and never explains the `f`. No question asks about it there. Syntax's saved Java course did ask about it, which is the difference between a slip and a broken question.

## Programming track design: Exercism Java

[Track config](https://raw.githubusercontent.com/exercism/java/main/config.json). Every concept exercise lists the concepts it teaches (`concepts`) and the ones it needs (`prerequisites`): Lasagna teaches basics; Annalyn's Infiltration teaches booleans and needs basics; Cars, Assemble! teaches if-else and numbers and needs booleans; Bird Watcher teaches arrays and loops and needs if-else. Practice exercises list only prerequisites: Leap needs booleans and numbers.
- This is the ledger, in a real product: each step declares what it teaches and what it needs, and a later step may only need what earlier steps taught.

## Maths: Illustrative Mathematics Algebra 1, Unit 2

[Unit](https://im.kendallhunt.com/HS/teachers/1/2/index.html): writing equations to model (lessons 1 to 5), equivalent equations and rewriting (6, 7), **which variable to solve for (8, 9)**, connecting equations to graphs (10, 11), then systems: writing and graphing (12), **substitution (13)**, elimination (14 to 16), what the solutions mean (17).

- Substitution comes only after the class has spent two lessons solving one equation for a chosen variable. That skill is the step a beginner would miss; IM teaches it first.

[Lesson 12](https://im.kendallhunt.com/HS/students/1/2/12/index.html) explains the intersection with real numbers: thread at $0.04 and $0.07 a yard, 240 yards, a $15 budget; the graphs meet at (60, 180), "60 yards of silver thread and 180 yards of gold thread", checked by putting both numbers back into both equations. "The solution to a system of equations is a pair of values that makes all of the equations in the system true."

[Lesson 13](https://im.kendallhunt.com/HS/students/1/2/13/index.html) asks first and names the method after: four systems to match to a graph, then to solve, then four more where one equation is already solved for a variable ("y + 4 = x"). Substitution is named and worked only in the summary: "we can substitute the expression 71 − 3p in the place of q".
- This is problem first, and it still keeps the rule: every question is solvable with what lessons 1 to 12 taught. The new method is the name for what the learner just did.

## Science: Ontario Grade 10 textbook, section 10.2 reflection

[Student pages 411 to 418](https://learningcentre.nelson.com/teacher/9780070722224/olc2/dl/699370/ONS10_se_Ch10_sec10_2_page411to418.pdf):
1. A ray: "a straight line with an arrowhead that shows the direction in which light waves are travelling."
2. The normal: "a line that is perpendicular to a surface where a ray of light meets the surface."
3. Angle of incidence and angle of reflection, each "between the ... ray and the normal".
4. The law: "The angle of reflection, ∠r, is equal to the angle of incidence, ∠i."
5. Five numbered steps for drawing a ray diagram: incident ray, normal with a protractor, measure, mirror the angle, label.
6. Only then a check: a 45° ray diagram. Then plane mirror images.

- The order is name the parts, define every angle from the normal, state the law, give the drawing steps, then ask.
- Even this textbook slips: one review question needs a diagram and a construction the section never shows. The pilot's other trap (an angle given to the mirror surface) is never set as a worked example, which is exactly where the pilot learner gets stuck.

## Not read

Khan Academy and boot.dev lesson pages need a signed-in browser to show their content; only their outlines and help pages were readable. Exercism stands in for the programming track design, Illustrative Mathematics for a maths unit.

## Rules this gives Syntax

1. **A lesson teaches one or two ideas, each in its own short section with an example**, like a W3Schools section: a few sentences, the example, the reason on the line that causes the result.
2. **A question needs only what is taught.** It may come before the explanation (IM lesson 13) only when earlier lessons already give the learner everything they need to answer it.
3. **Every piece of code or notation on screen is taught, or named as "for later".**
4. **The skill a beginner would miss gets its own lesson first** (IM's "which variable to solve for" before substitution; the normal before the law of reflection).
5. **Worked examples use real numbers that are checked on the page** (IM: put 60 and 180 back into both equations).
6. **A procedure is taught as numbered steps** (the textbook's five steps for a ray diagram), then practised.
7. **Questions come after the teaching, on that lesson's ideas, and later lessons reuse earlier ideas without re-explaining.**
