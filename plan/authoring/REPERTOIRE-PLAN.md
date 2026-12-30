# Plan: the course-writing repertoire, in depth

30 December 2026. Draft PR #741. This plan follows [WRITING-PLAN.md](WRITING-PLAN.md) and replaces its sections 5 to 8. It is for T'jae's yes: nothing in it is built. New research behind it is in [research/09](research/09-code-courses-page-by-page.md), [10](research/10-maths-science-moves.md) and [11](research/11-prompting-and-prose.md). Draft 2's weak pages, rewritten, are in [repertoire-sample/draft-2-rewritten.md](repertoire-sample/draft-2-rewritten.md).

## In one minute

**Draft 2 reads stiffly because it copied the one example we gave it.** That example's text page was titled "What You Just Did" and said "`print()` shows a line of text on the screen." and "The quotes are not shown." Draft 2's page is titled "What You Just Did" and says "`System.out.println` prints a line of output." and "The quotes themselves are not printed." Five of Draft 2's headings are the example's headings, word for word.

That one fact explains most of what went wrong, and what to do:

```
WHAT WE LEARNED                                  WHAT IT MEANS FOR THE PLAN
──────────────────────────────────────────────   ──────────────────────────────────────────────
An AI copies an example's shape and voice far     Every example must be written to the standard
more than its ideas (research 11: Min et al.)     we want, line by line. A stiff example makes
                                                  a stiff course.
One example becomes a template                    Two or three examples, from different topics,
                                                  each with notes on which moves it uses
Only lesson 1 ever saw an example; lessons 2      Every lesson gets an example of its own kind:
to 11 got a 10-line brief, and that is where      opener, new idea, practice, check, project
Draft 2's worst faults are (methods, project)
Rules with counts get obeyed literally, and too   About 8 moves, each with its reason, written
many rules get dropped (research 11: IFScale)     as plain prose, not 12 Weak/Strong lists
"Do first, then name" is half true (research 09)  One framing line, then do, then name. The
                                                  rule underneath: every word sits next to the
                                                  thing it names
```

The rest is the detail: what the AI sees now, every fault traced to its cause, the moves as the AI will read them, what Syntax will send at each call, and before and after pages for Java, maths and science.

## 1. What the AI sees today, call by call

This is the draft guidance on the side branch `authoring-repertoire-draft`, which wrote Draft 2. Sizes are words, counted from the files.

```
CALL                          WHAT SYNTAX ANSWERS                                      WORDS
────────────────────────────  ───────────────────────────────────────────────────────  ─────
blueprint_course              ## The blueprint (what it holds, chapter 1 opens with     ~900
 {subject, topic, learner}       a first success, no plan of the course)
                              ## Lesson types: understand, explore, practise, apply,
                                 master, one line each
                              ## This level, ## This subject, ## Name and picture

blueprint_course {…blueprint} "The blueprint is saved." Next: write_lesson             ~1,950
 → saved                      ## How a lesson is written: 12 rules, each with a
                                 Weak/Strong pair from another subject                   ~850
                              ## The page kinds: 9 kinds, one line and the fields each   ~320
                              ## A first lesson that works, and why (Python, 5 pages)    ~640
                              ## Write this now: the brief for lesson 1                  ~150

write_lesson (lesson 1)       "Saved." Next: write_lesson                               ~180
 → saved                      ## Write this now: the brief for lesson 2
                                 Taught so far: …  Usually next: practise …

write_lesson (lessons 2-10)   the same: a brief of 6 to 10 lines, nothing else          ~180
                              ── no example of a lesson, no moves, no writing guidance ──

write_lesson (lesson 11)      Every chapter is done. Syntax noticed these: …            ~150
```

Three things stand out:

