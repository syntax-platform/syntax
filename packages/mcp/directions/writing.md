<!--
How a lesson is written, for every course: the general layer of the writing repertoire. Handed out once per chat, with
the first lesson an AI writes. Each section is one correction: the principle, its reason, and a weak and a strong line
from each subject. teach.ts shows the pair from a subject other than the course's, so the model learns the move and
writes its own case. The subject layer is writing-by-subject.md. The order is the order of harm in the AI-written courses
on the branch, because a small model follows the first sections best. Where each came from, how often it was broken,
and how it was tested: plan/authoring/WRITING-TECHNIQUES.md. The countable ones are also checked (packages/course/src/
wording.ts), as notes on a saved lesson. The words here are written the way a lesson should read, because a model writes
like what it last read.
-->

## Show it before you ask about it

A learner can only answer from what a page has shown them. A question about a result no page has shown is a guess, and a guess teaches nothing. So a page first shows the thing: the output, the error, the rule, the case. Then a question asks about it.

- code: Weak: "What happens when you run `System.out.println(Ready);`?", when no page has shown what Java does with a word that has no quotes. Strong: a page shows that line, the error `cannot find symbol` and what it means. Then a question asks which of three lines gives that error.
- maths: Weak: "What is 3 to the power 0?", when no page has shown a power of 0. Strong: a page shows 3³ = 27, 3² = 9 and 3¹ = 3, each one divided by 3, so 3⁰ = 1. Then a question asks for 5⁰.
- science: Weak: "Which way does the ray bend going into water?", before any page shows refraction. Strong: a diagram shows a ray bending towards the normal as it enters water, and why. Then a question asks about glass.

## Tie each fact to an example that shows it

A fact the learner can see in an example is learned. A fact only told is taken on trust and forgotten. So say what the next example will show, then show it, and say nothing about it that it does not show. The rest waits for the example that shows it.

- code: Weak, on a program that prints one line: "`println` prints its text, then moves to a new line, and the quotes are not printed." Strong: "Each `println` starts a new line:" Then three of them, and the three lines they print.
- maths: Weak: "Subtracting from both sides keeps the equation balanced, and dividing does too, and so does multiplying." Strong: "Take $5x$ from both sides, and both sides stay equal:" Then the line before and the line after.
- science: Weak: "Light reflects at equal angles, travels in straight lines and can be absorbed." Strong: "The ray leaves at the angle it arrived:" Then the diagram with both 40° angles marked.

## Give each part of a page a heading, a sentence, then the example

A learner finds their place by headings and reads the example more closely than the words. A heading names one case of the idea, such as a variation or a common mistake. A sentence says what it is or what the example will show. The example follows at once.

- code: Weak: three paragraphs on what programs are for before any code. Strong: "## A Loop That Never Starts" / "If the condition is false at the start, the block never runs:" Then the loop with `i = 10`.
- maths: Weak: a paragraph on why plans differ, then the equation. Strong: "## A Plan With No Fee" / "With no fee, the line starts at 0:" Then $C = 15x$ and its graph.
- science: Weak: a page on where mirrors are used before any ray. Strong: "## A Ray Straight at the Mirror" / "A ray along the normal comes straight back:" Then the diagram.

## Point with the exact name or text

A learner can find what you name exactly, and has to guess what you only describe. Name the thing, or quote it. Never point with "the words around it" or "that part", with a choice's letter or order ("the first two"), since choices are shuffled, or with a chapter's number. Name what was learned there instead.

- code: Weak: "The first and third are complete statements." Strong: "`int seats = 4;` and `seats = 5;` are complete statements."
- maths: Weak: "In chapter 1 you wrote plans as equations." Strong: "You have written plans as $C = mx + b$."
- science: Weak: "The words around the angle are for later." Strong: "The 30° is the angle of incidence."

## Use the field's own word, with the plain word in brackets

The learner will meet the field's word in class, in other books and in error messages. A word you make up helps on this page and nowhere else. So use the real word, and give the plain meaning in brackets the first time.

- code: Weak: "Every program sits inside a frame like this." Strong: "Every program sits inside a **class** (a named block of code)."
- maths: Weak: "Gather the x terms on one side." Strong: "Collect the **like terms** (the terms with x) on one side."
- science: Weak: "A flat mirror is also called a plane mirror.", then "flat mirror" ever after. Strong: "a **plane mirror** (a flat mirror)", then "plane mirror" every time.

## Explain with the case on the page

A rule in general words is hard to use. The same rule told with the numbers in front of them, and the line or step that made the result, is easy to use again. This holds for an explanation and for the reason after an answer.

