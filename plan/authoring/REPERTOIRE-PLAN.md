# Plan: the AI decides what each lesson is for, then writes it

30 December 2026. Draft PR #741. For T'jae's yes: nothing here is built. This is the second version of this plan. The first gave every kind of lesson a finished example from another topic. T'jae rejected it: a different topic doesn't stop copying, and the real fault is examples and a structure that leave the AI no thinking to do. This version starts from that.

The evidence is in [trial-intent/](trial-intent/README.md): four fresh AIs wrote the same lessons on the old guidance and on the new, and a fifth scored them without knowing which was which. Research behind it: [research/12](research/12-intent-first.md) (how experts plan, why AIs copy), and [09](research/09-code-courses-page-by-page.md), [10](research/10-maths-science-moves.md), [11](research/11-prompting-and-prose.md) from earlier today.

## In one minute

An AI copies when copying is the only thing it has to work with. Syntax gives it a short brief, a list of rules and a finished lesson, and no learner to think about. The likeliest next text is then the finished lesson again, with new nouns. That's what happened twice: Draft 2 copied its Python example's headings and stiff lines, and in today's trial a fresh AI on the same guidance reproduced the line T'jae rejected, "What they mean comes later.", almost word for word.

The redesign takes the finished lessons away and gives the AI decisions to make instead. Before it writes a page, it says who the learner is right now and what they'll get wrong, what they'll be able to do after, the question that would prove it, what makes the idea feel needed, and what to leave out. The pages come from those answers, and every sentence has to do a job.

```
                   OLD GUIDANCE              NEW, VERSION 1            NEW, VERSION 2
                   (one example lesson,      (decide first, sentence   (version 1 + the fixes
                    12 rules)                 jobs, worked decisions)   from its trial)
Java, blind score   5 and 4 / 12             7 / 12                    9 / 12
Maths, blind score  5 and 6 / 12             10 / 12                   10 / 12
Copied lines        "What they mean comes    one sentence, from the    none: no run of six
                    later." twice; a "Why    guidance's own example    words matches the
                    Java" brochure page                                guidance
Methods lesson      method, parameter and    the same four ideas in    only calling a method;
                    return in one page       one note                  writing one is the next
                                                                       lesson's one new thing
```

The old guidance was scored twice, once against each new version, and its score moved by one point between the two reviews; read each score as give or take one.

Version 1's lessons still had faults (section 3). Version 2 fixed each one and was tried the same way (section 4). The next step is to build it into Syntax and rerun the three pilots, which waits for your yes.

## 1. Why the AI copies: the causes, from first principles

```
WHAT THE AI HAS WHEN IT WRITES A LESSON          WHAT IT CAN DO WITH THAT
──────────────────────────────────────────────   ──────────────────────────────────────────────
a finished example lesson                         continue the example: its order, headings and
                                                  lines, with this course's nouns
                                                  (Min et al.: examples teach "the overall format
                                                  of the sequence", barely their content)
a brief: "usually understand: explain beside     fill the slot: every chapter opens the same way
 an example, then ask"
12 rules, each a Weak/Strong pair                 avoid the Weak lines, which is not the same as
                                                  writing a good one
no picture of the learner: only a list of        nothing to reason from, so nothing to decide
 "taught so far"
no question to answer before writing             it starts writing at once, and the first
                                                  thing it reaches for is the pattern it just read
```

Four causes come out of this:

1. **It sees finished pages without the reasons that produced them.** A finished page shows what a good lesson looks like, not why it is that way. With nothing else, the AI copies the look. Changing the example's topic only changes the nouns.
2. **It has no learner to reason about.** "Taught so far: println; quotes; …" says what was covered, not what the learner can do or will get wrong. Expert teachers plan the other way around: Leinhardt and Greeno found experts start by "finding out what students already knew", while novices "wanted to know where the class was" (research 12).
3. **The decisions are made for it.** The brief says which kind of lesson comes next and how it opens. An AI given the answer has nothing to think about, so it fills in.
4. **Sentences have no purpose to meet.** "Every Java program needs the lines around it. What they mean comes later." is grammatical and harmless, and it does nothing for the learner. Nothing in the guidance asked what each sentence is for, so lines like it passed.

Backward design (Wiggins and McTighe) is the teacher's version of the fix: decide what the learner should be able to do, then what evidence would show it, and only then plan the activities (research 12). Illustrative Mathematics writes a "Lesson Purpose" and a check for every lesson before its activities. The redesign asks the AI to do the same, every lesson.