1. **The only finished example arrives once, before lesson 1.** For the ten lessons after it, the AI writes from a short brief and its memory of that one Python lesson. Draft 2's faults sit exactly where that memory runs out: methods taught in a side panel in lesson 10, and a final project that is the same task with the starter removed.
2. **The writing guidance is 12 Weak/Strong lists.** It reads like a style checklist, in clipped bullets. Research 11: a model writes like the prompt it reads ("Match your prompt style to the output you want", Anthropic), and compliance falls as rules pile up, mostly by dropping them.
3. **The brief's rhythm is fixed:** "usually understand", then "usually next: practise", then "apply, then master". Every chapter of every pilot course follows it, because it is the only shape on offer.

## 2. Every fault, traced to what caused it

The faults T'jae named, and the seven left in Draft 2, each with the line in what Syntax sends that produces it.

| Fault | Example | What in Syntax causes it | Fix (section) |
| --- | --- | --- | --- |
| Stiff, one-fact sentences | "Words go inside quotes. Java prints them exactly as written. The quotes themselves are not printed." | The example said "The text goes inside quotes. The quotes are not shown." The course copied its voice. | Examples written to the standard, line by line (5, 9) |
| Headings copied | "What You Just Did", "Printing", "What People Make With Java", "Why Learn It" | All five are the example's headings. One example becomes a template. | Two or three examples per call, notes saying borrow the moves, not the words (8) |
| Subtext that says the title again | "Run Your First Java Program" over "This is a whole Java program. It is ready to run." | A workspace must have a "teach" panel ("Explain the one new thing first."). On a page with nothing new, the AI fills it. | The panel is optional on a first run (7, change C3) |
| "The output panel shows one line:" | lesson 1 | Nothing showed how a tutor says it. The writing list has no example of talking to the learner about what they will see. | The voice section, with its rewrites (6) |
| Exact text beside a full stop | "so it prints `Tickets on sale`." | The task names the text mid-sentence. | Exact text in its own box, in every example (5, 9) |
| Hello, not Hello, World! | lesson 1 | The example started with "Hi there!". | The code opener example starts with Hello, World! (9) |
| The topic swallowed the subject | first rerun: "what A small Java ticket-price program is" | Fixed already: the brief names Java. | Kept |
| Definitions before anything to do | first rerun: "A program is a list of instructions…" | Fixed already for code. Maths and science still open on prose (rerun 2: "Gyms, phone companies and streaming services often offer two or more plans.") | Maths and science openers (9) |
| A question before the idea was taught | first rerun: println asked about after one note | A note beside a line counted as taught. | The record marks it as met beside the code, not taught (7, change C7) |
| Methods, parameters, return and static at once, in a side panel | Draft 2, lesson 10 | Java's guidance says "test printed output until the task calls for a method"; checking the discount at 4 and 5 needs a method, so the AI added one at the last moment. No example shows how a course stages methods. | The Java plug-in tells the blueprint up front; a chapter of its own (7, change C9; rewrite in draft-2-rewritten.md) |
| The project is an exact task | Draft 2, lesson 11 | The subject's "ending" line says "leave the details for the learner", but no example shows what that looks like. | A project example built like freeCodeCamp's labs (8, 9) |
| "Why Java" in the middle of questions | Draft 2, lesson 2 | The example put "Why Python" as page 5 of lesson 1, and Draft 2's lesson 1 was a single workspace, so it most likely slid into lesson 2. | The opener example puts it right after the first run (9) |
| New ideas only beside the editor | `+` to join text, `-` | Same as methods: a workspace panel can teach anything, and nothing says what a panel is for. | Move: one new idea, one section; record change C7 |
| Code in the question's sentence | "System.out.println(3 + 3 + 3 + 3);. What number…" | Each page kind's fields are one line; nothing says where code goes on a keypad. | Moves to page kinds, per subject (5, 7 change C2) |
| A question that does the working | "Price before the if: 7 * 3 = 21. Is 7 >= 5? Yes…" | The brief says practice "takes away a little more help"; the AI put the help in the question. | Move: hand over a little at a time, with where help goes (5) |
| Program and output in one box | "Output: ___" inside the Java box | fill-gaps' one field for text. | Moves to page kinds (5) |

## 3. What the new research changed

Three helpers read real courses and the research on prompting today (research 09, 10, 11). What they found that changes the plan:

