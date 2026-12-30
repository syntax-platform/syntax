# The benchmark Java course beside W3Schools, page by page

The benchmark course (`java-benchmark.syntax`) was written by hand to compete with the matching W3Schools Java pages, so we can learn what makes a beginner course read well and then put that into Syntax's writing guidance. This file sets each of our lessons beside the W3Schools pages it covers. The W3Schools side is described in our own words from the page-by-page study in `../research/13-w3schools-java-full-pass.md`. We copy no W3Schools text or examples: our examples use a launch and a spaceship crew, theirs use greetings, a first name and simple sums.

Every program, every output and every error message in our course was compiled and run with a real Java compiler (`tools/check_java.py`), and the course was imported and played in the PR 741 preview.

## What we kept from W3Schools

These are the reasons W3Schools reads smoothly, and every page of ours follows them:

- **One claim per sentence, in the present tense, with the code element as the subject.** "`System.out.println()` prints the text you put between its brackets."
- **Code within two sentences.** No page opens with a paragraph of motivation or a list.
- **A lead-in that ends in a colon and says what to look at.** "Two statements print two lines, in the order they are written:"
- **Examples that change one thing at a time.** One `println`, then two; `fuel`, then `"fuel"`.
- **A term named in bold in the sentence that defines it.** "A **variable** is a name that holds a value."
- **Saying out loud what is for later.** "The words `public`, `static`, `void` and `String[] args` are explained in later chapters."

## What we do that W3Schools doesn't

These are the faults the study found in W3Schools, and how our course answers each:

| W3Schools | Our course |
|---|---|
| Output is often missing, so the reader has to trust that `3 + 3` prints 6. | Every code sample is followed by what it prints, in a plain output box. |
| Errors are described ("an error occurs") but shown on only one page. | The error is shown, with Java's exact message and what it means, before any question asks about it. |
| Teaching and practice are on different pages, and the Code Challenges show no task. | Every lesson ends with practice that uses only that lesson, with a full task, expected output and hints. |
| The first program is shown whole and never walked through line by line. | Lesson 1 walks through it one line at a time, with a note under each line. |
| The intro's example uses a variable, `+` and a class before any of them is taught. | Nothing is used before it is taught. Where code has to appear early, the page says which line matters now. |
| No "why": why quotes, why a semicolon, why a type. | One sentence of why beside each rule: "Putting 4.5 in an int would lose the .5, so Java refuses." |
| Example topics repeat and say little: a first name, x and y, the same greeting. | One light running theme, a launch and its crew, so each value means something ("fuel", "seats left"). |

## Chapter 1, page by page

### Lesson 1, Meet Java ↔ Intro, Get Started, Syntax

- **W3Schools** opens with a definition, a seven-item list of uses and an eight-item list of benefits, then a program that greets a stored first name. The program uses a class, a `String` variable and `+`, none of them explained. Get Started is mostly about installing Java on Windows. Syntax then explains the program's parts in prose, after the code.
- **Ours** opens with three short paragraphs: what Java is, where it runs (Android, Minecraft: Java Edition, banks), and how the course works. Then the whole program, one note per line. Then the learner runs it and changes it, then one question on which line prints.
- **The difference that matters:** the reader of W3Schools sees a program they can't read and is told to move on. Ours reads the program line by line first, and only then is asked anything. There is nothing to install, so the Windows-only install steps aren't needed.
- **Where W3Schools is still better:** its "you don't need any prior experience" reassurance is warm and placed well. We left it out because the course itself shows it; it may be worth a sentence.

### Lesson 2, Print Lines of Text ↔ Output (Print Text)

- **W3Schools** shows several `println` lines and says each starts a new line, but shows no output box, so the reader must run it to see the point of the page.
- **Ours** shows one line and its output, then two lines and their output, then asks the learner to put three statements in order for a given output, then to write two more themselves.
- **Sentence beside sentence:** W3Schools leads into its second example with a short note that a new line is added for each call. Ours: "Each `println` prints its text and then moves to a new line. Two statements print two lines, in the order they are written:" The order rule is said, not left to be noticed.

### Lesson 3, Read an Error ↔ Statements, and the quotes warning on Output

