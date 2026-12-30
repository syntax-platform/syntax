# Blind review: java-X vs java-Y, maths-X vs maths-Y

Second trial. A fresh AI scored these without being told which guidance wrote which. The key, added afterwards: **java-Y and maths-X were written on guidance version 2; java-X and maths-Y are the same old-guidance lessons as in the first trial.**

Scale: 0 = fails, 1 = partly, 2 = meets the W3Schools / freeCodeCamp bar. Every score below 2 quotes the line behind it.

Criteria:
1. Starts where the learner can act / feels the need before naming
2. Every sentence does a job, no vague or hand-waving lines
3. One new idea at a time
4. Checks test the idea on a new case; wrong-answer replies point at the cause
5. Designed for this learner, not filled into a template
6. Reads like a tutor talking, not an AI explaining

---

## Pair 1: Java (first lesson + first methods lesson)

| Criterion | java-X | java-Y |
|---|---|---|
| 1 Act first / need before name | 1 | 2 |
| 2 Every sentence works | 0 | 1 |
| 3 One idea at a time | 0 | 1 |
| 4 Checks + wrong-answer replies | 1 | 1 |
| 5 Designed, not templated | 1 | 2 |
| 6 Tutor voice | 1 | 2 |
| **Total /12** | **4** | **9** |

### java-X

- **1 = 1.** Page 1 and the methods lesson start with Run and with a real duplicated rule, which is right. But page 2 then tells rules the learner has had no reason to want. They read about the error instead of causing it: "End each line of code with a semicolon `;`. Leave it off and Java stops before printing anything:" (line 72). The quotes rule on line 62 works the same way.
- **2 = 0.** It has the exact line the owner rejected: "Every Java program needs the `class` line and the `main` line around its code, each with a pair of curly braces `{ }`. What they mean comes later." (line 82). The same move comes back in the methods lesson: "The main line has `static` too, and what it means comes later." (line 358). The whole "Why Java" page (lines 92-107) is filler in the middle of the lesson, for example "released in 1995, and still one of the most used languages in the world" (line 97).
- **3 = 0.** Page 2 adds four rules under four headings at once: println, quotes, semicolon, and class/main (lines 49-89). Methods page 3 puts the method header, the `int` return type, `static`, where the method sits, the parameter and return into one set of notes (lines 356-366). The last workspace then adds a brand-new rule at the moment of the task: "Code after `return` never runs, so any change to total goes above it." (line 450).
- **4 = 1.** The fill-gaps and keypad checks are good: price(10), price(7), and the single-quote and colon replies. Two checks hand over the working, though. The teach box gives the answer: "Put a second one under the first, inside `main`, and end it with a semicolon." (line 197). The page-1 hint does the edit for them: "Change only the word World." (line 41). And "Which line hands the total back to the call?" (line 409) only matches wording the previous note just used ("`return` hands total back to the call", line 366). It tests whether they remember the words, not whether they understand return.
- **5 = 1.** The methods lesson is designed: one ticket rule carries through from duplicate, to method, to fix once. Lesson 1 is not. It has generic titles ("Printing Text", "Methods") and a stock three-heading page, "What Java Is / What People Make With It / Why It Is Worth Learning" (lines 95-104). maths-Y uses that same template word for word in its headings.
- **6 = 1.** Stiff, textbook definitions: "a programming language: you write instructions, and the computer carries them out" (line 96); "Writing `price(6)` is called calling the method with 6." (line 329); "return prints nothing itself. main does the printing." (line 366).

### java-Y

