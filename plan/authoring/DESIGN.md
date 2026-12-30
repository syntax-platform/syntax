# Syntax course authoring design

**An AI in a browser should make a Grade 10 course a learner can follow without help, on its first or second try per lesson, from tool replies alone.** Syntax owns the course: its outcomes, its progress, and a record of what the learner has been taught. Its one teaching rule is that nothing is asked before it is taught. The AI owns how each idea is explained.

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

## 2. The central rule: nothing is asked before it is taught

This is what T'jae loved about learning Java on W3Schools, and what Syntax courses broke: the Java Foundations course asked which `float` declaration was right before it explained the `f` suffix. W3Schools explains the first program part by part, and what it is not ready to teach it names out loud: "For now, you don't need to understand the keywords" `public`, `static` and `void`, "You will learn about them later" ([research/05](research/05-course-structure.md)).

Checking for this after the fact is the wrong way round. The baseline showed refusals are what send a model in circles. So the design makes the mistake hard to make in the first place, in three steps, and keeps a check only as a quiet backstop.

**1. The plan puts the ideas in order, once.** When the AI plans, each lesson lists the new ideas it `teaches`: "the `if` statement", "`>=` compares two numbers", "the normal is at 90° to the mirror". Each lesson adds one or two new ideas on top of what came before. Deciding the order is one decision, made once, where it is cheap to get right, and Syntax keeps it. From the plan, Syntax knows before any page is written what the learner will have been taught at every point in the course. This is the ledger.

**2. Every brief says what the learner knows and the one new thing to explain.** The AI never has to remember the course. Each write reply opens with:

```
The learner has been taught: System.out.println, int, *, =.
This lesson teaches: the if statement, and >= comparing two numbers.
Shown but not taught yet: public, class, static, void (say they come later).
```

**3. The brief lays the lesson out in the order that teaches.** It names the pages in sequence, from the plan's own ideas, the way a W3Schools page does: explain the first new idea beside an example, ask about it; then the next idea, then its question; end with a short check of this lesson's ideas. The AI fills in every page in its own words and examples. Asking before explaining would mean going against the order it was handed.

For a Practise, Apply or Master lesson the "teaches" list is empty, and the brief says so: every question uses only what has been taught, so the brief lists exactly what that is.

Code that a program needs but the course is not teaching yet (`public static void main`) is listed as **shown, for later**. Syntax knows this boilerplate for each language it runs, so the AI does not have to. The first brief that meets it tells the AI to say so, as W3Schools does: "For now, you don't need to understand these words. You'll learn them later."

**The backstop.** Syntax still reads the saved pages. If a question's own words ask about a piece of code that no earlier page shows at all, it says so in one line with the piece and the page, because that question cannot be answered. Everything softer (a term used a page early, a word it cannot be sure about) becomes a note for the review at the end, never a block. With steps 1 to 3, the backstop should almost never fire.

## 3. The lesson types, as guidance

A lesson type says what a lesson is for, so the AI can plan a course that climbs from explanation to independent work. These are T'jae's five stages from [How Syntax Should Teach](how-syntax-should-teach.md). They go in the plan and in the brief. **Syntax does not enforce a page count or a page order for any of them.** What keeps every lesson explain-then-ask is the brief (section 2), not a rule about page kinds.

| Type | The learner | Usually appears |
| --- | --- | --- |
| **Understand** | reads a new idea explained beside an example, then uses it once | the first lesson of each new idea, and as slowly as the idea needs |
| **Explore** | changes one thing and watches what happens, then says the rule | after Understand, when a page can show the effect of a change |
| **Practise** | finishes part of a real problem while the help is still on screen | after Understand or Explore |
| **Apply** | solves a whole problem alone, in a fresh case | after Practise; a workspace for code |
| **Master** | meets an unfamiliar problem and chooses the method, using earlier ideas too | at the end of a unit or course |

Strong programs share this climb: freeCodeCamp's lessons, workshops, labs and review; boot.dev's lessons then projects; Brilliant's simplest useful case first, with support that drops in practice ([research/05](research/05-course-structure.md)). A lesson is one or two ideas, each in a short section beside its example, about ten minutes, and ends with a short check of those ideas. A question may come before an explanation only when earlier lessons already give the learner everything needed to answer it, as Illustrative Mathematics does before naming substitution.

Syntax checks two things about the plan, because both are facts: a course's first lesson is Understand, and its last is Apply or Master. Everything else about the order is the AI's choice, guided by the brief.

### The three pilot courses, outlined the way this design would plan them

These outlines follow the rules from walking through W3Schools Java, Illustrative Mathematics, Exercism and the Ontario Grade 10 textbook page by page ([research/06](research/06-page-by-page.md)): one or two ideas per lesson, the step a beginner would miss gets its own lesson first, every piece on screen is taught or named for later, and questions use only what is taught. They show T'jae what a good plan looks like. They are not text Syntax sends; the AI makes its own plan, and Syntax keeps its order.

**Java: the ticket-price program**

