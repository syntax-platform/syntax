# Syntax course authoring design

**An AI in a browser should make a Grade 10 course a learner can follow without help, on its first or second try per lesson, from tool replies alone.** Syntax keeps the course's blueprint (its goal, outcomes and chapters), where the work has got to, and a record of what each lesson taught. Its one teaching rule is that nothing is asked before it is taught, and it keeps that rule by telling the AI what has been taught, not by refusing afterwards. The AI decides each lesson and how to explain it.

This replaces the Course Authoring Plan as the working design. The research behind it is in [research/](research/). The evidence for each claim about today's system is in the baseline below.

## 1. What is wrong today, measured

Three fresh AIs (Claude Opus, a strong model) made the three pilot courses through today's MCP on a local server, seeing only tool replies, as a browser AI does.

| Case | Calls | Writes refused | Hardest lesson | Text read by the AI |
| --- | --- | --- | --- | --- |
| Java tickets | 20 | 5 of 10 | 4 tries | 52 KB |
| Maths plans | 26 | 2 of 7 | 2 tries | 71 KB |
| Optics mirror | 25 | 8 of 13 | 7 tries | 56 KB |

The Gemini course on Beta needed 17 writes for 8 lessons. If a strong model struggles, a small one fails. The refusals fall into two groups, about half each:

- **The page format is a puzzle.** Hidden limits (topic at most 80 characters), a required keypad field `worked` that an author must never write, two fields called `before` that mean different things, figure forms that are refused with "Use one of the allowed forms" without listing them, text `parts` that only work beside two kinds of picture.
- **Teaching guesses refuse good work.** A word list flags "int", "string" and "*" as unexplained; a question of 4 short sentences is "too long"; a sound first Java lesson (code with notes, then a question) is told to "give the learner a program to trace".

Three silent bugs damaged saved lessons: `\$6` became `\6 dollars` on every page; a keypad's own `before` ("C =") was pasted into the question; a page type that is paused could replace a page at the same id.

And the guidance itself is too much and in the wrong order. The reply that saves a plan holds about 50 instructions in 5.8 KB, with the lesson to write at the very end. Small models follow about 10 instructions reliably and drop later ones first ([research/02](research/02-small-models.md)).

## 2. Chapters and the blueprint

Strong programs group lessons under a bigger idea. W3Schools Java has chapters (Output, Variables, If...Else, While Loop), each with several short pages and its own Code Challenge at the end. Duolingo has units built around a goal like "get directions", each with a guidebook that explains the unit's grammar, lessons that start easy and get harder, review of earlier units mixed in, and a final challenge for the whole unit ([research/07](research/07-chapters.md)). Syntax courses today are a flat list of lessons, so the learner never sees the bigger idea, and the AI never has to think about it.

So a Syntax course has three levels:

- **Chapter:** one bigger idea the learner works through, named by what they will be able to do ("Make the program decide"). It has a short introduction the learner can open at any time, like Duolingo's guidebook.
- **Lesson:** one sitting inside a chapter.
- **Page:** one step inside a lesson.

Chapters are real, in the course itself: the course document holds them, the app shows lessons grouped under their chapter with its introduction, and progress is still kept per lesson, so every saved course and every learner's progress opens as before. A course saved before chapters shows as it does today.

**The blueprint replaces the plan.** The planning tool is renamed `blueprint_course`. A blueprint is not a list of every lesson. It holds what the course is for and how it is divided:

- the goal: what the learner will do on their own at the end;
- the outcomes: everything the person asked for, in their words;
- the chapters, in order: each one's name, what the learner can do after it, and which outcomes it covers.

Lessons are not planned ahead. The AI writes the next lesson of the current chapter when it gets there, knowing what the earlier lessons actually taught. When a chapter's aim is covered, the AI says so and moves to the next chapter. The AI can change the blueprint at any time: add a chapter it finds it needs, rename one, or reorder those not started. Syntax keeps the blueprint and where the course is, so any chat can pick up the work.

Nothing here has a fixed number. A chapter has as many lessons as its idea needs. A lesson teaches as much as fits one sitting.

**Example: the Java ticket course as it grows.**