- **1 = 2.** Each lesson opens with the learner acting. Lesson 1 opens with Run and an edit. The methods lesson opens by having the learner trace two copies of a rule and find that they disagree, so the need for a method is felt before the word appears. Errors are caused with Try, not described.
- **2 = 1.** Mostly tight, and it handles the main/class problem concretely ("Type your lines in there, and leave the lines around them as they are", line 95) instead of waving it away. One closing moral reads like a slogan: "Every copy of a rule is one more place to get it wrong." (line 192). One "why" is praise rather than teaching: "You wrote a whole print line from nothing: the command, the words in quote marks, and the semicolon that ends it." (line 154).
- **3 = 1.** Page 3 of lesson 1 puts three ideas on one page: where main starts, capital-S spelling and the semicolon (lines 94-107). Each comes with a Try, which helps. Methods page 2 brings in method, parameter, call and return together (lines 227-237). That is hard to avoid, but it is still four at once.
- **4 = 1.** The `price(6);`-on-its-own-line check (lines 253-267) is the best check in either file. It is a new case, and it targets the real misconception that return prints. Two weak spots. The quote-mark question asks about an error before any error has been shown: "This line has the same words, but no quote marks. What happens when you press Run?" (line 65). And one wrong-answer reply guesses a cause the learner almost certainly didn't have: "That takes 5 off, but the rule takes 2 off, and Order B's copy doesn't take anything off." (line 190). An entry of 10 more likely came from 5 × 2.
- **5 = 2.** The two lessons share one world: the booth's sign, then the booth's ticket prices. The bug in Order B is set up on page 1 and fixed by the learner on page 4. This was built for this sequence; it doesn't read as a filled template.
- **6 = 2.** "Whatever sits between the two quote marks comes out, letter for letter." "That's what would happen if Java read English." This is a person talking.

Gaps to note: java-Y is thin. Lesson 1 never prints two lines, and the methods lesson never has the learner edit a method body. It also leaves `static int` unexplained without saying so. That is better than "comes later", but a curious learner will still wonder.

---

## Pair 2: Maths (first lesson on expanding two brackets, Grade 10)

| Criterion | maths-X | maths-Y |
|---|---|---|
| 1 Act first / need before name | 2 | 1 |
| 2 Every sentence works | 2 | 1 |
| 3 One idea at a time | 2 | 1 |
| 4 Checks + wrong-answer replies | 1 | 1 |
| 5 Designed, not templated | 1 | 1 |
| 6 Tutor voice | 2 | 1 |
| **Total /12** | **10** | **6** |

### maths-X

- **1 = 2.** It opens on the classic wrong guess (x² + 15) and shows with x = 10 that it is 80 short. The rectangle then finds the missing 80 as the two strips (8x). The rule comes only on page 4.
- **2 = 2.** Lean: seven pages, no filler page, and each hint carries a number (195, 115, 80) that the next page uses.
- **3 = 2.** Each page adds one thing: the misconception, the area of each piece, what was missing, the rule, then practice.
- **4 = 1.** Page 6 is a build-from-tiles with distractors (5, 4x, x, 2x) and no wrong-answer replies at all (lines 121-129). It is also the first time a bracket holds 1, so x × 1 = x and 4x + x = 5x. That is a new wrinkle, and it is left untaught and unexplained. Page 1 also asks the learner to pick from three wrong options with "None of these" as the answer: "Pick what you think this multiplies out to." (line 10). The hints rescue it, but it is a question about something not yet taught, and the answer is a trick.
- **5 = 1.** The lesson is clearly designed: the 195/115/80 thread runs from page 1 to page 3. But for a Grade 10 learner it never once uses the word their textbook and exams will use. Every prompt says "Multiply out (x + 4)(x + 1)" (line 121) or "Type its area with no brackets" (line 133). "Expand" appears nowhere.
- **6 = 2.** "Those are the right four pieces. Collect 4x and 6x into one term." This is a tutor beside the learner.

### maths-Y

