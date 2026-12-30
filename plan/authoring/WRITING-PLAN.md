# Plan: teach the AI to build good courses, instead of boxing it in

30 December 2026. Draft PR #741. **The next plan, in more depth, is [REPERTOIRE-PLAN.md](REPERTOIRE-PLAN.md); it replaces sections 5 to 8 below.** This is a plan for T'jae's yes. One small piece of it was tried, so the change can be seen in a real lesson (section 6). Nothing else is built yet.

## In one minute

The Java course reads badly because of what Syntax tells the AI, not because the AI is weak. Syntax hands it rules ("open with a text page", "usually next: practise", "2 new words is the most") and almost no examples of a good lesson. So the AI fills the shape it was given with flat, explaining prose.

Good courses do the opposite of what Syntax asks. W3Schools shows a program and its result before it explains a word. freeCodeCamp's first step has you print "Hi there!". Then they name what you did, one idea per heading, each with its example and output, and check it with a quick question.

The fix is a **repertoire**: a library of teaching moves and finished example lessons, written to the standard we want, with the reason for every page. Each subject brings its own. Syntax hands the AI the right example at the right moment, and the AI thinks about why each page is there. Rules that only box the AI in come out.

I tried one piece of this: one example first lesson, for code, served with the first brief. The same strong AI then wrote this opening:

```
BEFORE                                           AFTER (one example lesson added)
───────────────────────────────────────────────  ───────────────────────────────────────────────
Page 1  text: "A program is a list of            Page 1  read-code: a program that prints
        instructions ... Java is one language            "Welcome to the ticket kiosk", with a
        for writing those instructions                   change to try. The lines around main:
        precisely. ... First piece: making a             "Every Java program needs these lines
        program show a result."                          around it. What the words mean comes later."
Page 2  read-code: every line explained,         Page 2  text: ## Printing  ## Quotes  ## The Semicolon
        "Every Java program sits inside a                each a sentence, a code block, its Output
        frame like this."                        Page 3  choose-one on a NEW case:
Page 3  choose-one: "In the program you                  println("3 + 4") → 3 + 4, not 7
        just read, what is the first line?"      Page 4  fill-gaps: make it print Tickets: 2
Pages 4-5  two more questions about the          Page 5  text: ## What Java Is  ## What People
        same program                                     Use It For (list)  ## Why Learn It (list)
```

## 1. What a learner meets now, page by page

The first lesson of the Java course from the first rerun, "What a Java Program Is":

| Page | Kind | What the learner sees | What is wrong | What in Syntax causes it |
| --- | --- | --- | --- | --- |
| 1 | text | "A program is a list of instructions a computer follows, one after another. Java is one language for writing those instructions precisely." | It explains before the learner has seen anything. Three flat paragraphs, no heading, no example. "Precisely" does nothing. | The brief says: "Open with a text page that says what … is, what people use it for and why it is worth learning, in a few short paragraphs." |
| 1 | text | "That is the program you will build here … First piece: making a program show a result." | It talks about the course, not the subject, and signposts. | The brief passes the course's topic as the subject's name: "says what **A small Java ticket-price program** is". The check that catches talk about the course skips the opening page. |
| 2 | read-code | "Every Java program sits inside a frame like this." | "Frame" is a made-up word. The learner has not run or changed anything yet. | Nothing tells the AI to use real words. No example shows how a good course handles the lines around `main`. |
| 3 to 5 | choose-one ×3 | "In the program you just read, what is the first line of output?" | Each question asks about the example they just read, so it tests memory, not understanding. All three are picks. | The brief says "one easy question about only that example". |
| Lesson 3 | workspace | Write a whole program in an editor. | The first time they type code, it is a whole program. | The small code editor (write-code) runs JavaScript, TypeScript, Python and HTML, not Java. Java only has the full-screen workspace. |

Across all three courses the same things repeat: the opening explains in prose; "In this course you will …" appears in maths and optics too; every lesson follows the "usually next" order; checks are mostly picks.

## 2. How good courses open, and the pattern under them