**"Do first, then name" is half true.** W3Schools usually opens a page with a definition ("A method is a block of code which only runs when it is called."). Codecademy and Exercism do too. CS50 and boot.dev name a thing after it is used. What every good course shares is not the order: it is that **a definition is one sentence, glued to an example right under it**, and that the first page gives the learner one plain line of framing before they act ("Press the Run button to run the code I wrote for you.", boot.dev). So the move is "every word sits next to the thing it names", and the opener is "one line, then do". A rule of "never define first" would have been a new box.

**Every course stages methods the same way.** No parameters first, then a parameter, then return, on separate pages: W3Schools (three pages), CS50 (parameters, then return in a later section), Exercism's Lasagna (0, then 1, then 2 parameters). Each page opens from the last one's example with one thing changed: "In the previous page, we used the void keyword…".

**Projects fix the structure and free the content.** freeCodeCamp's labs are user stories ("You should create three variables: botName, botLocation…"), each one testable, with the values left to the learner. Their guide: a story gives the outcome "without walking through the solution". Labs never teach anything new.

**Maths opens on a story with two unknowns and plain numbers.** Illustrative Mathematics' warm-up has students test candidate answers before any method ("Decide if each pair of values could be a combination of raisins and walnuts"). Variables are named in words inside the task ("Let x be the pounds of raisins…"), and the term comes last. A graph comes before the algebra (Ontario's own TIPS lesson is "A Visual Cell Phone Problem"). Ontario says "point of intersection", "method of substitution" and "where the costs are equal"; neither Ontario source uses "break-even".

**Science opens on something seen every day, then a hands-on try.** "Whenever we look into a mirror…" (OpenStax). PhET lets students play freely before any direction. The normal arrives as the line angles are measured from, then the law. Ray diagrams are numbered steps (Ontario Science 10, Table 10.1). The SNC2D curriculum itself asks students to "predict … test their predictions … and summarize". The best check is the classic trap: an angle given from the mirror's surface.

**Wrong-answer replies are short and point at the cause.** Duolingo: "Remember that niño is a masculine noun, so the correct definite article to use is 'el'…". Khan Academy's hints form a trail, and Desmos shows what the answer does instead of saying right or wrong.

**How to write guidance a model follows without copying it** (research 11):
- Give the reason with each move: "Claude can generalize from the explanation" (Anthropic).
- Use three to five varied examples, in example tags, and say what each one shows (Anthropic, Gemini). One example, or many alike, gets copied.
- Say what to do, not what to avoid. Naming a banned phrase can prime it.
- Keep the guidance short and free of contradictions: GPT-5 burns its reasoning on reconciling them, GPT-4.1 follows the later of two.
- End with yes/no questions to reread the draft with. Checklist self-review gave a 7.8% gain (TICK); a count gives none.

## 4. The design

```
                ┌───────────────────────────────────────────────────────────────┐
 core MCP       │ moves.md   8 teaching moves: what, when, why, how it looks,    │
 (every subject)│            when it doesn't fit. Plain prose.                    │
                │ voice.md   how a tutor talks; 6 rewrites; questions to reread   │
                │            a lesson with before sending                         │
                └───────────────────────────────────────────────────────────────┘
                ┌─────────────────────┬─────────────────────┬───────────────────┐
 subject        │ code/               │ maths/              │ science/          │
 plug-ins       │  subject.ts         │  subject.ts         │  subject.ts       │
 (one folder    │  pages.md  moves →  │  pages.md           │  pages.md         │
  each, nothing │            page     │                     │                   │
  shared)       │            kinds    │                     │                   │
                │  examples/ 6 roles  │  examples/ 6 roles  │  examples/ 6 roles│
                │   × 2 topics        │   × 2 topics        │   × 2 topics      │
                └─────────────────────┴─────────────────────┴───────────────────┘
 level notes    what the learner brings, and the voice for their age (kept)
                ┌───────────────────────────────────────────────────────────────┐
 each reply     │ the lesson's role → the moves that fit → one example of that │
 (teach.ts)     │ role, rotated → the brief → questions to reread it with      │
                └───────────────────────────────────────────────────────────────┘
 the AI         writes a short plan first (which move on each page, and why),
                then the pages
 Syntax checks  only what is broken or false; guesses become questions
```