- **W3Schools** shows a missing semicolon with the compiler's error once (its clearest moment, by the study's account) and warns in words that leaving out quotes "causes an error", without showing which.
- **Ours** gives a whole lesson to the three errors a beginner meets first: no semicolon, no quotes, a small s in `System`. Each one is shown with Java's exact message and one sentence on what the message means. It also says the fact W3Schools never states: one mistake means nothing runs, not even the lines above it. It also points to where Syntax shows the message (the yellow line and What Java Said). Only then does a question ask what happens, and the lesson ends with fixing a program that has all three.
- **This answers T'jae's complaint directly.** The Plain voice asked what happens without quotes before any page had shown it. Here the question comes after the page that shows it.

### Lesson 4, Print Numbers and Calculations ↔ Output Numbers

- **W3Schools** has three sentences on the whole page and no output. It doesn't show a number in quotes, which is the question a reader asks next.
- **Ours** shows a number, three sums that each print 42, and `"6 * 7"` printing as text, each with its output. It names `+`, `-` and `*`, and says why dividing waits for a later chapter. The questions ask which statements print 20, including `"20"`.

### Lesson 5, Print on One Line, and Comments ↔ Output (print), Comments

- **W3Schools** shows `print` with no output box, so the missing line break, the whole point, is never seen. Its Comments page is clear, and we follow its order.
- **Ours** shows `print` and `println` together with their output and says why the space is inside `"Fuel: "`. Comments end with the practical use, switching a line off, and the practice is exactly that.

### Lesson 6, Chapter Check ↔ the Syntax and Output Code Challenges

- **W3Schools'** challenges have a title and a Check button but no visible task or expected output.
- **Ours** mixes the chapter: name an error, predict a `print` and `println` pair, pick the statements that run (one is a comment holding a broken line), then write a four-line report from nothing.

## Chapter 2, page by page

### Lesson 7, Make a Variable ↔ Variables, Print Variables

- **W3Schools** opens Variables with a list of five types before the first variable, about ten sentences before the first code box.
- **Ours** opens with one variable, `int fuel = 80;`, and reads it part by part: the type, the name, the `=`, the value. Then it prints it. The five types wait until lesson 10, when the learner can already use one.
- **Weaving:** printing a variable that doesn't exist gives `cannot find symbol`, the same error as text without quotes in lesson 3. The page says so, and the reason is the same: Java looked for a name and found none.

### Lesson 8, Change a Variable ↔ Variables (overwrite)

- **W3Schools** shows a value being overwritten with the new value in a comment.
- **Ours** adds what W3Schools leaves out: a variable can use its own value (`fuel = fuel - 15`), and Java works out the right side first. A read-code page follows the value line by line, and a try shows the error from writing `int` twice.

### Lesson 9, Join Text and Values ↔ Print Variables

- **W3Schools** shows `+` joining text and variables, and adding numbers, on the same page, without the case that surprises: text first, then two numbers.
- **Ours** shows `"Total: " + 2 + 3` printing `Total: 23` beside `"Total: " + (2 + 3)` printing `Total: 5`, and says why: Java works left to right, and once the left side is text every `+` joins.

### Lesson 10, Kinds of Values ↔ Data Types, Numbers, Booleans, Characters

- **W3Schools** spreads the types over several pages, with tables of sizes and ranges a beginner doesn't need yet.
- **Ours** shows the five types a beginner uses, one line each with a comment, then the two mistakes that matter: a decimal in an `int` and double quotes for a `char`, each with Java's message and the reason.

### Lesson 11, Names and Constants ↔ Identifiers, Constants (final)

- **W3Schools'** identifier rules, by the study's account, contradict each other in one place, and its `final` page doesn't show the error.
- **Ours** gives the rules once, with three names that follow them, then camelCase and why a meaningful name helps. `final` is shown with Java's message when the value is changed. The practice is a program that won't run because a value that changes was made `final`.

### Lesson 12, Chapter Check ↔ the Variables and Data Types Code Challenges

Mixed questions on tracking a value, choosing a type and text-then-numbers, then a report written from nothing with a constant, a `String` and a changing `int`.

## Chapter 3, page by page

