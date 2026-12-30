# Blind review: Java pair and Maths pair

A fresh AI scored these without being told which guidance wrote which. The key, added afterwards: **java-X and maths-Y were written on the new guidance (decide first); java-Y and maths-X on the old guidance (one example lesson).** The lessons themselves are in this folder as `old-lessons-*` and `new-lessons-*`.

Scale: 0 = fails, 1 = mixed, 2 = meets the bar (W3Schools / freeCodeCamp).
Every score below 2 quotes the line behind it.

---

## Java (two lessons each: first Java lesson, first methods lesson)

| Criterion | X | Y |
|---|---|---|
| 1. Starts where the learner can act / feels the need before naming | 1 | 2 |
| 2. Every sentence does a job | 1 | 0 |
| 3. One new idea at a time | 1 | 1 |
| 4. Checks use a new case; wrong-answer replies point at the cause | 1 | 1 |
| 5. Designed for this learner, not a template | 2 | 1 |
| 6. Reads like a tutor, not an AI explaining | 1 | 0 |
| **Total** | **7** | **5** |

### Author X (java-X.md)

**1. Score 1.** Lesson 2 has the best opening in the set. The learner finds a real bug: one copy of the rule was updated and the other wasn't. It ends with "The price changed in one copy only, so this order is now 6 dollars too cheap." Lesson 1, though, puts three blocks of explanation in front of the first Run:
> "Java starts here. It runs the lines between this `{` and its `}`, top to bottom."

That is a definition before the learner has done anything, and with one println, "top to bottom" means nothing yet. Separately, the methods lesson never names the idea. It is "a rule" all the way through, and then "method" turns up unexplained in a wrong-answer reply and in the final task:
> "void means the method hands nothing back, which is why main's line has it."
> "Write a method price that takes a number of tickets..."

**2. Score 1.** X still has the deferral the owner hates. It is more concrete, but it is the same move:
> "In chapter 4 you write a line like main's yourself, for your ticket rule, and each word in it is explained there."

This line is decoration, because the program it sits on doesn't compute three tickets:
> "Three tickets cost 3 dollars each. What does this program print?"

**3. Score 1.** One note packs four new ideas: name, parameter, return type and `static`.
> "This line makes a rule named price. `int tickets` in the brackets is the number of tickets it gets each time it is used. The `int` before price means it hands back a whole number. Start the line with `static`, as main's line does, because without it main can't use price."

Lesson 1, page 2 also brings in sums-without-quotes and the semicolon on the same page.

**4. Score 1.** The wrong-answer replies are the strongest in the Java pair, for example "Check that the if says >= 5, not > 5." But the keypad check is not a new case. Page 2's try already showed `put: System.out.println(price(5));` with `see: 13`, and page 5 then asks:
> "What does this program print?" (price(5), answer 13)

The final workspace asks for 12 and 13 again.

**5. Score 2.** The cinema thread is consistent: the sign, then ticket sums, then the price rule. The drift bug is built for exactly this learner and this rule. The only seam is the unnamed "method" noted under 1.

**6. Score 1.** Mostly a tutor's voice, but some lines are clipped or stiff:
> "`static` as on main's line, then `int` because it hands back a whole number, then its name, then the number it takes, in brackets."
> "Each line inside main ends with `;`. It tells Java where the line stops."

### Author Y (java-Y.md)

**1. Score 2.** Both lessons open with the learner acting: Run "Hello, World!", then write the duplicate rule by hand. "Method" is named only after they have repeated the rule: "You just wrote the same rule twice. Put it in a method, and you write it once."

**2. Score 0.** Y uses the exact line the owner rejected, and repeats the move in lesson 2:
> "Every Java program needs the `class` line and the `main` line around its code, each with a pair of curly braces `{ }`. What they mean comes later."
> "The main line has `static` too, and what it means comes later."

All of page 3, "Why Java", is filler that interrupts the flow:
> "released in 1995, and still one of the most used languages in the world"

The teach and the prompt on page 1 say the same thing twice: "Edit the code, then press Run again to see the new output." / "Then change it to print this, and run it again".

**3. Score 1.** One text page loads println, quotes, the semicolon and class/main all at once (lesson 1, page 2). The final task brings in a brand-new rule at the last moment:
> "Code after `return` never runs, so any change to total goes above it."