**A subject is one folder.** Today a subject is spread across `packages/course/src/teaching/code.ts`, a section of `packages/mcp/directions/subjects.md`, a topic file and the draft example. In the plan, each subject's folder holds all of it, and the MCP asks the folder for "the example for a chapter opener" or "the page kinds for this move". Adding history or languages later means adding a folder, never touching the MCP (rule 4).

**The lesson's role** is worked out by Syntax from where the lesson sits, so the AI never has to name it:

| Role | When | Example it gets |
| --- | --- | --- |
| Course opener | first lesson of the course | a first lesson: one framing line, a first success, then what the subject is |
| New idea | first lesson of a chapter, or any lesson the AI marks as bringing something new | a lesson that opens from the last example with one thing changed |
| Practice | after a new idea | a lesson that hands the work over a step at a time |
| Chapter check | the lesson that ends a chapter | a mixed check where the learner has to pick which idea fits |
| Project | the course's last lesson | a project with fixed requirements and the learner's own content |
| Review | a lesson that brings back an older chapter | a short lesson that mixes old and new ideas in one task |

The lesson types the AI sends (understand, practise, apply, master) stay, so nothing in the course format changes. The role only decides which example and moves come with the brief.

## 5. The moves, as the AI will read them

This is the draft text of `moves.md`. It is written the way a lesson should read, because the AI writes like what it reads. Each move is a choice with its reason, never a requirement. The examples here are short; the example lessons show each move in full.

> **Start where the learner can act.** One line of framing, then something to do with the real thing: run it, change it, drag it, try a number. A word means something once there is a thing for it to name, and an early success makes the learner trust the course.
> In code: "Press Run. The output panel will say Hello, World!" In maths: "FlexFit costs $25 to join and $12 a month. What do 3 months cost?" In science: "Drag the ray so the light bounces off the mirror and hits the target."
> It fits less when the learner already knows the basics. Then start from a problem they can't solve yet.

> **Put every new word next to the thing it names.** Name something in the sentence that points at it: "The 12 is the rate: it's what each month adds." A definition can come first if it is one sentence with its example right under it, the way W3Schools writes "A method is a block of code which only runs when it is called." followed by one. A definition with nothing on screen to point at is the one to leave out.

> **Give each new idea its own section.** A heading that names the idea, a sentence that says what to do with it, the example, and what it gives. Build each example from the one before by changing one thing, so the learner can see what is new. A panel beside the editor or a note on one line can remind them of an idea; teach it on a page of its own first.

> **Show what goes wrong.** Put a line that breaks next to one that works: text without quotes, an angle measured from the mirror, a fee added every month. The mistake is what the learner will actually meet, and seeing it once makes the rule easy to remember.

> **Check it on a case they haven't seen.** A question whose answer is not already on the page tests the idea; one about the example they just read tests their memory. Ask one thing at a time, and put code, equations and diagrams above the question, not inside its sentence. When they get it wrong, say what their answer came from and where to look: "21 is the price before the `if`. Is 7 at least 5?"

> **Hand the work over a step at a time.** First a worked example with each step named, then the same kind of problem with one step left to them, then a whole one. Keep the help out of the question itself: it goes in the reply to a wrong answer, where the learner who needs it finds it.

> **Bring earlier ideas back on purpose.** Later examples use what came before, as real work does: a program that decides still prints, a system of equations still needs substitution. A chapter ends with a mixed check where the learner has to work out which idea each question needs.

> **Make the project theirs.** Fix what it must do, each part something Syntax can check, and leave the names, numbers and theme to the learner. Teach nothing new in it: if the project needs an idea, a lesson before it teaches that idea.

## 6. How a tutor talks: the voice the AI writes in

