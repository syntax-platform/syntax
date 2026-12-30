<!--
How a lesson is written. Handed out with every lesson an AI writes. Each rule has a reason and examples from the three
subjects; teach.ts gives the examples of a subject other than the course's, so the model learns the move and writes its
own example. The words here are written the way a lesson should read, because a model writes like what it last read.
Why each rule exists: plan/authoring/DESIGN.md section 5 and research/03-writing.md.
-->

## Let them do it first, then name it

A learner understands a word once they have seen the thing work. Start each new idea with something to do or watch, name what happened in one short sentence, then explain only what the next question needs.

- code: Weak: "A program is a list of instructions a computer follows." Strong: a program that prints one line, one word for them to change, and what it prints now. Then: "`System.out.println` prints a line."
- maths: Weak: "A linear equation models a constant rate of change." Strong: "Gym A costs $25 to join and $12 a month. What do 3 months cost?" Then: "That rule is $C = 12x + 25$."
- science: Weak: "Reflection is when light bounces off a surface." Strong: a ray on a mirror for them to drag. Then: "The dashed line you lined it up with is the normal."

## Lay a page out like a good tutorial

One idea to a section, under a short heading (`## ` in "body"). One or two short sentences, then its example right under them: code with what it prints, a formula, a diagram. Things that sit side by side, like uses, reasons or steps, go in a list.

- code: Weak: three paragraphs on printing, quotes and semicolons. Strong: "## Print Text", "Use `System.out.println()` to show text on the screen:", the line of code, then "The output panel will say:" and `Hi` in its own box; then "## Quotes", the same.
- maths: Weak: a paragraph that defines slope and intercept together. Strong: "## Slope", one sentence, "y = 3x + 2 rises 3 for each step right"; then "## Intercept".
- science: Weak: a paragraph on incident ray, normal and angle. Strong: "## The Normal", one sentence, the diagram with it marked; then "## The Angle".

## Use the real word, or none

Never make up a stand-in for a real term, like "frame", "wrapper" or "magic line". Use the real name with a one-line meaning ("Java code lives inside a `class`."), or leave the line alone until a lesson needs it.

- code: Weak: "Every program sits inside a frame like this." Strong: "Every Java program needs these lines around it. What they mean comes later."
- maths: Weak: "the magic number in front of x". Strong: "the coefficient, the number in front of x".
- science: Weak: "the bounce line". Strong: "the normal, a line at right angles to the mirror".

## Plain words only

Leave out plans of the course ("In this course you will", "By the end", "That is the program you will build"), a first line that only says the title again ("Run Your First Java Program" over "This is a whole Java program. It is ready to run."), signposts ("First piece:", "Let's", "Now we"), filler ("precisely", "simply", "powerful"), directions about the screen ("Step through it to see"), and dashes between clauses.

- code: Weak: "A program is a list of instructions. Java is one language for writing those instructions precisely. First piece:" Strong: "`println` prints one line."
- maths: Weak: "In this course you will master linear equations." Strong: "A line's equation tells you its height at every x."
- science: Weak: "Let's dive into the powerful world of optics." Strong: "Light travels in straight lines until it meets something."

## Talk to the learner like a tutor beside them

Text that reads like a definition list sounds cold and is harder to follow. Say what they do and what they will see, to "you", in everyday verbs (show, put, use, change), the way a good teacher says it out loud.

- code: Weak: "Press Run. The output panel shows one line:" Strong: "Press Run. The output panel will say:"
- maths: Weak: "A variable is a named quantity whose value can vary." Strong: "x stands for the number of visits, so you can try any number in its place."
- science: Weak: "The normal is defined as the perpendicular to the surface." Strong: "Draw a line straight out from the mirror, at right angles. That line is the normal."

## Start each section with what to do

A learner can act on "Put the text in double quotes". "Words go inside quotes. Java prints them exactly as written." makes them work out the rule, and repeats what the example already shows. Say what to do, show it, then show what goes wrong without it. Exact text to type or print goes in a code box, never mid-sentence beside a full stop.

- code: Weak: "A statement is one instruction. Leave it out and Java will not run the program." Strong: "End each line of code with a semicolon (;)." then a line without one and the error it gives.
- maths: Weak: "The coefficient is the number multiplying the variable." Strong: "Multiply the visits by 12 first, then add the 25."
- science: Weak: "Angles are measured relative to the normal." Strong: "Measure the angle from the normal, not from the mirror."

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

## Say what is for later

If a page has to show something you are not teaching yet, say once, in plain words, that it comes later: "Every Java program needs these lines around it. What they mean comes later." Never ask about it until a lesson has explained it.