1. The AI sends a blueprint: goal "write the rule that prices any ticket order"; outcomes "read the printed output", "how the price is calculated", "when the discount applies", "write the rule for a new order"; chapters "Print a result", "Store and calculate a price", "Make the program decide", "Write the rule yourself".
2. Syntax replies with chapter 1's aim and asks for its first lesson. The AI writes "Your First Line of Output", which explains `System.out.println`, and says it taught that. It also says the program shows `public class Main` and `static void main` that the course will explain later.
3. The AI writes a second lesson, on text in quotes against a sum, then says chapter 1 is done.
4. In chapter 3, after a lesson on `if`, the AI sees from its own lesson that `>` and `>=` need a lesson of their own, and writes one. Nobody had to plan that in advance.
5. When every chapter is done, Syntax checks that every outcome belongs to a finished chapter, and the course is ready for review.

## 3. Nothing is asked before it is taught

This is what T'jae loved about learning Java on W3Schools, and what Syntax courses broke: the Java Foundations course asked which `float` declaration was right before it explained the `f` suffix. W3Schools explains the first program part by part, and what it is not ready to teach it names out loud: "For now, you don't need to understand the keywords" `public`, `static` and `void`, "You will learn about them later" ([research/06](research/06-page-by-page.md)).

Syntax prevents this rather than refusing it afterwards, because refusals are what sent models in circles in the baseline.

**Syntax remembers what each lesson taught.** Each saved lesson says, in the AI's own words, what it explained: as many or as few ideas as it really did. Syntax keeps them, chapter by chapter. This is a record of what was written, not a target set in advance.

**Every brief starts from that record.** The reply that asks for the next lesson opens with what the learner has been taught so far and what was shown but left for later:

```
Chapter 3 of 4: "Make the program decide". After it, the learner can say when the discount applies.
Taught so far: System.out.println; text in quotes prints as written; int tickets = 4 stores a number; tickets * 3.
Shown, for later: public, class, static, void.
Explain anything new on a page, beside an example, before any question uses it.
```

**The brief asks for the order that teaches.** Explain a new idea beside its example, then ask about it, then the next idea. A question may come first only when what the learner has been taught already lets them answer it, as Illustrative Mathematics does before naming substitution.

**The light warning.** The lesson is always saved. If a question asks the learner to read or use a piece of the subject's notation that no page before it explained, the answer says so at once, in one line with the page and the piece, and the AI either carries on or mends it with edit_course:

```
Saved "Printing a Line" in chapter 1.
One thing to check before you go on:
- pages[2]: This page asks about `int`, which no page before it explains, and this course starts at beginner.
  If that is what you meant, carry on. If not, explain it on a page before this one with edit_course, or ask without it.
```

Three things decide it together, and nothing else:

| | What it is | Where it lives |
| --- | --- | --- |
| The notation | the pieces a learner must be shown before using them: `int`, `for (`, `%` in Java; `print`, `len` in Python; $\sin$, $\sqrt{}$, $f(x)$ in maths | each subject's file in `packages/course/src/teaching/`, and each language's `firstSteps` |
| The level | which tiers of it a learner brings: a beginner none, an intermediate course the basics, university all | the subject's `assumes(level)` |
| What was explained | any earlier page, the words above this question or beside its editor, the record of what was taught, and what the learner knows | the course and its blueprint |

It looks only where the learner must read or use the piece: the question, its choices, code they trace or type, a figure above it. A text page, a hint, the reason after the answer and the answer key never trip it. A keyword that is also an everyday word ("if", "for") counts as explained only where code shows it in use, so "for people" in a sentence is not an explanation of a for loop. Each piece is warned of once in a course. A subject with no notation defined yet (science today) is not checked rather than checked badly. Everything else Syntax notices becomes a note for the review at the end.

## 4. The lesson types, as guidance

A lesson type says what a lesson is for, so a chapter climbs from explanation to independent work. These are T'jae's five stages from [How Syntax Should Teach](how-syntax-should-teach.md). The AI names one on each lesson it writes, and the brief uses it. Syntax enforces no page count or page order for any of them.