This replaces the 12-rule writing list. It is short on purpose. Its rewrites lead with the good version, and it ends with the questions the AI rereads its lesson with.

> Write to the learner the way a good tutor talks beside them: to "you", in everyday verbs, saying what they will do and what they will see. Each sentence should help them do the next thing, so leave out welcomes, praise, the plan of the course and anything the title or the example already says. Call each thing by one real name all the way through, and when something has to wait, say so once in plain words: "What these lines mean comes later." Put exact text to type, print or enter in a box of its own, so a full stop is never taken as part of it.
>
> | A tutor says | Instead of |
> | --- | --- |
> | Press Run. The output panel will say: | Press Run. The output panel shows one line: |
> | Put the text inside double quotes. | Words go inside quotes. Java prints them exactly as written. |
> | Without quotes, Java does the sum first, so this line prints 6. | With no quotes, Java works out the sum before printing. Output line 3: 6. |
> | Measure the angle from the normal, not from the mirror. | Angles are measured relative to the normal. |
> | The 25 is paid once, even at zero months. | The constant term represents the fixed fee. |
> | You've already seen everything this program needs. | Nothing new here. Everything this program needs has come before. |
>
> Before you send a lesson, read it as the learner would and answer each question. Rewrite any part where the answer is no.
> - Can a learner who did only the lessons before this one do the first page?
> - Does every new word sit next to something on the page that it names?
> - Is every idea a question or the project needs taught on a page of its own, not only beside the code or in a note?
> - Does each question show a case the lesson didn't work through?
> - Does every line add something the title, the example or the line before it didn't say?
> - Would you say each sentence out loud to someone sitting beside you?

## 7. What changes in Syntax

Every change is to what Syntax tells the AI or how it records and checks, except C3, which changes the course format in one small way.

| | Change | Where | Why |
| --- | --- | --- | --- |
| C1 | `moves.md` and `voice.md` replace `writing.md` | `packages/mcp/directions/` | Section 5 and 6: fewer, reasoned, written in the voice we want |
| C2 | Each subject becomes one folder with `subject.ts`, `pages.md` (which page kind does each move best, and where its code or figure goes) and `examples/` | `packages/course/src/teaching/<subject>/` | Rule 4; the one-line page list made the AI pick kinds by what's listed first |
| C3 | A workspace's panel ("teach") may be left out when the task is only to run and change a program that already works | `packages/course/src/parts/workspace/declaration.ts` | Today it is required ("Explain the one new thing first."), so a first run gets a panel that says the title again |
| C4 | Each brief names the lesson's role and the moves that fit it, in place of "Usually next: practise / apply / master" | `packages/mcp/src/teach.ts` | One fixed rhythm for every chapter |
| C5 | Each reply carries one example of the lesson's role, from another topic, rotated so no two lessons in a row get the same one. The first reply also carries the moves, the voice and the page kinds | `teach.ts`, the subject folders | Only lesson 1 ever saw an example; one example became a template |
| C6 | `write_lesson` takes an optional `plan`: one line per page, the move and why. The next brief shows it, and the final look uses it | `packages/course` actions, `teach.ts` | The AI thinks about why each page is there before writing it; later lessons can build on it. Never refused |
| C7 | An idea met only in a workspace panel or a read-code note is recorded as "met beside the code", and the next brief says so. An idea a lesson teaches leaves "shown, for later" | `packages/course/src/blueprint.ts` | println asked about after one note; methods and `+` taught only beside the editor; "for later" never shrank |
| C8 | After each save, the reply says what Syntax noticed, in words (not "N things to look at"), and asks the six questions | `teach.ts`, `reviewText` | The author was told a count and nothing to act on |
| C9 | Java's notes tell the blueprint: if the project has to be checked on several inputs, give methods their own chapter before it | Java topic notes in the code folder | Draft 2 found out it needed methods one lesson before the end |
| C10 | The intake lengths (INTAKE-AND-UI.md) change the brief in words, using the moves: a Short course keeps the opener, one practice per idea, a mixed check and a small project | the editable intake file | So a short course is short by cutting practice, not by cutting the opener or the project |
| C11 | Mends: a mended lesson keeps its kind; "beside input" says `before`; pages and gaps are counted the same way | the repair answer | The author's own list of what confused them in Syntax |

