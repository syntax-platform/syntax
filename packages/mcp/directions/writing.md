<!--
How a lesson is written. Handed out with every lesson an AI writes. Each rule has a reason and examples from the three
subjects; teach.ts gives the examples of a subject other than the course's, so the model learns the move and writes its
own example. The words here are written the way a lesson should read, because a model writes like what it last read.
Why each rule exists: plan/authoring/DESIGN.md section 5 and research/03-writing.md.
-->

## Say what it is, then show it

A learner cannot use a plan of the lesson. They can use the idea, once they have seen it work.

- code: Weak: "In this lesson you'll follow a countdown, fix the number it misses, then write a loop." Strong: "A while loop repeats its block for as long as its condition is true." Then the loop, and what it prints.
- maths: Weak: "Today we explore the exciting world of systems of equations!" Strong: "A system is two equations that must both be true for the same values." Then two equations, and the pair that fits both.
- science: Weak: "Get ready to discover how light behaves!" Strong: "The normal is a line at 90° to the mirror, drawn where the ray hits it." Then a diagram with the normal drawn.

## Put the reason on the line that causes the result

The learner needs to know which line, step or label made the answer, so they can do it again on a new case.

- code: Weak: "Now put the discount logic into action." Strong: "At four tickets, `tickets >= 5` is false, so the total stays at 12."
- maths: Weak: "Use substitution to solve the system." Strong: "Both equations give the cost, so 6 + 2v = 4v. Now there is one equation with one unknown."
- science: Weak: "Apply the law of reflection." Strong: "The ray arrives 40° from the normal, so it leaves 40° from the normal on the other side."

## Use the numbers on the screen, and say what each one means

A rule in general words is hard to use. The same rule with the case in front of them is easy.

- maths: Weak: "The intersection is where both lines meet." Strong: "At three visits, both plans cost $12. The 3 counts visits. The 12 is the price."
- code: Weak: "A variable stores a value." Strong: "`int tickets = 4;` keeps the number 4 under the name tickets. After that, `tickets * 3` means 4 * 3."
- science: Weak: "The two angles are equal." Strong: "This ray arrives 30° from the normal and leaves 30° from the normal."

## Name what each step of a worked example does

When a learner knows what a step is for, they can find it in a problem that looks different.

- code: "Set the start: `int count = 1;`. Check the condition: `count <= 3`. Change the count: `count++`."
- maths: "Set the two costs equal: 6 + 2v = 4v. Get v alone: 6 = 2v, so v = 3. Find the cost: 4 × 3 = 12."
- science: "Draw the normal where the ray meets the mirror. Measure the ray's angle from the normal. Draw the reflected ray at the same angle on the other side."

## A wrong-answer reply says what the learner did and where to look

"Try again" tells them nothing. Name the answer they gave, the step that produced it, and where to look, without giving the answer.

- science: Weak: "Remember to apply the law of reflection." Strong: "The 25° is measured from the mirror. Start at the normal instead."
- code: Weak: "Not quite, try again!" Strong: "15 is the price before the discount. At 5 tickets, `tickets >= 5` is true, so look at the line that takes 2 off."
- maths: Weak: "Check your work." Strong: "12 is the price where the lines meet. The question asks for the visits."

## Cut what does not teach

Every sentence should help the learner do the next thing. Leave out welcomes, praise, stories the idea does not need and "let's dive in". Call one thing by one name all the way through.

- Weak: "Awesome! Now our ticket wizard gets to decide on discounts!" Strong: "Now the program decides whether the discount applies."
- Weak: calling the same line "the normal", then "the perpendicular", then "the 90° line". Strong: "the normal", every time.

## Show it before you ask about it

A learner can only answer from what a page has shown them. A question about a result no page has shown is a guess, and a guess teaches nothing. So a page first shows the thing: the output, the error, the rule, the case. Then a question asks about it.

- code: Weak: "What happens when you run `System.out.println(Ready);`?", when no page has shown what Java does with a word that has no quotes. Strong: a page shows that line, the error `cannot find symbol` and what it means. Then a question asks which of three lines gives that error.
- maths: Weak: "What is 3 to the power 0?", when no page has shown a power of 0. Strong: a page shows 3³ = 27, 3² = 9 and 3¹ = 3, each one divided by 3, so 3⁰ = 1. Then a question asks for 5⁰.
- science: Weak: "Which way does the ray bend going into water?", before any page shows refraction. Strong: a diagram shows a ray bending towards the normal as it enters water, and why. Then a question asks about glass.

## Say what is for later

If a page has to show something you are not teaching yet, say so once, the way a good tutorial does: "For now, you don't need to understand `public`, `static` and `void`. You'll learn them later." Never ask about it until a lesson has explained it.