| Type | The learner | Usually |
| --- | --- | --- |
| **Understand** | reads a new idea explained beside an example, then uses it | when a chapter meets a new idea, as slowly as the idea needs |
| **Explore** | changes one thing and watches what happens, then says the rule | when a page can show the effect of a change |
| **Practise** | finishes part of a real problem while the help is still on screen | after the idea is explained |
| **Apply** | solves a whole problem alone, in a fresh case | near the end of a chapter; a workspace for code |
| **Master** | meets an unfamiliar problem, chooses the method, uses earlier chapters too | as the chapter check, or the course's last lesson |

The same climb shows in every strong program: freeCodeCamp's lessons, workshops, labs and review; boot.dev's lessons, then projects; Brilliant's simplest useful case first, with support that drops; Duolingo's units that start easy and end on a challenge ([research/05](research/05-course-structure.md)).

**The three pilot courses as chapters.** These show T'jae what a good blueprint looks like. They are not text Syntax sends; the AI makes its own, and writes the lessons as it goes.

| Course | Chapters, in order |
| --- | --- |
| Java tickets | Print a result · Store and calculate a price · Make the program decide · Write the rule yourself |
| Two pricing plans | Write each plan as an equation · Where the plans cost the same · Solve it with substitution · Which plan is cheaper, and when |
| Rays at a flat mirror | The parts of a ray diagram · Measure from the normal · The law of reflection · When the angle is given to the mirror |

In each, the step a beginner would miss gets its own chapter, as Illustrative Mathematics gives two lessons to solving an equation for one letter before substitution, and the Grade 10 textbook defines the normal before the law of reflection.

## 5. How a lesson is written

Every reply that asks for a lesson carries the same short writing foundation. Each rule has a weak line, a strong line and the reason, from a subject other than the course's, so the model learns the move and does not copy the example. The full text is [`packages/mcp/directions/writing.md`](../../packages/mcp/directions/writing.md).

1. **Say what it is in one sentence, then show it.** Weak: "In this lesson you'll follow a countdown, fix the number it misses, then write a loop." Strong: "A while loop repeats its block as long as its condition is true." The learner learns nothing from a plan of the lesson.
2. **Put the reason next to the thing it explains.** Weak: "Now put the discount logic into action." Strong: "At four tickets, `tickets >= 5` is false, so the total stays at 12." The reason sits on the line that causes the result.
3. **Use the numbers on the screen and say what each one means.** Weak: "The intersection is where both lines meet." Strong: "At three visits, both plans cost $12. The 3 counts visits. The 12 is the price."
4. **Label the steps of a worked example by what they do.** "Set the start. Check the condition. Change the count." Learners who see the purpose of each step solve new problems better.
5. **A wrong-answer reply says what the learner did and where to look, without the answer.** Weak: "Remember to apply the law of reflection." Strong: "The 25° is measured from the mirror. Start at the normal instead."
6. **Cut what does not teach.** No welcome, no story the idea does not need, no praise, no "let's dive in". One name for one thing.

## 6. The reply every tool gives

Gemini reads only the text of a reply; ChatGPT reads the text and a structured copy; small models follow the first and last lines best. So every reply has one shape:

```
<What happened, in one line.>
Next: <tool> with <the exact arguments>.

<Only what this step needs: the lesson brief, or the repair.>

<The next call again, as one line.>
```

The structured copy holds `state`, `courseId`, `lessonId`, `open` and `next: { tool, arguments }`. It never holds the only copy of anything.

| State | When | What the reply holds |
| --- | --- | --- |
| Ask | the request leaves open what would change the course | the one question, and the call to make after the reply |
| Blueprint | before a blueprint is saved | what a blueprint holds, the lesson types, this subject's note; under 3 KB |
| Write | after the blueprint or a lesson is saved | the brief for the next lesson in the current chapter, the shapes of the page kinds, the writing foundation |
| Repair | a lesson was refused | each problem with its page number, kind and the exact change, then the call with `at` |
| Next chapter | the AI said a chapter is done | the next chapter's aim and the brief for its first lesson |
| Review | every chapter is done and every outcome is in one | the course link, the notes Syntax collected, and that the person presses Publish |

A brief has at most ten lines, most important first. Its lines come from the blueprint and the record of what was taught, never from a fixed template of content. For the Java course, after chapter 2:

```
Chapter 3 of 4: "Make the program decide". After it, the learner can say when the discount applies.
Taught so far: System.out.println; text in quotes prints as written; int tickets = 4 stores a number; tickets * 3.
Shown, for later: public, class, static, void.
Next: the first lesson of this chapter. Name its type.
Explain anything new on a page, beside an example, before any question uses it.
The likely mistake the person named: 5 tickets with no discount. Give that answer its own reply.
When you send it, say in "taught" what it explained.
```

## 7. What the server guarantees

Syntax checks facts and shapes. It does not guess at teaching quality and refuse.

**It refuses only what breaks or misleads a learner, and each refusal is predictable from the brief:**
- a field that is not in the page kind's shape, with the allowed forms listed;
- a wrong answer it can work out (keypad maths, a code test that fails, a ray angle that does not add up);
- a code exercise about a rule whose tests a constant answer would pass;
- a page kind that is paused, also when it replaces a page at the same id;
- code fences inside an answer choice, with the inline form to use.

**Everything else is a note, kept with the course and shown at the review step**, never a block: word lists, sentence counts, how many questions pick from a list, lessons that look alike.

**The flow is safe for any model:**

| Today | Guarantee |
| --- | --- |
| A lesson written early is saved first and breaks the order | A lesson is always added at the end of the current chapter; a later chapter takes lessons only once the ones before it are done |
| A repeated save after a lost reply says "already written, use edit_course" | The same lesson sent again returns the saved result and the next step |
| A repair with one page replaces the whole lesson; `at: 2` lands on page 1 | Any page with `at` is a repair; `at` is used as sent; an `at` out of range is refused with the range |
| The refusal lists 8 problems and asks to fix 10 pages | The pages asked for are exactly the pages listed |
| `\$6` becomes `\6 dollars`; a keypad's `before` moves into the question | Money is left as written; a keypad's own `before` stays its own |
| Two plans with one title: the second cannot save | Each course gets a free short id; the title stays as chosen |
| A plan covers one of four requested ideas and says "every lesson is made" | The blueprint lists the outcomes asked for and puts each in a chapter; the course is finished only when every chapter is done |
| "SNC2D unit 2: optics" is treated as biology | A named topic wins over a unit number |
| The card fails and the save loses its link | The link and ids come from the save, never from the card |
| The schema asks the author for `worked`, which only Syntax writes | Server-made fields are not in any author shape |

## 8. Where the teaching lives

The course-authoring skills are removed from the MCP, as T'jae asked. There is no `guide` tool, no skill files, no prompts and no skills extension. What an AI is taught lives in `packages/mcp/directions/`, one short file each:

- `types.md`: the five lesson types (section 4).
- `writing.md`: the writing foundation (section 5).
- `subjects.md`: one paragraph each for maths, programming and SNC2D science.
- `instructions.md`, `tools.md` and `apps/`: what the server and each tool say.

`teach.ts` builds every reply from these files, the blueprint and the record of what was taught. A later skills product, for clients that read skills, can be made from the same files.

## 9. How it is proved

1. **Replays of the bugs.** Each row of section 7 is a server test that fails today and passes after.
2. **A weak-author replay.** A scripted author makes the mistakes small models make: pages counted from 1, a fence in a choice, a retried save, a lesson sent out of order, a half-patch, a missing field. Each must recover in one more call.
3. **The pilot.** The three cases from the Course Authoring Pilot, made by fresh AIs that see only tool replies, before and after. Measured: refused writes, calls, kilobytes read. Scored blind by a separate reader with the pilot scorecard (scope, progression, explanation, activity, feedback, independent use).

A small model (Gemini Flash, GPT mini) could not be run from this environment: no model API is reachable here. The test that matters most is T'jae's own Gemini on Alpha, with the same three prompts.

## 10. Decisions