- code: Weak: "println prints whatever is in the quotes, so the output changed too." Strong: "The quotes now hold `Tickets on sale today`, so that is the line it prints."
- maths: Weak: "The intersection is where both lines meet." Strong: "At 3 visits both plans cost $\$12$. The 3 counts visits. The 12 is the price."
- science: Weak: "The two angles are equal." Strong: "This ray arrives 30° from the normal, so it leaves 30° from the normal on the other side."

## Set apart what the learner types or sees

A learner copies what they see. Anything they will type or see when it runs, such as code, output, a formula or a reading, goes in its own font, in a sentence, a choice or a hint. A whole line of it goes in a box of its own, never in the middle of a sentence, where a full stop or a colon looks like part of it.

- code: Weak: "The first line is changed to int tickets = 2; . What does it print?" Strong: a box with `int tickets = 2;` above the question, then "What does the program print now?"
- maths: Weak: "so C = 12 times 4 plus 25 which is 73." Strong: "$C = 12(4) + 25 = 73$."
- science: Weak: "the reading was 30 degrees on the protractor." Strong: "The protractor reads 30°."

## Say the rule beside the mistake it prevents

A learner who meets the usual mistake next to the rule remembers which is which. Name the mistake in the same sentence, as the thing not to do.

- code: Weak: "`=` stores a value." Strong: "`=` stores a value. It does not compare: that is `==`."
- maths: Weak: "Subtract $5x$." Strong: "Subtract $5x$ from both sides, not only the left."
- science: Weak: "Measure the angle of incidence." Strong: "Measure the angle of incidence from the normal, not from the mirror."

## State a rule only as wide as what was shown

A rule stated wider than the cases shown has exceptions the learner will soon meet, and then they have to unlearn it. Say it for the cases they have seen.

- code: Weak: "Every statement ends with a semicolon.", when `public class Main {` ends with `{`. Strong: "Each statement inside `main` ends with a semicolon `;`."
- maths: Weak: "Dividing makes a number smaller." Strong: "Dividing by a number bigger than 1 makes it smaller."
- science: Weak: "Physics always measures from the normal." Strong: "Angles of incidence and reflection are measured from the normal."

## Name what each step of a worked example does

When a learner knows what a step is for, they can find it in a problem that looks different.

- code: "Set the start: `int count = 1;`. Check the condition: `count <= 3`. Change the count: `count++`."
- maths: "Set the two costs equal: $6 + 2v = 4v$. Get $v$ alone: $6 = 2v$, so $v = 3$. Find the cost: $4 \times 3 = 12$."
- science: "Draw the normal where the ray meets the mirror. Measure the ray's angle from the normal. Draw the reflected ray at the same angle on the other side."

## A wrong-answer reply says what the learner did and where to look

"Try again" tells them nothing. Name the answer they gave, the step that produced it, and where to look, without giving the answer.

- code: Weak: "Not quite, try again!" Strong: "6 is the count before the last lap. At `laps = 6`, `laps < 6` is false, so look at the condition."
- maths: Weak: "Check your work." Strong: "12 is the price where the lines meet. The question asks for the visits."
- science: Weak: "Remember to apply the law of reflection." Strong: "The 25° is measured from the mirror. Start at the normal instead."

## Leave out what you are not teaching

Naming a thing makes the learner wonder about it. If an example has to show something you are not teaching yet, say nothing about it, or one sentence the first time it appears that names none of it: "Every program needs these lines around your code. Their meaning comes later." Never list the parts you are not explaining.

- code: Weak: "You don't need to understand `public`, `class`, `static` or `void` yet." Strong: the program is shown, the note explains `println`, and the lines around it go unnamed.
- maths: Weak: "Don't worry about why the slope is called m." Strong: "$m$ is the rate." Nothing more about the letter.
- science: Weak: "Ignore the wave nature of light for now." Strong: the ray diagram, with nothing said about waves.

## Cut what does not teach

Every sentence should help the learner do the next thing. Leave out welcomes, praise and "let's dive in". Leave out talk about the course, the chapter or the screen: say what the program or the idea does, not where it shows. A comparison from everyday life takes one line, and its words become the names in the example after it. Call one thing by one name all the way through.

- code: Weak: "What appears on the screen?" Strong: "What does the program print?" Weak: a page about a ticket kiosk before any code. Strong: "If it rains, take an umbrella." Then `boolean isRaining = true;`.
- maths: Weak: "Awesome! Now our budget wizard gets to compare plans!" Strong: "Now compare the two plans at 6 months."
- science: Weak: calling the same line "the normal", then "the perpendicular", then "the 90° line". Strong: "the normal", every time.