Checks that refuse stay only for what is broken or false: a wrong answer, code that doesn't run, maths that doesn't close. The light warning for asking before teaching stays, judged per subject and level, and now also fires on an idea that was only met beside the code.

## 8. What the AI will see, call by call

```
CALL                          WHAT SYNTAX ANSWERS                                      WORDS
────────────────────────────  ───────────────────────────────────────────────────────  ─────
blueprint_course {…}          as today, plus the subject's planning notes              ~950
 → asks for the blueprint     (Java: when methods need a chapter of their own)

blueprint saved               Next: write_lesson                                       ~2,300
                              ## How good lessons are built: the 8 moves               ~500
                              ## How a tutor talks: the voice, 6 rewrites              ~300
                              ## Page kinds, by move: which kind does each move,       ~350
                                 where its code or figure goes
                              ## Two example openers, with notes on the moves:         ~800
                                 <example> a code opener in Python </example>
                                 <example> a maths opener on phone plans </example>
                                 "These are from other topics. Borrow the moves,
                                  not the wording or the headings."
                              ## Your next lesson: course opener, the brief            ~150
                              ## Before you send: the six questions                    ~80
                              Next: write_lesson

lesson saved                  Next: write_lesson                                       ~900
                              ## Your next lesson: new idea, chapter 2 of 5
                                 Taught so far … Met beside the code: + to join text
                                 Your plan for the last lesson: …
                              ## Moves that fit a new-idea lesson (3, with why)
                              ## An example new-idea lesson, in JavaScript, with notes
                              ## Before you send: the six questions
                              Next: write_lesson
```

Each later reply is about five times today's, mostly the example. Over an eleven-lesson course that is roughly 7,000 more words for the AI to read, which every app handles easily. It is the price of the AI seeing a good lesson of the right kind every time it writes one.

**The same moment, before and after: the brief for Draft 2's methods lesson.** Before, reconstructed from `briefOf` with Draft 2's blueprint:

```
Chapter 4 of 4: "Price a New Order". At its end the learner can write the rule for a new
order, calculate the total and check it on both sides of five tickets.
Taught so far: …; if; >=; changing a stored value; testing both sides of a boundary.
Open the chapter with something to do that needs its new idea, using what chapter 3 taught:
decide with if.
This is the chapter's first lesson, so it is usually understand: The learner meets a new
idea, explained beside an example they can follow, then uses it. …
The course ends with its goal, done alone in a fresh case: …
When you send it, say in "taught" what it explained, and in "later" what it showed …
```

Nothing tells the AI that methods are about to arrive, that they are three ideas, or what a good methods lesson looks like. After, with the blueprint already giving methods a chapter (C9):

```
## Your next lesson: a new idea
Chapter 4 of 5, "Reuse the Rule". Its first lesson.
Taught so far: …; if; >=; changing a stored value.
Your plan for the last lesson: 1 mixed check: choose which idea …
Met beside the code, not yet on a page of their own: none.

## Moves that fit
- Start where the learner can act: open from the last chapter's program, with one thing
  changed. …why…
- Give each new idea its own section: one idea per lesson here, built from the last
  example. …why…
- Check it on a case they haven't seen. …why…

## An example new-idea lesson, from another topic (JavaScript), with notes
<example>
Lesson: Give a Function a Name
1 write-code  "Last time you printed a greeting twice, with two copies of the same line.
              Press Run, then add one more call to greet() and run it again."
              Note: opens from the last lesson's program, changed in one place.
2 text        ## Make a Function   Use function and a name to wrap lines you want to
              reuse: [code]   ## Call It   Write its name and () to run it: [code + output]
              Note: one idea per heading; parameters and return wait for their own lessons.
3 choose-one  a new program that calls greet() three times: how many lines print?
…
</example>

## Before you send
(the six questions)
```