## 2. The redesign

### What the AI does for each lesson

```
  write_lesson reply from Syntax                     what the AI sends back
  ───────────────────────────────────────────────    ─────────────────────────────────────
  the learner, as the last lesson left them:         intent:
   "Now" and "Proof" from the last intent,             Now      what they can do; the likely
   what was taught, what was met only beside            mistake, named exactly
   the code                                           After    a task with real values
  the chapter's aim                                   Proof    the question that would show it
  the five questions to decide                        Need     what makes the idea feel needed
  the four jobs a sentence can do                     Leave out what's true but not needed, and
  three worked decisions from other subjects                   what to do with it today
  (no finished lessons)                               pages:  for each, what the learner does,
  the questions to reread the lesson with                     what they notice, and why now
                                                     the pages, written from the intent
```

Syntax keeps the intent with the lesson and puts the learner's "Now" and the last "Proof" at the top of the next brief, so each lesson starts from where the last one actually left the learner. The intent is never refused, and never required in a fixed form (rule 2).

### The four jobs of a sentence

Every sentence a learner reads does one of four things. Anything else comes out, however true it is.

| Job | A line that does it |
| --- | --- |
| Says what to do | "Change World to your name and press Run." |
| Points at something on screen and says what it is or does | "Java starts at `main` and runs the lines between its `{` and `}`, top to bottom." |
| Says what will happen | "The output panel will say:" |
| Gives the reason the next step needs | "Without quotes, Java does the sum first, so this prints 6." |

Lines T'jae flagged, and why each fails:

| Line | Job it does | |
| --- | --- | --- |
| "Every Java program needs the lines around it. What they mean comes later." | none: points at nothing, gives nothing to do | ✗ |
| "This is a whole Java program. It is ready to run." | none: repeats the title | ✗ |
| "The output panel shows one line:" | half of "says what will happen", told about the screen instead of to the learner | ✗ |
| "Words go inside quotes. Java prints them exactly as written. The quotes themselves are not printed." | one job (what to do), then two sentences that repeat the example | ✗ |

### Worked decisions instead of example lessons