| # | Type | Teaches (new ideas) | The learner is asked |
| --- | --- | --- | --- |
| 1 | Understand | `System.out.println` prints a line; text in quotes prints as written; a sum prints its value. Shown for later: `public class Main`, `static void main`. | What `System.out.println(3 * 4)` prints |
| 2 | Understand | `int tickets = 4;` stores a number under a name; `tickets * 3` uses it | The total printed when `tickets` is 6 |
| 3 | Understand | `if (tickets >= 5)` runs the next line only when the comparison is true; `>=` includes 5 | What the program prints for 4, 5 and 6 tickets |
| 4 | Practise | nothing new | Finish the `if` line in starter code; tests at 4, 5, 6 |
| 5 | Apply | nothing new | Write the rule for a new order rule in a workspace; tests both sides of it and one hidden case |

**Maths: two pricing plans**

| # | Type | Teaches | The learner is asked |
| --- | --- | --- | --- |
| 1 | Understand | Each plan is an equation: cost = 6 + 2v and cost = 4v, where v counts visits | What each plan costs at 2 and 5 visits |
| 2 | Understand | Where the lines cross, both plans cost the same: (3, 12) means 3 visits, $12; check it in both equations | Which number in (3, 12) is the price, and what both plans cost at 3 visits |
| 3 | Understand | Substitution: both equal cost, so 6 + 2v = 4v; solve for v, then put it back to get the cost | The last step of a worked solution: v = ? |
| 4 | Practise | Before the crossing one plan is cheaper, after it the other | Which plan is cheaper at 1 visit and at 10 visits |
| 5 | Apply | nothing new | A fresh pair of plans: where they cross, and which is cheaper from how many visits |

**Science: rays at a flat mirror**

| # | Type | Teaches | The learner is asked |
| --- | --- | --- | --- |
| 1 | Understand | A ray, the mirror, the point of incidence, and the normal: the line at 90° to the mirror at that point | Which line on a diagram is the normal |
| 2 | Understand | The angle of incidence is measured from the normal, not the mirror | The angle of incidence of a ray drawn 30° from the normal |
| 3 | Understand | The law of reflection: the reflected ray makes the same angle with the normal, on the other side | The angle of reflection for a ray 40° from the normal |
| 4 | Practise | When a question gives the angle to the mirror: 90° minus it gives the angle to the normal | A ray 25° from the mirror: its angle of incidence (65°) and reflection |
| 5 | Master | nothing new | A new diagram with the angle given to the surface; find the reflected ray's angle to the surface |

In each, every question in lesson *n* uses only what lessons 1 to *n* taught. The trap the pilot names (5 tickets, the price read as visits, 25° read as the angle of incidence) is the last question of the lesson that teaches the idea, with its own reply.

## 4. How a lesson is written

Every reply that asks for a lesson carries the same short writing foundation. Each rule has a weak line, a strong line and the reason, from a subject other than the course's, so the model learns the move and does not copy the example. The full text is [`packages/mcp/directions/writing.md`](../../packages/mcp/directions/writing.md).

1. **Say what it is in one sentence, then show it.** Weak: "In this lesson you'll follow a countdown, fix the number it misses, then write a loop." Strong: "A while loop repeats its block as long as its condition is true." The learner learns nothing from a plan of the lesson.
2. **Put the reason next to the thing it explains.** Weak: "Now put the discount logic into action." Strong: "At four tickets, `tickets >= 5` is false, so the total stays at 12." The reason sits on the line that causes the result.
3. **Use the numbers on the screen and say what each one means.** Weak: "The intersection is where both lines meet." Strong: "At three visits, both plans cost $12. The 3 counts visits. The 12 is the price."
4. **Label the steps of a worked example by what they do.** "Set the start. Check the condition. Change the count." Learners who see the purpose of each step solve new problems better.
5. **A wrong-answer reply says what the learner did and where to look, without the answer.** Weak: "Remember to apply the law of reflection." Strong: "The 25° is measured from the mirror. Start at the normal instead."
6. **Cut what does not teach.** No welcome, no story the idea does not need, no praise, no "let's dive in". One name for one thing.

## 5. The reply every tool gives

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
| Plan | before a plan is saved | the lesson types, the outcomes rule, the fields of a lesson, this subject's note; under 3 KB |
| Write | after a plan or a lesson is saved | the brief for the next lesson, the shapes of the page kinds its type uses, the writing foundation |
| Repair | a lesson was refused | each problem with its page number, kind and the exact change, then the call with `at` |
| Next unit | a unit is finished and required units remain | the unit and the call to plan it on the same course |
| Review | every outcome has a lesson | the course link, the optional notes Syntax collected, and that the person presses Publish |

A brief has at most ten lines, most important first. Its lines come from the AI's own plan and the ledger, never from a fixed template of content. For the Java course, lesson 2 would read:

```
Lesson 2 of 5: "Deciding on the Discount" (Understand).
The learner has been taught: System.out.println, int, *, =.
This lesson teaches: the if statement; >= compares two numbers.
Shown but not taught yet: public, class, static, void.
Lay it out in this order:
  1. Explain the if statement beside your example (4, 5 and 6 tickets give 12, 13 and 16).
  2. Ask about it, using only what is taught.
  3. Explain >= beside the same program, then ask about it.
  4. End with one short check of both. Likely mistake: > instead of >=, so 5 tickets cost 15; give it its own reply.
```

## 6. What the server guarantees

Syntax checks facts and shapes. It does not guess at teaching quality and refuse.

**It refuses only what breaks or misleads a learner, and each refusal is predictable from the brief:**
- a field that is not in the page kind's shape, with the allowed forms listed;
- a wrong answer it can work out (keypad maths, a code test that fails, a ray angle that does not add up);
- a code exercise about a rule whose tests a constant answer would pass;
- a question that asks about code no earlier page shows at all (the backstop in section 2);
- a page kind that is paused, also when it replaces a page at the same id;
- code fences inside an answer choice, with the inline form to use.

**Everything else is a note, kept with the course and shown at the review step**, never a block: word lists, sentence counts, how many questions pick from a list, lessons that look alike.

**The flow is safe for any model:**

| Today | Guarantee |
| --- | --- |
| A lesson written early is saved first and breaks the order | Only the next lesson is written; any other id gets "Write lesson N first" with the real id, and nothing changes |
| A repeated save after a lost reply says "already written, use edit_course" | The same pages again return the saved result and the next step |
| A repair with one page replaces the whole lesson; `at: 2` lands on page 1 | Any page with `at` is a repair; `at` is used as sent; an `at` out of range is refused with the range |
| The refusal lists 8 problems and asks to fix 10 pages | The pages asked for are exactly the pages listed |
| `\$6` becomes `\6 dollars`; a keypad's `before` moves into the question | Money is left as written; a keypad's own `before` stays its own |
| Two plans with one title: the second cannot save | Each course gets a free short id; the title stays as chosen |
| A plan covers one of four requested ideas and says "every lesson is made" | A plan lists the outcomes asked for; each needs a lesson or a later unit; the course is finished only when each has a written lesson |
| "SNC2D unit 2: optics" is treated as biology | A named topic wins over a unit number |
| The card fails and the save loses its link | The link and ids come from the save, never from the card |
| The schema asks the author for `worked`, which only Syntax writes | Server-made fields are not in any author shape |

## 7. Where the teaching lives

The course-authoring skills are removed from the MCP, as T'jae asked. There is no `guide` tool, no skill files, no prompts and no skills extension. What an AI is taught lives in `packages/mcp/directions/`, one short file each:

- `types.md`: the five lesson types (section 3).
- `writing.md`: the writing foundation (section 4).
- `subjects.md`: one paragraph each for maths, programming and SNC2D science.
- `instructions.md`, `tools.md` and `apps/`: what the server and each tool say.

`teach.ts` builds every reply from these files and the plan. A later skills product, for clients that read skills, can be made from the same files.

## 8. How it is proved

1. **Replays of the bugs.** Each row of section 6 is a server test that fails today and passes after.
2. **A weak-author replay.** A scripted author makes the mistakes small models make: pages counted from 1, a fence in a choice, a retried save, a lesson sent out of order, a half-patch, a missing field. Each must recover in one more call.
3. **The pilot.** The three cases from the Course Authoring Pilot, made by fresh AIs that see only tool replies, before and after. Measured: refused writes, calls, kilobytes read. Scored blind by a separate reader with the pilot scorecard (scope, progression, explanation, activity, feedback, independent use).

A small model (Gemini Flash, GPT mini) could not be run from this environment: no model API is reachable here. The test that matters most is T'jae's own Gemini on Alpha, with the same three prompts.

## 9. Decisions

1. Nothing is asked before it is taught, and the system prevents it rather than refusing it: the plan orders the new ideas once, every brief says what the learner knows and what this lesson teaches, and lays the pages out explain-then-ask. A check on saved pages is a backstop that refuses only a question about code shown nowhere before.
2. A lesson's type (Understand, Explore, Practise, Apply, Master) says what it is for. It guides the plan and the brief; Syntax enforces no page count or page order for it. A course starts with Understand and ends with Apply or Master.
3. A plan lists the outcomes the person asked for. The course is finished only when each has a written lesson.
4. Every reply opens with what happened and the next call, and ends with the next call. The text holds everything; the structured copy holds state and ids.
5. A lesson brief is at most ten lines, most important first.
6. The writing foundation is six rules, each with a weak line, a strong line and the reason, from another subject.
7. Syntax refuses only what breaks a page or makes it wrong, and says the exact fix. Teaching-quality findings are notes shown at review.
8. Only the next planned lesson can be written. A repeated save returns the saved result.
9. A repair is any page with `at`; `at` is used exactly as sent.
10. The course-authoring skills and the `guide` tool are removed from the MCP. Teaching lives in `directions/`.
11. A course does not open with a page about what it will teach. Its first lesson opens with the idea in one sentence and a worked example. This changes N234.
12. Nothing ships to Alpha or Beta without T'jae's yes.