| Course | The first thing the learner meets | How a new term arrives |
| --- | --- | --- |
| W3Schools, Java Intro | A heading "What is Java?", one sentence, "It is used for:" and a list, then "Why Use Java?" and a list, then **an example program and its Result** with "Try it Yourself". | On the Output page: "Print Text", one sentence, an example, Try it Yourself. Then "Double Quotes": one sentence, an example. Then "The Print() Method". A heading per idea, a sentence or two, an example. Questions come at the end, on that page's ideas. |
| freeCodeCamp, first JavaScript workshop | Step 1: "Add a `console.log()` statement that outputs the string "Hi there!" to the console." The learner writes code in the first seconds. | Each step is one instruction and one line of code. Theory comes in short lectures beside the workshops. |
| boot.dev, Python | "This is probably your first Python project … Nice. We're building BookBot." Short paragraphs, a list of three goals, then numbered steps with code. | Instruction first, then the code block to run. |
| Codecademy, Java Introduction | The course runs your first Java code early, and its first project, "Planting a Tree", has you write a program from scratch. | (The lessons need an account; only the outline was readable.) |

Under all of them is the same shape, in any subject:

```
   DO  ──▶  SEE  ──▶  NAME  ──▶  EXPLAIN  ──▶  CHECK  ──▶  USE AGAIN
  (run,    (the      (one     (a heading per  (a new     (later lessons
  change,   result)   short    idea: sentence,  case, not   need it, and
  drag)              sentence) example, result) the same)   say so)
```

In maths that is "Gym A costs 25 to join and 12 a month: what do 3 months cost?" before "$C = 12x + 25$". In science it is dragging a ray on a mirror before the word "normal". The shape travels; the words do not.

## 3. The root cause: rules instead of a repertoire

```
WHAT THE AI GETS NOW                               WHAT IT DOES WITH IT
─────────────────────────────────────────────────  ───────────────────────────────────────
"Open with a text page that says what X is …"   →  prose first, three paragraphs
"Then one easy question about only that example" → recall questions
"Usually next: practise / apply / master"        →  the same lesson order every chapter
"Say what it is, then show it" + a definition     →  "A program is a list of instructions…"
   as the strong example
A list of page kinds, one line each               →  picks the first kinds listed
Notes: "2 new words is the most", "3 sentences    →  squeezes words out, avoids lists and
   and about 30 words are the most", "2 picks"       headings, writes around the counters
No finished example of a good lesson              →  nothing to aim at
```

Each rule was added to stop one bad course. Together they are a box: the AI learns the shape of the rules, not how to teach. A model writes like what it last read, and what it reads from Syntax is a list of short orders.

## 4. Why "what does it print?" came before println was taught

In the first rerun, `println` was explained, but only inside a note on line 3 of the walkthrough, among notes on `class` and `main`. Syntax's record counted that note as teaching, so the light warning stayed quiet. The record worked as built; the structure was wrong. The learner never got a section that said what `println` does, with an example and its output, before the question.

The fix is in the repertoire (an idea is explained in a section of its own before it is asked about) and in the record: a walkthrough note can show a line, but it only counts as teaching when the lesson also has the idea in a section of its own. That keeps the warning light, and judged per subject.

## 5. The repertoire, layer by layer

```
                       ┌──────────────────────────────────────────────┐
  core (every subject) │ A. Teaching moves: what each is for, when,    │
                       │    why, and what it looks like done well      │
                       └──────────────────────────────────────────────┘
                       ┌──────────────┬──────────────┬────────────────┐
  subject plug-ins     │ code         │ maths        │ science        │
  (one folder each)    │ B. example   │ B. example   │ B. example     │
                       │    lessons   │    lessons   │    lessons     │
                       │ C. its moves │ C. its moves │ C. its moves   │
                       │  → page kinds│  → page kinds│  → page kinds  │
                       └──────────────┴──────────────┴────────────────┘
  level files          D. voice and what the learner brings (Grade 10, beginner adult …)
                       ┌──────────────────────────────────────────────┐
  the brief            │ E. the right example at the right moment,    │
                       │    and what was taught so far                │
                       └──────────────────────────────────────────────┘
  the AI               F. plans the lesson: which move on each page, and why
  Syntax's checks      G. only what is broken or false; the rest are questions
```

**A. Teaching moves (core).** A short catalogue in plain words. Each move has: what it is for, when it fits, why it works, and a weak and a strong version. For example:
- *Try it first*: the learner does something small before anything is named.
- *Name what happened*: one sentence that names the thing they just saw.
- *One idea, one section*: a heading, a sentence or two, the example, its result.
- *Check on a new case*: a question whose answer they have not just read.
- *Faded example*: a worked example, then the same with one step left to them.
- *Spot the mistake*, *predict then run*, *mixed review*, *own project*.

None is required. They are what the AI chooses from, with the reasons to choose.