1. A course has chapters: each is one bigger idea with a short introduction, holding lessons, which hold pages. Chapters are in the course document and shown in the app; progress stays per lesson, and courses saved before chapters open as they do today.
2. The planning tool becomes `blueprint_course`. A blueprint holds the goal, the outcomes asked for, and the chapters with their aims. Lessons are not planned ahead; the AI writes each one when it gets there, and may change the blueprint at any time.
3. Nothing is asked before it is taught. Syntax prevents it: each saved lesson says what it taught, every brief opens with what has been taught and what was shown for later, and asks for explain-then-ask. A check on saved pages is a light warning, never a refusal, judged by the subject's notation and the course's level (section 3).
4. No fixed numbers: no count of ideas, lessons, pages or words that every lesson must meet.
5. A lesson's type (Understand, Explore, Practise, Apply, Master) says what it is for. It guides the brief; Syntax enforces no shape for it.
6. Every outcome belongs to a chapter. The course is finished only when every chapter is done.
7. Every reply opens with what happened and the next call, and ends with the next call. The text holds everything; the structured copy holds state and ids.
8. The writing foundation is six rules, each with a weak line, a strong line and the reason, from another subject.
9. Syntax refuses only what breaks a page or makes it wrong, and says the exact fix. Teaching-quality findings are notes shown at review.
10. A lesson is added at the end of the current chapter. A repeated save returns the saved result. A repair is any page with `at`, used exactly as sent.
11. The course-authoring skills and the `guide` tool are removed from the MCP. Teaching lives in `directions/`.
12. A course does not open with a page about what it will teach. Its first lesson opens with the idea and a worked example. This changes N234.
13. Nothing ships to Alpha or Beta without T'jae's yes.

## 11. How it is built, and where a new subject plugs in

Every subject-specific thing lives in one place per subject. The core (tools, replies, the blueprint, the warning) asks the subject; it never names one.

```
 AI app (Gemini, ChatGPT, Claude)
   │  blueprint_course, write_lesson, edit_course ...
   ▼
 packages/mcp ── tools.ts (one tool per action) ── words.ts (text + data, same for every subject)
   │              teach.ts (every reply: next call first and last, the brief)
   │              directions/*.md ── blueprint.md, types.md, writing.md (any subject)
   │                               ├─ subjects.md: one "## code", "## maths", "## science" section each
   │                               └─ topics/*.md: java.md, systems.md, optics.md ... (picked by topic)
   ▼
 server/src/plans.ts ── saves the blueprint, places a lesson in its chapter, keeps the record
   ▼
 packages/course
   blueprint.ts ── chapters, order, the record of what was taught, what to bring back
   teaching/     ── the plug-ins, one file a subject:
     subject.ts      the shape every subject fills in, and registerSubject
     code.ts         pages it is learned by; special words by level; notation = the language's own
     maths.ts        pages; words; notation = what is between $ signs, tiered by level
     science.ts      pages; words; no notation yet
     warnings.ts     the light warning, for any subject that has a notation
   languages/    ── java, python: each lists its firstSteps (int, for, %, ...) and boilerplate
```

A subject definition holds:

| Field | Java (code) | Maths | Science |
| --- | --- | --- | --- |
| `pages` | workspace, read-code, write-code, keypad, fill-gaps ... | keypad, plot, build-from-tiles, choose-one | passage, keypad, put-in-order, match-pairs ... |
| `special`, `known(level)` | method, variable, loop ...; an intermediate course knows the common ones | denominator, quadratic ...; high school knows the common ones | chlorophyll, molecule ... |
| `notation(topic)` | the course language's `firstSteps`, without the `public class Main` lines | $\sqrt{}$, ^, $f(x)$ (basic); $\sin$, $\log$, Σ (later) | none yet |
| `assumes(level)` | beginner to high school: nothing; intermediate: basic; university up: all | elementary, middle: nothing; high school: basic; university: all | none |

**To add a subject:** add a file in `teaching/` that calls `registerSubject` and a line in `teaching/index.ts`, a `## key` section in `directions/subjects.md`, and topic files in `directions/topics/` if it has well-known topics. Nothing in the tools, the replies, the blueprint or the server changes. A test registers a made-up subject (chemistry with "mol" and "⇌") and the warning uses it with no other change (`packages/course/test/asked-before-taught.test.ts`).

**To add a language:** a file beside `languages/python.ts` with its `firstSteps`, as the language file already says for everything else it does.

**Not plug-ins yet:** which subjects may be made new (`course-types.ts`), and the subject list `SUBJECT_KEYS` in `plan.ts`. Both are one line each per subject, and moving them into the definition is the next step of this layout.
