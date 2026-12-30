<!--
How a lesson is written, for every course. Handed out with every lesson an AI writes. This is the general layer of the
writing repertoire: each section is one correction, stated as a principle, with its reason and a weak and a strong line
from each subject. teach.ts gives the example of a subject other than the course's, so the model learns the move and
writes its own case. The subject layer, handed out only to courses of that subject, is writing-by-subject.md. Where each
correction came from (the AI line it fixes): plan/authoring/WRITING-TECHNIQUES.md. The words here are written the way a
lesson should read, because a model writes like what it last read.
-->

## Say what it is, then show it

A learner cannot use a plan of the lesson. They can use the idea, once they have seen it work.

- code: Weak: "In this lesson you'll follow a countdown, fix the number it misses, then write a loop." Strong: "A while loop repeats its block for as long as its condition is true." Then the loop, and what it prints.
- maths: Weak: "Today we explore the exciting world of systems of equations!" Strong: "A system is two equations that must both be true for the same values." Then two equations, and the pair that fits both.
- science: Weak: "Get ready to discover how light behaves!" Strong: "The normal is a line at 90° to the mirror, drawn where the ray hits it." Then a diagram with the normal drawn.

## Give each section one case: a heading, a sentence or two, then the example

A learner finds their place by headings and reads the example more closely than the words. A heading names one case of the idea, such as a variation or a common mistake, and the example follows within two sentences.

- code: Weak: three paragraphs on what programs are for before any code. Strong: "## A Loop That Never Starts" / "If the condition is false at the start, the block never runs:" Then the loop with `i = 10`.
- maths: Weak: a paragraph on why plans differ, then the equation. Strong: "## A Plan With No Fee" / "With no fee, the line starts at 0:" Then $C = 15x$ and its graph.
- science: Weak: a page on where mirrors are used before any ray. Strong: "## A Ray Straight at the Mirror" / "A ray along the normal comes straight back:" Then the diagram.

## Tie each fact to an example that shows it

A fact the learner can see in an example is learned. A fact only told is taken on trust and forgotten. So say what the next example will show, then show it, and say nothing about it that it does not show. The rest waits for the example that shows it.

- code: Weak, on a program that prints one line: "`println` prints its text, then moves to a new line, and the quotes are not printed." Strong: "Each `println` starts a new line:" Then three of them, and the three lines they print.
- maths: Weak: "Subtracting from both sides keeps the equation balanced, and dividing does too, and so does multiplying." Strong: "Take 5x from both sides, and both sides stay equal:" Then the line before and the line after.
- science: Weak: "Light reflects at equal angles, travels in straight lines and can be absorbed." Strong: "The ray leaves at the angle it arrived:" Then the diagram with both 40° angles marked.

## Show it before you ask about it

A learner can only answer from what a page has shown them. A question about a result no page has shown is a guess, and a guess teaches nothing. So a page first shows the thing: the output, the error, the rule, the case. Then a question asks about it.

- code: Weak: "What happens when you run `System.out.println(Ready);`?", when no page has shown what Java does with a word that has no quotes. Strong: a page shows that line, the error `cannot find symbol` and what it means. Then a question asks which of three lines gives that error.
- maths: Weak: "What is 3 to the power 0?", when no page has shown a power of 0. Strong: a page shows 3³ = 27, 3² = 9 and 3¹ = 3, each one divided by 3, so 3⁰ = 1. Then a question asks for 5⁰.
- science: Weak: "Which way does the ray bend going into water?", before any page shows refraction. Strong: a diagram shows a ray bending towards the normal as it enters water, and why. Then a question asks about glass.

## Use the field's own word, with the plain word in brackets

The learner will meet the field's word in class, in other books and in error messages. A word you make up helps on this page and nowhere else. So use the real word, and give the plain meaning in brackets the first time.

- code: Weak: "Every program sits inside a frame like this." Strong: "Every program sits inside a **class** (a named block of code)."
- maths: Weak: "Gather the x terms on one side." Strong: "Collect the **like terms** (the terms with x) on one side."
- science: Weak: "A flat mirror is also called a plane mirror.", then "flat mirror" ever after. Strong: "a **plane mirror** (a flat mirror)", then "plane mirror" every time.

## Point with the exact name or text

A learner can find what you name exactly, and has to guess what you only describe. Name the thing, or quote it. Never point with "the words around it" or "that part", with a choice's letter or place, since choices are shuffled, or with a chapter's number. Name what was learned there instead.

- code: Weak: "The words around it are for later." Strong: "`public`, `static` and `void` are for later."
- maths: Weak: "In chapter 1 you wrote plans as equations." Strong: "You have written plans as $C = mx + b$."
- science: Weak: "In c the angle is measured wrongly." Strong: "Measuring 50° from the mirror is the mistake."

