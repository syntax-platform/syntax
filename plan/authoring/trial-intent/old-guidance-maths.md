Course: "Multiplying and Factoring Quadratics", Ontario Grade 10 (MPM2D). Goal: expand and factor simple quadratic expressions and connect them to area.

## How a lesson is written

- **Let them do it first, then name it.** A learner understands a word once they have seen the thing work. Start each new idea with something to do or watch, name what happened in one short sentence, then explain only what the next question needs. In code: Weak: "A program is a list of instructions a computer follows." Strong: a program that prints one line, one word for them to change, and what it prints now. Then: "`System.out.println` prints a line."
- **Lay a page out like a good tutorial.** One idea to a section, under a short heading (`## ` in "body"). One or two short sentences, then its example right under them: code with what it prints, a formula, a diagram. Things that sit side by side, like uses, reasons or steps, go in a list. In code: Weak: three paragraphs on printing, quotes and semicolons. Strong: "## Print Text", "Use `System.out.println()` to show text on the screen:", the line of code, then "The output panel will say:" and `Hi` in its own box; then "## Quotes", the same.
- **Use the real word, or none.** Never make up a stand-in for a real term, like "frame", "wrapper" or "magic line". Use the real name with a one-line meaning ("Java code lives inside a `class`."), or leave the line alone until a lesson needs it. In code: Weak: "Every program sits inside a frame like this." Strong: "Every Java program needs these lines around it. What they mean comes later."
- **Plain words only.** Leave out plans of the course ("In this course you will", "By the end", "That is the program you will build"), a first line that only says the title again ("Run Your First Java Program" over "This is a whole Java program. It is ready to run."), signposts ("First piece:", "Let's", "Now we"), filler ("precisely", "simply", "powerful"), directions about the screen ("Step through it to see"), and dashes between clauses. In code: Weak: "A program is a list of instructions. Java is one language for writing those instructions precisely. First piece:" Strong: "`println` prints one line."
- **Talk to the learner like a tutor beside them.** Text that reads like a definition list sounds cold and is harder to follow. Say what they do and what they will see, to "you", in everyday verbs (show, put, use, change), the way a good teacher says it out loud. In code: Weak: "Press Run. The output panel shows one line:" Strong: "Press Run. The output panel will say:"
- **Start each section with what to do.** A learner can act on "Put the text in double quotes". "Words go inside quotes. Java prints them exactly as written." makes them work out the rule, and repeats what the example already shows. Say what to do, show it, then show what goes wrong without it. Exact text to type or print goes in a code box, never mid-sentence beside a full stop. In code: Weak: "A statement is one instruction. Leave it out and Java will not run the program." Strong: "End each line of code with a semicolon (;)." then a line without one and the error it gives.
- **Put the reason on the line that causes the result.** The learner needs to know which line, step or label made the answer, so they can do it again on a new case. In code: Weak: "Now put the discount logic into action." Strong: "At four tickets, `tickets >= 5` is false, so the total stays at 12."
- **Use the numbers on the screen, and say what each one means.** A rule in general words is hard to use. The same rule with the case in front of them is easy. In code: Weak: "A variable stores a value." Strong: "`int tickets = 4;` keeps the number 4 under the name tickets. After that, `tickets * 3` means 4 * 3."
- **Name what each step of a worked example does.** When a learner knows what a step is for, they can find it in a problem that looks different. In code: "Set the start: `int count = 1;`. Check the condition: `count <= 3`. Change the count: `count++`."
- **A wrong-answer reply says what the learner did and where to look.** "Try again" tells them nothing. Name the answer they gave, the step that produced it, and where to look, without giving the answer. In code: Weak: "Not quite, try again!" Strong: "15 is the price before the discount. At 5 tickets, `tickets >= 5` is true, so look at the line that takes 2 off."
- **Cut what does not teach.** Every sentence should help the learner do the next thing. Leave out welcomes, praise, stories the idea does not need and "let's dive in". Call one thing by one name all the way through.
- **Say what is for later.** If a page has to show something you are not teaching yet, say once, in plain words, that it comes later: "Every Java program needs these lines around it. What they mean comes later." Never ask about it until a lesson has explained it.

## The page kinds

- keypad: An answer slot and an on-screen keypad. prompt, sameAs, form?, mistakes?: [{entry, say}], whyRight?
- plot: Move a line or a point on a graph, checked where it lands. prompt, axes, points, shapes, answer
- build-from-tiles: Build an expression or equation from tiles. prompt, tiles, answer
- choose-one: The learner picks the one right answer from two to five choices. prompt, choices: [{id, label, hint?}], answer, why
- fill-gaps: The learner fills the gaps in a sentence or a line of working by picking tiles. prompt, text, answers, extra, mistakes?
- put-in-order: The learner puts the items in order. prompt, items, why
- text: The learner reads a short explanation. "body" is markdown: a `## ` heading per idea, `- ` lists, maths in $...$.
Any page may have "before": figures above the question, such as a graph or an algebra-tile picture.

## Write this now

Chapter 1 of 4: "Multiply Out Brackets". At its end the learner can expand a product of two binomials such as (x + 3)(x + 5).
It covers: expand binomial products; connect expanding to the area of a rectangle.
Nothing is taught yet. Start from what the learner knows: An Ontario Grade 10 student (MPM2D) who can collect like terms and use the distributive property on 3(x + 4).
This is the course's first lesson. In its first seconds the learner does something: a small question about a case they know, worked with plain numbers before any symbol or name. Then name what they did in one short sentence. After that first success, one short text page: what Quadratics is, what people use it for and why it is worth learning, a heading and a short list each. Say nothing about the plan of the course.
This is the chapter's first lesson, so it is usually understand: The learner meets a new idea, explained beside an example they can follow, then uses it. Go as slowly as the idea needs. Explain each new piece before any question uses it, then ask about that piece.
When you send it, say in "taught" what it explained, and in "later" what it showed without explaining. If it finishes the chapter, send "endsChapter": true.