**B. Example lessons (per subject).** Finished lessons, written by us to the standard we want, with a line under each page saying why it is there. A first lesson, a chapter opener, a practise lesson, a chapter check and a final project, for code, maths and science. They are in a different topic from the course being written (Python for a Java course), so the AI borrows the moves and writes its own words. This is the piece tried in section 6.

**C. Moves to page kinds (per subject).** Each subject file says which page kind does each move best, and why. Code: *try it first* is a runnable editor. Maths: a keypad on a familiar case, or a plot to move. Science: a plot to drag, or a prediction. This replaces today's one-line list of page kinds.

**D. Level files.** What the learner brings and the voice: an adult beginner is not spoken to like a child; Grade 10 uses the class's own notation and words.

**E. The right example at the right moment.** The first lesson gets the first-lesson example. A chapter's opener gets the opener example. A check gets the check example. Each brief stays small, because only the example for the next lesson is sent.

**F. The AI plans first.** Before the pages, the AI says in a few lines what the learner will do on each page and why. Syntax keeps it with the lesson, so the next lesson and the review can read it. It is never refused.

**G. Checks become questions.** What is broken or untrue stays refused: a wrong answer, code that does not run, a maths sign that never closes. Every guess about teaching becomes a question to reread the page with ("Could a learner answer this from what this page shows?"), never a number. All counts come out (rule 2).

**Gaps in the page kinds this needs.** These are product changes, so each needs your yes:
1. **Java in the small editor** (write-code), so a Java learner can run one line in the first seconds, as JavaScript and Python learners already can. Today Java only has the full-screen workspace.
2. **Going back a page in a lesson.** I checked: nothing is switched off. The lesson can only move forward (decision N67), and the header arrow leaves the lesson. Going back needs a small new feature: a "back" action in the lesson engine and a button beside Continue.
3. **Diagrams for science** beyond the plot, for ray diagrams that are only looked at.

## 6. The first sample: one example lesson added

I wrote one example first lesson for code (in Python, `packages/mcp/directions/repertoire/code.md`), served only with the first lesson's brief, and rewrote the writing directions as reasons instead of orders. A fresh strong AI then wrote the Java course's first chapter. Its first lesson, as saved:

```
Print a Line
│
├─ 1 read-code   "This program prints one line: Welcome to the ticket kiosk."
│                Change to try: "Tickets on sale now", and the output changes with it.
│                The lines around main: "Every Java program needs these lines around it.
│                What the words mean comes later. Your statements go inside main."
├─ 2 text        ## Printing      System.out.println prints one line of text on the screen.
│                                 System.out.println("Hello");   Output: Hello
│                ## Quotes        The text to print goes inside double quotes. The quotes are not printed.
│                ## The Semicolon One instruction in Java is a statement. Each statement ends with ;.
├─ 3 choose-one  What does System.out.println("3 + 4"); print?   3 + 4 ✓ · 7 · "3 + 4"
│                (a case the learner has not seen)
├─ 4 fill-gaps   Make the program print Tickets: 2     System.out.___("Tickets: 2")___
└─ 5 text        ## What Java Is   ## What People Use It For (a list)   ## Why Learn It (a list)
```

What got better: headings, an example and output under every idea, a question on a new case, the "what is Java" page after the first success, no talk about the course, no made-up words. What is still missing: the learner cannot run anything in Java in the first seconds, because there is no small Java editor (gap 1).

The full sample is in `plan/authoring/repertoire-sample/`, next to the course it replaces.

## 7. How we will know it works

| Measure | How |
| --- | --- |
| First seconds | Does page 1 have the learner do something? Read from every course in the pilot. |
| Structure | The blind review gets two new rows: *Introduces* (do, see, name, explain) and *Writing* (plain words, a heading per idea, an example under each, no talk about the course). Scored 0 to 2 with quotes, like the other rows. |
| Your eye | You read three first lessons, one per subject, before and after, without being told which is which. |
| Small model | The same pilot with a small model, which needs Alpha after your yes. |
| No box | Count how many notes Syntax gives per course, and how many it refuses for guesses. Both should fall to near zero. |

## 8. Order of work, and what needs your yes

```
1  Moves catalogue (A) and example lessons for code, maths, science (B)     ← the core; writing work
2  Subject files map moves to page kinds (C); level files (D)
3  The brief picks the example for the next lesson (E); the AI's plan (F)
4  Turn guess-notes into questions; take out every count (G)
5  Rerun the three pilots; blind review with the new rows; your read
6  Product gaps: small Java editor, back a page, science diagrams         ← each needs your yes
```