## 9. Before and after: the opening of each pilot course

**Java.** Draft 2's first lesson and its rewrite are in [repertoire-sample/draft-2-rewritten.md](repertoire-sample/draft-2-rewritten.md), section 1. The shape:

```
BEFORE (Draft 2)                                AFTER
───────────────────────────────────────────     ───────────────────────────────────────────
workspace "Run Your First Java Program"         workspace "Hello, World!"
  panel: "This is a whole Java program.           Press Run. The output panel will say:
          It is ready to run." ## Run It            [Hello, World!]
          ## Change It                            Now make it say this, and run it again:
  task: "…so it prints `Tickets on sale`."          [Hello, Java!]
                                                  panel: "Your code goes inside main. …
                                                          What they mean comes later."
text "What You Just Did" (next lesson)          text "Why Java", right after the first run
```

**Maths** (Grade 10, comparing plans). Before, the second pilot rerun's first lesson:

> Page 1, text, "Why compare pricing plans?": "Gyms, phone companies and streaming services often offer two or more plans. … In this course you write each plan as a linear equation, find the amount of use where the two plans cost exactly the same, and use that point to decide which plan is cheaper for you."
> Page 2, text, "A plan written as $C = mx + b$": "Let $x$ be the number of months and $C$ the total cost in dollars. Then $C = 12x + 25$. 12 is the rate … It is the slope $m$."

Two pages of reading, a plan of the course, and slope and intercept named before the learner has worked out a single price. After, as the maths opener example would show it:

```
Lesson: Which Plan Costs Less?
1 keypad      FlexFit costs $25 to join and $12 a month. What do 3 months cost?
              If they give 36: "That's 3 months at $12. The $25 to join is paid once, on top."
              If they give 37: "That's one month. Each month adds another $12."
2 keypad      PayGo has no joining fee and costs $17 a month. What do 3 months cost?
3 choose-one  For 3 months, which plan costs less?   PayGo ($51) · FlexFit ($61)
4 choose-one  For 8 months?   FlexFit ($121) · PayGo ($136)
              Why: "FlexFit's fee is paid once, so the more months, the less it matters."
5 text        ## A Plan as an Equation
              Let x be the number of months and C the cost in dollars. FlexFit is:
                  C = 12x + 25
              The 12 is what each month adds. The 25 is paid once, even at x = 0.
              ## Your Turn Next
              Somewhere between 3 and 8 months, the cheaper plan changes. The next
              lessons find exactly where.
6 keypad      Write PayGo's cost as an equation: C = ___        (17x)
```

The learner works out four real prices before seeing a letter, and the equation names what they just did. The words are Ontario's ("point of intersection", "where the costs are equal", "method of substitution") when those ideas come.

**Science** (SNC2D, plane mirrors). Before, the second pilot rerun's first lesson:

> Page 1, text: "When light hits a flat mirror, it bounces off. This is **reflection**. … In this course you will predict that direction. You will draw one extra line on the diagram, measure angles from it, and use one rule — the law of reflection — to find where the light goes."
> Page 2, plot: a diagram with every part already labelled, to look at.

After, as the science opener example would show it:

```
Lesson: Aim the Light
1 plot        A torch shines at a mirror. Drag the end of the ray so the light bounces off
              the mirror and hits the target.                       (checked where it lands)
2 choose-one  Predict: the torch moves lower and shines more steeply at the mirror. Where
              does the light go?   steeper up the other side ✓ · flatter · straight back
3 text        ## The Normal
              Draw a line straight out from the mirror where the light hits, at right
              angles. That line is the normal. Measure every angle from it.  [figure]
              ## Angle In, Angle Out
              The light leaves at the same angle from the normal as it arrives: in at 30°,
              out at 30° on the other side.
4 plot        A new ray arrives 40° from the normal. Draw where it goes.
5 keypad      A ray meets the mirror at 25° to the mirror's surface. What is the angle of
              reflection?   (65)
              If they give 25: "25° is measured from the mirror. Start at the normal
              instead: 90° − 25°."
```