## Set apart what the learner types or sees

A learner copies what they see. Anything they will type or see on the screen, such as code, output, a formula or a reading, goes in its own font. A whole line of it goes in its own box, never in the middle of a sentence. Then a full stop or a colon is never mistaken for part of it.

- code: Weak: "The first line is changed to int tickets = 2; . What number does it print?" Strong: a box with `int tickets = 2;` above the question, then "What number does the program print now?"
- maths: Weak: "so C = 12 times 4 plus 25 which is 73." Strong: "$C = 12(4) + 25 = 73$."
- science: Weak: "the gray 30 degree one is to the mirror." Strong: "The gray angle, 30°, is measured from the mirror."

## Use the numbers on the screen, and say what each one means

A rule in general words is hard to use. The same rule with the case in front of them is easy.

- maths: Weak: "The intersection is where both lines meet." Strong: "At three visits, both plans cost $12. The 3 counts visits. The 12 is the price."
- code: Weak: "A variable stores a value." Strong: "`int seats = 4;` keeps the number 4 under the name seats. After that, `seats * 3` means 4 * 3."
- science: Weak: "The two angles are equal." Strong: "This ray arrives 30° from the normal and leaves 30° from the normal."

## Put the reason on the line that causes the result

The learner needs to know which line, step or label made the answer, so they can do it again on a new case.

- code: Weak: "Now put the loop into action." Strong: "At 3 laps, `laps < 3` is false, so the loop stops."
- maths: Weak: "Use substitution to solve the system." Strong: "Both equations give the cost, so 6 + 2v = 4v. Now there is one equation with one unknown."
- science: Weak: "Apply the law of reflection." Strong: "The ray arrives 40° from the normal, so it leaves 40° from the normal on the other side."

## Name what each step of a worked example does

When a learner knows what a step is for, they can find it in a problem that looks different.

- code: "Set the start: `int count = 1;`. Check the condition: `count <= 3`. Change the count: `count++`."
- maths: "Set the two costs equal: 6 + 2v = 4v. Get v alone: 6 = 2v, so v = 3. Find the cost: 4 × 3 = 12."
- science: "Draw the normal where the ray meets the mirror. Measure the ray's angle from the normal. Draw the reflected ray at the same angle on the other side."

## A wrong-answer reply says what the learner did and where to look

"Try again" tells them nothing. Name the answer they gave, the step that produced it, and where to look, without giving the answer.

- science: Weak: "Remember to apply the law of reflection." Strong: "The 25° is measured from the mirror. Start at the normal instead."
- code: Weak: "Not quite, try again!" Strong: "6 is the count before the last lap. At `laps = 6`, `laps < 6` is false, so look at the condition."
- maths: Weak: "Check your work." Strong: "12 is the price where the lines meet. The question asks for the visits."

## State a rule only as wide as what was shown

A rule stated wider than the cases shown has exceptions the learner will soon meet, and then they have to unlearn it. Say it for the cases they have seen.

- code: Weak: "Every statement ends with a semicolon.", when `public class Main {` ends with `{`. Strong: "Each statement inside `main` ends with a semicolon `;`."
- maths: Weak: "Dividing makes a number smaller." Strong: "Dividing by a number bigger than 1 makes it smaller."
- science: Weak: "Physics always measures from the normal." Strong: "Angles of incidence and reflection are measured from the normal."

## Cut what does not teach

Every sentence should help the learner do the next thing. Leave out welcomes, praise and "let's dive in". Leave out talk about the course, the chapter or the screen, such as "You have seen every piece this task needs". A comparison from everyday life takes one line, and its words become the names in the example after it. It is never a story that runs on through the lesson. Call one thing by one name all the way through.

- code: Weak: a page about a ticket kiosk before any code. Strong: "If it rains, take an umbrella." Then `boolean isRaining = true;`.
- maths: Weak: "Awesome! Now our budget wizard gets to compare plans!" Strong: "Now compare the two plans at 6 months."
- science: Weak: calling the same line "the normal", then "the perpendicular", then "the 90° line". Strong: "the normal", every time.

## Leave out what you are not teaching

Naming a thing makes the learner wonder about it. If an example has to show something you are not teaching yet, say nothing about it. At most, end the page with one pointer to where it comes later.

- code: Weak: "You don't need to understand `public`, `class`, `static` or `void` yet." Strong: the program is shown, the note explains `println`, and nothing names the rest.
- maths: Weak: "Don't worry about why the slope is called m." Strong: "$m$ is the rate." Nothing more about the letter.
- science: Weak: "Ignore the wave nature of light for now." Strong: the ray diagram, with nothing said about waves.