Steps 1 to 5 change only what Syntax tells the AI and how it checks, on PR #741. Step 6 changes what learners see, so each part waits for your yes. Nothing is merged or released.

## 9. What the next two samples showed

After the first sample, the example lesson was fixed (branch `authoring-repertoire-draft`, commit 3e23265) and a fresh strong AI wrote the course twice more: chapter 1 alone, then the whole course. The whole course is [repertoire-sample/ticket-prices-in-java-draft-2.md](repertoire-sample/ticket-prices-in-java-draft-2.md), and it plays from a link (see that folder's README).

```
                        RERUN 1 (today's PR)        DRAFT 2 (draft guidance)
First thing to do       lesson 3                    page 1: run a program, change what it prints
Opening page            prose on "a program"        none; "What You Just Did" comes after the run
Made-up words           "frame"                     none
Talk about the course   "First piece:"              none
Lessons refused         1 of 12 (rerun 2)           0 of 11
```

Two more causes, found while reading:
- **The course's topic was used as the subject.** The first brief said "what A small Java ticket-price program is", so the opening talked about a kiosk, not Java. The draft names the subject (Java) instead.
- **"None gives None"** in the first rerun's page-by-page file was the file printer reading a test on printed output. The course itself was right; the printer is fixed.

What is still wrong in draft 2, and the layer of the plan that answers it:

| Fault | Where | Layer |
| --- | --- | --- |
| Methods, `return`, parameters and `static` arrive together, only in the panel beside the editor, one lesson before the end | Ch 4, lesson 10 | B (a chapter-opener example) and C (when a workspace may bring in a new idea) |
| The final project is an exact task, not the learner's own | Ch 4, lesson 11 | B (a project example that leaves names, prices and story to the learner) |
| "Why Java" sits between questions in lesson 2 | Ch 1, lesson 2 | B (it ends the first lesson after the first success) |
| Joining words and a number with `+`, and `-`, are taught only beside the editor and used at once | Ch 2, lesson 5 | C |
| Code typed into a question, and code shown as text instead of a code figure | Ch 1 lesson 3; Ch 2 lesson 6; Ch 3 lessons 8 and 9 | C (each page kind says where its code goes) |
| A question that works most of the answer for the learner; a question that asks two things | Ch 3, lesson 8 | A (check on a new case; one question, one answer) |
| Program and output in one fill-gaps box | Ch 2, lesson 4 | C |
| A first line that only says the title again: "Run Your First Java Program" over "This is a whole Java program. It is ready to run." (T'jae: it keeps coming back) | Ch 1, lesson 1, and often elsewhere | A (writing guidance: the draft now names it as a line to leave out) |

What the author found confusing in Syntax itself:
- Syntax says "N things to look at when the course is finished" after a save, and does not say what they are until the end.
- "Shown, for later" never shrinks: println stayed "for later" after a lesson taught it.
- Mending a lesson drops its kind unless it is sent again; the fix for code in a question says "beside input" where it means the page's `before`; fill-gaps counts gaps from 1 while pages count from 0.
- The workspace guidance asks for a function to test, while the Java notes say to test printed output.

These go in step 4 of the order of work. None of them needs a new rule.

### Stiff lines in draft 2, and how a tutor would say them

T'jae: "the writing's still weird". The cause is partly the draft guidance itself, which said "Short sentences, one fact each", so the AI wrote clipped, definition-style lines. The draft now asks for a tutor's voice instead ("Talk to the learner like a tutor beside them"), with these as its kind of example.

| Draft 2 says | A tutor would say |
| --- | --- |
| "This is a whole Java program. It is ready to run." | (nothing: the title already says it) |
| "Press Run. The output panel shows one line:" | "Press Run. The output panel will say:" |
| "The words the program prints are the ones inside the quotes, "Hello". Change them, press Run again, and the output changes too." | "Change the words in the quotes and press Run again. The output changes with them." |
| "System.out.println prints a line of output. What it prints goes inside the brackets." | "System.out.println shows a line on the screen. Put what it should show inside the brackets." |
| "The ; at the end closes the statement. A statement is one instruction. Leave it out and Java will not run the program." | "Each instruction, called a statement, ends with ;. Leave it off and Java won't run your program." |
| "A number needs no quotes. Output line 2: 3. Each println starts a new line, so the 3 sits under the words." | "Numbers don't need quotes. Each println starts a new line, so 3 shows up under the words." |
| "With no quotes, Java works out the sum before printing. Output line 3: 6, the price of two tickets." | "Without quotes, Java does the sum first, so this line prints 6." |
| "A variable is a named place that keeps a value for later lines." | "A variable gives a value a name, so later lines can use it." |
| "= stores the value on the right in the variable on the left. It is an instruction, not a question." | "= puts the value on the right into the variable on the left. It doesn't ask whether they're equal, the way it does in maths." |
| "The two lines above print nothing. Output appears only when println runs:" | "Saving a value doesn't show anything. You only see output when println runs:" |
| "A rule can look right and still be wrong at the edge. Run it for the last order that should not get 2 off and the first one that should." | "A rule can look right and still go wrong at exactly 5. Try 4 tickets, which gets no discount, and 5, which does." |
| "Nothing new here. Everything this program needs has come before:" | "You've already seen everything this program needs:" |

**Hello World first.** For a beginner programming course, the draft example now suggests opening with a program that prints `Hello, World!`, as most courses do, with the course's own story (tickets) once the basics are in. It is a suggested default, not a rule: a person who asks for another start gets it.

**A gentler first coding page.** T'jae found that opening straight onto the code page feels abrupt. Three mock-ups of showing the question first and the code a click later are in a design canvas (linked from the PR). The pick: the code waits as a narrow strip at the right and slides in, so the question never moves. Not built until T'jae chooses.

### Side by side: our "What You Just Did" page and W3Schools

T'jae: "the text is just really, really hard to read". The page below is the one they quoted. W3Schools' Java Output and Java Syntax pages teach the same three ideas.

```
W3SCHOOLS (Java Output, Java Syntax)             DRAFT 2, "What You Just Did"
──────────────────────────────────────────────   ──────────────────────────────────────────────
Print Text                                       What You Just Did      ← a title with no meaning
  one sentence: use println() to print text        Printing             ← a second title
  [example box]  [Try it Yourself]                 "System.out.println prints a line of output.
                                                    What it prints goes inside the brackets."
                                                                        ← two facts the example shows
                                                   [example] Output: Tickets on sale
Double Quotes                                    Quotes
  one sentence: text goes inside double quotes     "Words go inside quotes. Java prints them
  one sentence: without them, an error              exactly as written. The quotes themselves
  [example: a line that works, one that fails]      are not printed."   ← three facts, no example
Note: each statement ends with a semicolon       The Semicolon
                                                   "The ; at the end closes the statement.
                                                    A statement is one instruction. Leave it out
                                                    and Java will not run the program."
                                                                        ← a definition nobody needs
                                                                          yet, and no example
```

What W3Schools does that we don't:
1. **Each section opens with what to do,** in one plain sentence ("use…", "wrap… in…"), not a description of how Java behaves.
2. **The example does the explaining.** The words don't repeat what the box already shows.
3. **It shows what goes wrong:** a line without quotes, next to one with them. A learner remembers the mistake better than the rule.
4. **Small facts are asides,** like the semicolon, not sections of their own with a definition.
5. **Nothing is named before it is needed.** "Statement" never appears on a first page.

The same page, rewritten that way:

```
## Printing
Use System.out.println() to show text on the screen:

    System.out.println("Hello, World!");

The output panel will say:

    Hello, World!

## Quotes
Put the text inside double quotes. Without them, Java stops with an error:

    System.out.println("This works");
    System.out.println(This does not);

End each line of code with a semicolon (;), as above.
```

**The highlighted full stop.** In lesson 1 the task said "so it prints `Tickets on sale`." with the full stop right after the code. A learner can't tell whether the full stop is part of what to print, and if they type it, the test marks it as wrong. Syntax draws this correctly. The fault is in the writing, so the guidance now says: exact text to type or print goes in a code box on its own line, never mid-sentence beside a full stop.

These two rules are now in the draft guidance: "Start each section with what to do" (with the semicolon line above as its example), and the code box for exact text.

## Appendix: the draft given to the AI in section 6

- `packages/mcp/directions/repertoire/code.md`: the example first lesson, with why each page is there.
- `packages/mcp/directions/writing.md`: "Let them do it first, then name it", "Lay a page out like a good tutorial", "Use the real word, or none", "Plain words only".
- `packages/mcp/directions/blueprint.md` and the first brief: the first lesson starts with something to do; what the subject is comes after the first success, with a heading and a short list each, and nothing about the plan of the course.

These drafts are on the branch `authoring-repertoire-draft`, not on the PR, until you have read this plan.