**4. Score 1.** The wrong-answer replies are good ("30 is 10 × 3, the total before the if."), and price(10) and price(7) are genuinely new cases. But several checks do the working or only test recall:
> "Put a second one under the first, inside `main`, and end it with a semicolon." (the teach text gives away the final task of lesson 1)
> "Which line hands the total back to the call?" (it repeats the notes' own phrase, so it tests the word, not the idea)

The final methods task only adds an `if` inside a method that is already written. The learner never writes a header, a parameter, a return or a call.

**5. Score 1.** Lesson 2 is designed: the same ticket rule is carried in from before. Lesson 1 is the generic template: "Hello, World!", W3Schools-style headings ("Quotes", "Semicolon"), and a brochure page:
> "## Why It Is Worth Learning"

**6. Score 0.** The brochure page is an AI explaining:
> "a programming language: you write instructions, and the computer carries them out"
> "Kotlin and C# work much like Java, so what you learn here carries over"

The naming sentence is stiff:
> "Writing `price(6)` is called calling the method with 6."

---

## Maths (first lesson on expanding two brackets, Grade 10)

| Criterion | X | Y |
|---|---|---|
| 1. Starts where the learner can act / feels the need before naming | 1 | 2 |
| 2. Every sentence does a job | 0 | 1 |
| 3. One new idea at a time | 1 | 2 |
| 4. Checks use a new case; wrong-answer replies point at the cause | 1 | 1 |
| 5. Designed for this learner, not a template | 1 | 2 |
| 6. Reads like a tutor, not an AI explaining | 1 | 2 |
| **Total** | **5** | **10** |

### Author X (maths-X.md)

**1. Score 1.** Page 1 is a numeric area, so the learner can act. But the prompt hands over the discovery:
> "Work out the area of each of the four pieces, then add them."

The next two pages are definitions before any work with x:
> "A quadratic is an expression where the highest power of $x$ is $x^2$."

Page 2 also uses x² before page 3 explains what x² means.

**2. Score 0.** Page 2 ("Quadratics: what people use them for / why they are worth learning") has nothing to do with expanding brackets:
> "Money: a shop's takings are price times number sold, and a higher price sells fewer."
> "A straight-line rule can't describe a curve. A quadratic can, and it is the simplest one."

**3. Score 1.** Page 3 has four rules on one text page: x², number-first, x² versus 2x, and like terms. Page 6 names expanding, adds a second term nobody needs, gives the method and adds a check:
> "$x + 3$ has two terms, so it is called a **binomial**."

**4. Score 1.** The wrong-answer replies are excellent: "50 is the distance around the rectangle", and "156 is the area when $x$ is 10". The later checks, (x+2)(x+6) and (x+4)(x+7), are new cases. But page 5 writes each multiplication out for the learner, so the gaps only ask for the product:
> "Top left: $x \times x$ = [gap 1]"

On page 4, gaps 3 and 4 just copy gaps 1 and 2: "Whole rectangle: $x(x + 4)$ = [gap 3] + [gap 4]".

**5. Score 1.** Page 9 is real design: it ties back to the page 1 rectangle, and its "156" reply is a nice touch. Page 2 is a filled-in template slot:
> "## Why they are worth learning"

**6. Score 1.**
> "They turn questions into ones you can answer: when the ball lands, how wide the garden can be, which price earns the most."

### Author Y (maths-Y.md)

**1. Score 2.** The learner computes 13 × 15. Then, before any rectangle or name, they test the common shortcut 10×10 + 3×5 = 115 against it. The need for four products is felt through the missing 80. "Expanding" is named only on page 6, after they have done it.

**2. Score 1.** One line points the wrong way. The point is that you don't need a drawing at all, not that it can be off-scale:
> "The rectangle doesn't have to be drawn to scale."

**3. Score 2.** One step per page: product, split, area, swap in x, collect, then name it with the grid, practise on the grid, and work alone.

**4. Score 1.** The replies point squarely at the cause, for example "That's 100 + 15 = 115, which is 80 short of 195... The 10 in 10 + 3 also has to multiply the 5." The final two checks are new cases. Two weak spots. Gaps 3 and 4 only re-copy gaps 1 and 2, and the `80` tile has no reply:
> "Whole rectangle: 100 + [ 3 ] + [ 4 ] + 15 = [ 5 ]"

Page 1, as a check, is just a calculator sum.

**5. Score 2.** The 195 / 115 / 80 thread runs from page 1 to the payoff: "The 8x is the two side strips together, the 80 that the shortcut left out." That was designed for this misconception, not filled in.

**6. Score 2.** It reads like a tutor: "A calculator is fine.", "Keep it in mind, because the next page checks a shortcut against it.", "Sketch the grid on paper if it helps."

---

## The 5 worst sentences across all four files

1. **java-Y.md:** "Every Java program needs the `class` line and the `main` line around its code, each with a pair of curly braces `{ }`. What they mean comes later."
   **Rewrite:** "Java starts running at the `main` line, so your println goes between main's `{` and `}`; leave the lines around it exactly as they are."
2. **java-Y.md:** "The main line has `static` too, and what it means comes later."
   **Rewrite:** "Start price's line with `static`, as main's does; without it, main can't use price."
3. **java-X.md:** "In chapter 4 you write a line like main's yourself, for your ticket rule, and each word in it is explained there."
   **Rewrite:** "Leave the other four lines alone: they tell Java where your program starts, and you only ever type inside main's braces."
4. **maths-X.md:** "A quadratic is an expression where the highest power of $x$ is $x^2$."
   **Rewrite:** Cut it. This lesson needs "expand", not "quadratic"; name the result only after the learner has made $x^2 + 8x + 15$.
5. **maths-X.md:** "Money: a shop's takings are price times number sold, and a higher price sells fewer."
   **Rewrite:** Cut the whole "Quadratics" page. If a hook is wanted, use one line that fits: "That rectangle's area, $(x+3)(x+5)$, is what you'll learn to write without brackets."

---

## Verdicts

**Java: ship X.** Its methods lesson makes the learner feel the cost of a copied rule through a real bug, and it tests the return-versus-print trap. Y repeats the rejected "what they mean comes later" line twice, adds a brochure page, and never has the learner write a method. Before shipping X: cut the chapter-4 deferral, name "method" on page 2, and swap the price(5) keypad for an unseen value.

**Maths: ship Y.** It makes the learner hit the 10×10 + 3×5 shortcut, find the missing 80 in the rectangle, and only then name expanding, with the same numbers paying off at the end. X opens with a definition and a "why quadratics matter" page that the lesson doesn't need, and writes the multiplications out for the learner.