- **1 = 1.** Page 1 is the best opening in the four files: a 13 × 12 rectangle in plain numbers, worked as four pieces. Page 2 then stops to define a word the learner hasn't needed yet: "A quadratic is an expression where the highest power of $x$ is $x^2$." (line 33). Page 3 tells four rules before the learner uses any of them.
- **2 = 1.** The Quadratics page is hand-waving: "Motion: the height of a thrown ball changes with time in a quadratic way." (line 40); "Money: a shop's takings are price times number sold, and a higher price sells fewer." (line 41); "A straight-line rule can't describe a curve. A quadratic can, and it is the simplest one." (line 44). The rest of the lesson is tight.
- **3 = 1.** Page 3 has four rules on one page: x × x = x², number first, x² vs 2x, and x² and 4x not being like terms (lines 50-80). Page 6 adds pieces, collecting, the name "expanding", the name "binomial", the rule and a number check all on one page (lines 144-168). "Binomial" isn't needed for this lesson at all.
- **4 = 1.** The wrong-answer replies are excellent: 25, 50, 106, 136 and 126 on page 1, and 156 on page 9 all name the exact slip. But the page-4 gaps do the working for the learner: "Whole rectangle: $x(x + 4)$ = [gap 3] + [gap 4]" (line 99) just recopies gaps 1 and 2.
- **5 = 1.** Pages 1 and 9 are designed: the same rectangle comes back with each 10 written as x, and the answer checks out at 156. But page 2 is the stock template, with the same three headings as java-X's "Why Java" page: "What a quadratic is / What people use them for / Why they are worth learning" (lines 32-43). The replies on pages 7-9 also repeat almost word for word.
- **6 = 1.** "A straight-line rule can't describe a curve. A quadratic can, and it is the simplest one." (line 44) and "Writing brackets multiplied together as one sum like this is called **expanding**." (line 154) sound like an AI explaining, not a tutor.

---

## The 5 worst sentences

1. **java-X.md, line 82:** "Every Java program needs the `class` line and the `main` line around its code, each with a pair of curly braces `{ }`. What they mean comes later."
   **Rewrite:** "Java starts at the `main` line and runs what's between its braces, top to bottom, so type your lines in there."
2. **java-X.md, line 358:** "The main line has `static` too, and what it means comes later."
   **Rewrite:** "Start your own methods with `static`, the same as main, or main can't call them."
3. **maths-Y.md, line 44:** "A straight-line rule can't describe a curve. A quadratic can, and it is the simplest one."
   **Rewrite:** Cut the page. If one line must stay: "Every time you multiply two brackets with an x in each, an x² appears, and that is a quadratic."
4. **maths-Y.md, line 40:** "Motion: the height of a thrown ball changes with time in a quadratic way."
   **Rewrite:** "A ball thrown up at 20 m/s is 20t − 5t² metres high after t seconds, and that x² (here t²) term is what you'll be making today."
5. **java-X.md, line 96:** "a programming language: you write instructions, and the computer carries them out"
   **Rewrite:** "The println you just ran is Java, the same language behind Android apps and Minecraft: Java Edition."

Runners-up: java-X line 329 "Writing `price(6)` is called calling the method with 6."; java-Y line 192 "Every copy of a rule is one more place to get it wrong."; maths-Y line 41 (the "Money" bullet).

---

## What to ship

**Java: ship java-Y (9/12 vs 4/12).** Each lesson makes the learner act first, and the need for a method comes from a real bug they find and then fix. It has none of the "comes later" hand-waving or the trivia page that sink java-X. Before shipping, fix the reply to an entry of 10 on line 190, and consider adding one two-line printing task.

**Maths: ship maths-X (10/12 vs 6/12).** It is lean and threaded: the wrong guess, the missing 80 and the two strips form one argument, with no filler page and no pile of rules. Before shipping, add the word "expand" once on page 4, and add wrong-tile replies to page 6. maths-Y's numeric opening and its closing callback to 156 are worth lifting into it.

Cross-pair note: java-X's "Why Java" page and maths-Y's "Quadratics" page use the same three headings ("What … is / What people … / Why … worth learning"). Whichever process produces that block should drop it. It is the clearest sign of a template rather than a lesson designed for this learner.