The learner aims light before any word is named, predicts before the rule, and meets the classic mistake (an angle from the surface) on the last page. Ray-diagram steps come later as numbered steps, put in order, the way Ontario Science 10 sets them out, and the course follows the curriculum's own "predict, test, summarize".

## 10. The example library

Each subject gets an example of every role. The three roles that come up most (opener, new idea, practice) get two topics each, so a course is never shown an example in its own topic, and two lessons in a row don't get the same one. Every example is a whole lesson, written to the standard of section 6, with one note per page saying which move it uses and why.

| Role | Code | Maths | Science |
| --- | --- | --- | --- |
| Course opener | Python: Hello, World! · JavaScript: a first console.log | Phone plans (linear) · Tiles and area (quadratics) | Mirrors · Mixing solutions (reactions) |
| New idea | Python: a function · JavaScript: an if | Substitution · Factoring | The normal · Balancing an equation |
| Practice | Python: loops, faded · JavaScript: strings, faded | Solving for one letter, faded · Expanding, faded | Ray diagrams, numbered steps · Naming compounds |
| Chapter check | mixed: print, if, functions | mixed: graph, substitute, decide | mixed: predict, draw, measure |
| Project | a quiz bot with the learner's own questions | the learner's own two plans to compare | explain a device (a periscope, a car mirror), as SNC2D asks |
| Review | an old idea inside a new task | substitution inside a word problem | the normal inside a curved-mirror case |

That is 9 lessons per subject, 27 in all. They are the bulk of the work, and the part that decides the quality, because the AI will write the way they read. Each is checked against section 6's questions and read by T'jae before it ships.

## 11. Course length, from the intake design

The intake design asks how long a course should be: Short, Long, XL or Extreme. In the prompts, each length decides which moves are kept, never a number of chapters or pages:

| Length | What the brief says, in words |
| --- | --- |
| Short | Keep the opener, one practice per new idea, a mixed check and a small project. Cut extra practice and review lessons first. |
| Long | As the moves suggest. |
| XL | More practice before each mixed check, and a review lesson whenever an older chapter's idea comes back. |
| Extreme | A research step first: the AI reads how strong courses teach this topic and sends what it found. The brief then names that order of ideas and the mistakes those courses warn about. |

The intake design's Short line says "Usually one or two chapters". That is a count, which your rule 2 rules out. I suggest the words above in its place; it is your call.

## 12. How we will know it works

| Measure | How | Draft 2 | Aim |
| --- | --- | --- | --- |
| The first page has the learner act | every course in the pilot | Java yes; maths and optics no | all three |
| Copied wording | headings and sentences shared with any example | 5 headings, word for word | none beyond common words |
| Ideas met only beside the code before a question or the project needs them | from the record (C7) | 3: `+`, `-`, methods | none |
| A question that puts code in its sentence or does the working | reading every question | at least 3 | none |
| The blind review's two new rows: Introduces, Writing | scored 0 to 2 with quotes | not yet scored | 2 on both, in all three |
| Your read | three first lessons, before and after, unlabelled | | you pick the after |
| Words Syntax sends per lesson | counted from the replies | ~180 | under ~1,000 |
| A small model | the same pilot on Alpha, after your yes | | no worse than the strong one by more than one point a row |

## 13. Order of work, and what needs your yes

```
1  moves.md and voice.md (C1)                                     ← writing, the core
2  the opener example for each subject, read by you first        ← sets the standard
3  subject folders and page kinds by move (C2); the rest of the 27 examples
4  teach.ts: role, moves, rotated example, plan, questions (C4–C6, C8)
5  record and checks (C7), Java planning note (C9), mends (C11), panel optional (C3)
6  rerun the three pilots; blind review; your read
7  the intake lengths (C10), when the intake is built
```

Steps 1 to 6 change only what Syntax tells the AI and how it records and checks, plus one small course format change (C3), all on PR #741. Nothing is merged or released. Step 2 stops for your read before the other 24 examples are written, since they will all copy its standard.