The guidance no longer contains a finished lesson. It shows three decisions, each from another subject, each with its Now, After, Proof, Need, Leave out, page plan and what was rejected and why. They start in three different places (a first run, a slow method that makes a quicker one welcome, a drawing that goes wrong), because their learners were in three different places. What they share is the reasoning, so that is what there is to borrow (variation theory, and Gick and Holyoak: comparing two cases gives a reusable idea where one case doesn't, research 12).

The text the new-guidance authors read is in [trial-intent/new-guidance-java.md](trial-intent/new-guidance-java.md).

## 3. The trial

```
                 same course request, same brief, fresh AI each time
                 ┌───────────────────────────┬───────────────────────────┐
                 │ OLD: 12 rules + the       │ NEW: decide first, four    │
                 │ example lesson + "usually │ sentence jobs, three       │
                 │ understand…" brief        │ worked decisions           │
  ───────────────┼───────────────────────────┼───────────────────────────┤
  Java           │ first lesson + methods    │ first lesson + methods     │
  Maths (MPM2D)  │ expanding two brackets    │ expanding two brackets     │
                 └───────────────────────────┴───────────────────────────┘
                 then a fifth AI scored each pair 0 to 2 on six rows, blind
```

The maths lesson was on a topic none of the worked decisions cover, so nothing could be copied by topic.

**Scores** (each row 0 to 2; [blind-review.md](trial-intent/blind-review.md) has every quote behind them):

| Row | Java old | Java new | Maths old | Maths new |
| --- | --- | --- | --- | --- |
| Starts where the learner can act, feels the need first | 2 | 1 | 1 | 2 |
| Every sentence does a job | 0 | 1 | 0 | 1 |
| One new idea at a time | 1 | 1 | 1 | 2 |
| Checks on a new case, replies point at the cause | 1 | 1 | 1 | 1 |
| Designed for this learner, not a template | 1 | 2 | 1 | 2 |
| Reads like a tutor, not an AI explaining | 0 | 1 | 1 | 2 |
| **Total** | **5** | **7** | **5** | **10** |

**What the old guidance still produced.** The rejected line, from the example's own words:

> "Every Java program needs the `class` line and the `main` line around its code, each with a pair of curly braces `{ }`. What they mean comes later."
> "The main line has `static` too, and what it means comes later."

And the maths lesson followed the brief's slot for a "what it is" page, so its second page is a definition and a brochure:

> "A quadratic is an expression where the highest power of $x$ is $x^2$." … "## Why they are worth learning"

**What the new guidance produced instead.** The maths author named the likely mistake first ("multiplying first by first and last by last, so they write (x + 3)(x + 5) = x² + 15") and built the lesson to make the learner meet it:

```
1 keypad      13 × 15                                       → 195
2 choose-one  13 × 15 = (10 + 3)(10 + 5). Which sum gives 195?
              10 × 10 + 3 × 5  →  "That's 100 + 15 = 115, which is 80 short of 195."
3 fill-gaps   the 13-by-15 rectangle in four pieces: where the 80 went (50 and 30)
4 fill-gaps   the same rectangle with each 10 as x: x², 5x, 3x, 15
5 keypad      collect: x² + 8x + 15. "Check it with x = 10. You get 195 …
              The 8x is the two side strips together, the 80 that the shortcut left out."
6 text        only now: the word "expanding", and the grid as a quicker drawing
7–8           the grid on a new pair, then the Proof with no picture
```

Its "Leave out" said why it skipped FOIL: "It lists four multiplications in an order but doesn't show why there are four." No guidance told it any of that.

The Java author's methods lesson opened on a bug the learner finds: a program with the price rule copied twice, where the price changed in one copy only. "Order 2's copy of the rule still multiplies by 3 … this order is now 6 dollars too cheap." Then it asked what `price(6);` alone on a line prints (nothing), because its intent named that as the likely mistake.

**What the new guidance still got wrong**, from the review and my own read:

| Fault | Line | Cause in the guidance |
| --- | --- | --- |
| A deferral, more concrete but the same move | "In chapter 4 you write a line like main's yourself … each word in it is explained there." | My own example sentence modelled a deferral: "The lesson on classes explains each word." |
| A sentence copied from the guidance | "Keep the first two lines and the last two exactly as they are." | The guidance's example lines were in Java, the course's own subject. Any good-looking sentence in the course's subject gets reused. |
| Three short sections to read before the first Run | "## The line that prints … ## Where Java starts … ## The lines to leave alone" | Nothing asks whether the learner needs to read anything before acting. |
| Four new things in one note | name, `int tickets`, the return type and `static` on one line | "After" can be one task that hides several new ideas. |
| "method" used but never named | "void means the method hands nothing back" in a reply | Nothing asks that each new word is named once, where it's first needed. |
| A check the lesson had already answered | `price(5)` asked after a Try showed 13 | "Proof shows a case the lesson never worked" covered the Proof only. |

## 4. Version 2 of the guidance: the fixes

Each change answers one row above. None adds a count or a required page.

1. **No learner-facing sentences in the course's own subject.** The guidance's own examples of sentences come only from other subjects, and the worked decisions describe what the learner notices, not lines to show them. The trial showed that an AI reuses any good sentence it reads in its own subject.
2. **No deferral as a sentence pattern.** When something on screen has to wait, the guidance asks one question: what should the learner do with it today? The answer is an instruction or a pointer ("Java starts at main; your code goes between its braces"), never a promise about a later lesson.
3. **Two new questions to decide with:** "What, if anything, must the learner read before they can act on the first page?" and "How many new things does After need? If more than one, which can wait for its own lesson?"
4. **Two new questions to reread with:** "Is every new word named once, where it's first needed, before a reply or task uses it?" and "Does any check repeat something an earlier page or Try already showed?"

### The second trial, on version 2

The same requests, a fresh AI for each, and a new blind review against the old-guidance lessons ([v2-blind-review.md](trial-intent/v2-blind-review.md)): Java 9 against 4, maths 10 against 6.

What changed in the Java lessons, line by line:

```
VERSION 1                                         VERSION 2
──────────────────────────────────────────────    ──────────────────────────────────────────────
three sections to read before the first Run       one line, then the task: "Whatever sits between
                                                  the two quote marks comes out, letter for letter."
"In chapter 4 you write a line like main's        "Type your lines in there, and leave the lines
 yourself … explained there."                      around them as they are."
"Keep the first two lines and the last two        no sentence from the guidance at all
 exactly as they are." (copied)
methods: name, parameter, return type and         methods: only calling one. Its intent says why:
 static in one note                               "Writing it is the next lesson's one new thing,
                                                   and testing it on both sides of five is the one
                                                   after."
price(5) asked after a Try had shown 13           every check on a case no page showed
```

And its Need, in its own words: "Two copies of the same rule drift apart. One copy says >= 5 and the other says > 5, so two orders of 5 tickets get different totals." The first page is that program, and the learner works out the wrong total before anything is named.

Both new maths lessons, written by different AIs that never saw each other, found the same check: 13 × 15 is 195, and the likely guess gives 115, 80 short. Neither guidance mentions it. That is two authors reasoning from the same likely mistake to the same proof, which is the point of deciding first; it is not a template, because neither had one to copy.

What the review still asks of version 2, and what answers it in the build:
- A reply to a wrong answer that blamed a mistake the learner almost certainly didn't make. The reread question becomes: "Is each reply about an answer a learner would really give?"
- The maths lesson never used the word "expand", which the Ontario course uses. The subject's folder (section 5) lists the words the learner's class uses, so "Leave out" can't drop one the course needs.
- Page 1 of a workspace now opens on its question alone ("questionFirst", from the UI work on this branch). The guidance's "First page" question already fits it: what the learner reads first is the task, so the task has to say what to do in its first line.

## 5. What each subject brings: knowledge, not templates

The old plan gave each subject example lessons. In this one, each subject's folder holds what an expert teacher of that subject knows, written as facts the AI reasons with, so it never has a page to copy:

| In the subject's folder | Java / code | Grade 10 maths | SNC2D science |
| --- | --- | --- | --- |
| Mistakes learners make, and what each answer comes from | numbers in quotes; `=` for comparing; `>` where `>=` is meant; printing where returning is meant | first × first and last × last; the fee added every month; `(a + b)² = a² + b²` | the angle measured from the mirror; the image on the mirror's surface |
| How strong courses order the ideas, and why | methods: no parameter, then a parameter, then return (W3Schools, CS50, Exercism all do this) | a story with plain numbers, test candidates, a graph, then the algebra; Ontario's words: "point of intersection", "method of substitution" | something seen every day, a try with the light, the normal as the line to measure from, then the law; numbered ray-diagram steps |
| What the course's checks can and can't test | a test calls a method or reads printed output, so a project checked on several inputs needs methods taught first | | the plot checks where a ray lands |
| Three worked decisions from other subjects | from maths and science | from code and science | from code and maths |

The research from earlier today goes here as knowledge (research 09 and 10). Adding a subject means adding a folder, and the MCP never changes (rule 4).

## 6. What changes in Syntax

| | Change | Where |
| --- | --- | --- |
| C1 | One guidance file, "how to write this lesson" (decide, four sentence jobs, page by job, reread questions), replaces `writing.md`, the example lesson and the "usually next" lines | `packages/mcp/directions/` |
| C2 | Each subject is one folder: what it knows (section 5) and its three worked decisions | `packages/course/src/teaching/<subject>/` |
| C3 | `write_lesson` takes `intent`; Syntax keeps it, shows the learner's Now and the last Proof at the top of the next brief, and uses it in the final look over the course. Never refused | `packages/course` actions, `teach.ts` |
| C4 | The brief describes the learner, not the next lesson's shape: what they can do, what they met only beside the code, the likely mistakes the subject knows for what comes next | `teach.ts`, `blueprint.ts` |
| C5 | A workspace's side panel may be left empty, so a first run doesn't get a panel that repeats the title | `parts/workspace/declaration.ts` |
| C6 | After each save, Syntax answers with what it noticed, in words, and the reread questions | `teach.ts` |
| C7 | The mends the Draft 2 author asked for: a mended lesson keeps its kind; pages and gaps counted the same way | the repair answer |

Checks that refuse stay only for what is broken or false. The light warning for asking before teaching stays, judged per subject and level.

## 7. Next, and what needs your yes

```
✓  guidance version 2, tried and scored blind (section 4)
1  the three subject folders: mistakes, orders, the class's words, worked decisions (C2)
2  Syntax keeps and passes on the intent (C1, C3, C4, C6, C7), panel optional (C5)
3  rerun the three pilots through Syntax; blind review; a course you can play
4  small model, on Alpha after your yes
```

Steps 1 to 3 change what Syntax tells the AI and how it records a lesson, on PR #741. Nothing is merged or released. The playable course comes at step 3, written by an AI through Syntax on this guidance, and only once its lessons hold up line by line.

[repertoire-sample/draft-2-rewritten.md](repertoire-sample/draft-2-rewritten.md) stays as the yardstick for what Draft 2's weak pages should become.