### Lesson 13, Divide Whole Numbers ↔ Arithmetic Operators (/ and %)
W3Schools puts whole-number division in a Note box under a table of seven operators, and never says what `%` is for. We open on the surprise itself (`7 / 2` prints 3), show the fix (`7.0 / 2`), then ask about `11 / 4`. `%` comes with a reason to use it: full rows and the people left over.

### Lesson 14, Which Part Comes First ↔ Operator Precedence
Same order of ideas as W3Schools (multiply first, parentheses, left to right), each with its output. The question asks for `10 - 2 * 3` only after the page has shown the rule.

### Lesson 15, Change a Variable the Short Way ↔ Assignment Operators, Increment and Decrement
W3Schools shows an 11-row table, five rows of it bitwise operators it never teaches, and no output. We show `+=` beside the long form the learner already knows, then `++` and `--` as statements of their own, which sidesteps the prefix/postfix trap W3Schools never mentions.

### Lesson 16, Mix Whole and Decimal Numbers ↔ Type Casting
W3Schools hides the real reason to cast (whole-number division) in a code comment. We show the broken result first (`total / crew` prints 3), then the cast that fixes it.

### Lesson 17, Java's Math Helpers ↔ Math
W3Schools' Math page is mostly bare calls such as `Math.max(5, 10);` that print nothing. Every call here is inside `println`, with its output, and `Math.abs` is glossed as distance from 0 rather than "positive". Left out for now: `pow`, `ceil`, `floor` and `random`.

### Lesson 18, Chapter Check ↔ the Operators and Math Code Challenges
Four questions on this chapter only, then one task that needs `/`, `%` and `+=` together.

## What this taught us for Syntax's guidance

These go into the writing guidance and the lesson brief when they are built (see `../LESSON-ORDER.md` for the first of them):

1. **Show it before you ask about it.** A question asks only about output, an error or a rule that a page before it showed.
2. **Always show the output, and show the real error.** Every code sample gets what it prints. A rule about a mistake comes with the mistake and Java's message.
3. **Open the course by reading the first program line by line.** Say what matters now and name what is for later.
4. **Keep W3Schools' sentence shape:** the code element as the subject, a colon lead-in that says what to look at, one claim per sentence.
5. **Give the why in one sentence beside the rule.**
6. **Weave earlier lessons back in** where the same idea returns, as `cannot find symbol` does in lesson 7.
7. **End each lesson with practice that uses only that lesson**, with a full task and the expected output.
8. **Check every claimed output, not just the exercises.** Writing chapter 4 by hand, two answers were wrong: `"Ares Two".length()` is 8, not 9, and `"Okeke".indexOf("ke")` is 1, not 2. `syntax-course work` would not have caught either, because it proves only workspace solutions. `tools/check_java.py` caught both by running every code sample, question and choice. Syntax should run the code in a question's `before`, in each code-like choice, and in every fence that says "This prints", and compare it with the answer the page gives.

## Still open

- Written by one author (Claude) and checked by a compiler and in the preview, not yet by a learner or a blind reviewer. A blind score against the W3Schools pages, as was done for the guidance trials, is the next check.
- Chapters 3 onward (operators, strings, decisions, loops, arrays, methods) follow the same plan.
- The workspaces were proved with OpenJDK 21 outside Syntax, not with Syntax's own `syntax-course work`, which needs the repo's packages installed. In the preview's own Java, the first exercise and the three error messages were checked by hand; the rest still need the same check.

## First harsh review (30 Dec, 16:20 UTC)

A reviewer read every sentence of chapters 1 and 2 against W3Schools (`reviews/review-1.md`). Verdict: almost, not yet. Commit 0f34b2f51 fixes most of it:

- "parentheses" defined once as the round brackets `( )`, used everywhere after; "lowercase/uppercase" in place of "small letter/capital".
- **statement** is now defined in lesson 2, before lesson 3 relies on it, and the semicolon rule is narrowed to statements inside `main`.
- `cannot find symbol` explained as "a name Java doesn't know", not only "missing quotes".
- The intro gives the chapter's goal, and the weak "which line prints?" question is now "which part would you change to print something else?".
- "Sum" became "calculation"; `=` is said not to mean *equals*; **assigning**, **concatenation** and **keyword** are named when first used.

Still to do from that review: split the five-kinds-of-value page into numbers and the rest, define `char` before the page asks about it, and run a second blind review.
