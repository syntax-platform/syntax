# Syntax course authoring design

**An AI in a browser should make a Grade 10 course a learner can follow without help, on its first or second try per lesson, from tool replies alone.** Syntax owns the course: its outcomes, its order, what each lesson is for and the shape of its pages. The AI's job is to teach the one idea in front of it, well.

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

## 2. The lesson types, by what they are for

A lesson type is a teaching purpose. The page kinds (code with notes, keypad, plot, workspace) are the parts a type is built from. These are T'jae's five stages from [How Syntax Should Teach](how-syntax-should-teach.md), made exact.

| Type | The learner | Appears | Built from | Syntax checks |
| --- | --- | --- | --- | --- |
| **Understand** | reads a worked example beside its explanation, then uses it once on a nearly identical case | first lesson of each new idea | one explaining page (text with steps, code with notes, a labelled diagram), then 1 or 2 questions | opens with an explaining page; at least one question follows it; at most 5 pages |
| **Explore** | changes one thing and watches what happens, then says the rule and predicts | after Understand, only when a page can show the effect of a change | code with a "try" note, code that runs, a plot | has a page where a change shows its effect; ends on a prediction question |
| **Practise** | finishes part of a real problem while the help is still on screen | after Understand or Explore | 2 to 4 questions, each with the worked part shown and one decision left | at least 2 questions; no page longer than 120 words of reading |
| **Apply** | solves a whole problem alone, in a fresh case, with no method named | after Practise | a workspace for code, multi-step questions for maths and science | no explaining page; the last question's likely mistake has its own reply; code tests cover both sides of any rule |
| **Master** | meets an unfamiliar problem, chooses the method, and uses an idea from an earlier lesson | last lesson of a course or unit | the same as Apply | no explaining page; it is last |

The order is a ladder, not a script. A unit starts with Understand and ends with Apply or Master. Explore is optional. A course of two ideas can be Understand, Practise, Understand, Practise, Apply.

### What each looks like in the three curricula

**Programming (Java tickets).**
- Understand: the ticket program with a note on `if (tickets >= 5)`: "At four tickets this is false, so the total stays at 12." Then: "What does it print for 5 tickets?" A reply to 15: "At five, `tickets >= 5` is true, so the program takes 2 off."
- Explore: the same program with a "try" note that changes `>=` to `>`. The learner sees five tickets lose the discount. Then: predict the total for 5 with `>`.
- Practise: starter code with the price line written and the `if` line missing. Tests at 4, 5 and 6.
- Apply: a workspace: write `price(tickets)` from a new rule (4 each, 5 off at ten or more). Tests at 9, 10, 11 and one hidden case, so returning one number fails.

**Maths (two pricing plans).**
- Understand: "Plan A costs 6 plus 2 a visit; plan B costs 4 a visit." A table and the two lines meet at (3, 12), with "the 3 counts visits, the 12 is the price". Then: "How much does each plan cost at 3 visits?"
- Practise: the substitution with the first steps shown and the last left: $6 + 2v = 4v$, so $6 = 2v$, so $v = $ ?
- Apply: a fresh pair of plans. Which is cheaper at 10 visits, and from how many visits? Reply to the intersection's cost typed as visits: "12 is the price where they meet. The question asks for visits: read the other coordinate."

**Science (SNC2D, flat mirror).**
- Understand: a diagram with the mirror, the point where the ray hits, and a dashed normal at 90° to the mirror. "Angles are measured from the normal, not the mirror." Then: a ray 40° from the normal: what is the reflected angle?
- Practise: a ray 25° from the mirror, with the 90° corner marked: what is the angle to the normal? Reply to 25: "The 25° is measured from the mirror. The mirror and the normal make 90°, so 90° − 25° = 65°."
- Master: a tilted mirror and a ray given to the surface. Find the reflected ray's angle to the surface.

## 3. How a lesson is written

Every reply that asks for a lesson carries the same short writing foundation. Each rule has a weak line, a strong line and the reason, from a subject other than the course's, so the model learns the move and does not copy the example. The full text is [`packages/mcp/directions/writing.md`](../../packages/mcp/directions/writing.md).

1. **Say what it is in one sentence, then show it.** Weak: "In this lesson you'll follow a countdown, fix the number it misses, then write a loop." Strong: "A while loop repeats its block as long as its condition is true." The learner learns nothing from a plan of the lesson.
2. **Put the reason next to the thing it explains.** Weak: "Now put the discount logic into action." Strong: "At four tickets, `tickets >= 5` is false, so the total stays at 12." The reason sits on the line that causes the result.
3. **Use the numbers on the screen and say what each one means.** Weak: "The intersection is where both lines meet." Strong: "At three visits, both plans cost $12. The 3 counts visits. The 12 is the price."
4. **Label the steps of a worked example by what they do.** "Set the start. Check the condition. Change the count." Learners who see the purpose of each step solve new problems better.
5. **A wrong-answer reply says what the learner did and where to look, without the answer.** Weak: "Remember to apply the law of reflection." Strong: "The 25° is measured from the mirror. Start at the normal instead."
6. **Cut what does not teach.** No welcome, no story the idea does not need, no praise, no "let's dive in". One name for one thing.

## 4. The reply every tool gives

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

A brief has at most ten lines, most important first:

```
Lesson 2 of 4: "Deciding on the Discount" (Practise).
The learner can now: predict a total from tickets * 3.
They will: finish the if line so 5 or more tickets take 2 off.
Example to use: tickets 4, 5 and 6 give 12, 13 and 16.
Likely mistake: > instead of >=, so 5 tickets cost 15. Give that answer its own reply.
New words: comparison (a test that is true or false).
Pages: 2 to 4 questions, each with the worked part shown and one decision left.
Work out every answer before you send it.
```

## 5. What the server guarantees

Syntax checks facts and shapes. It does not guess at teaching quality and refuse.

**It refuses only what breaks or misleads a learner, and each refusal is predictable from the brief:**
- a field that is not in the page kind's shape, with the allowed forms listed;
- a wrong answer it can work out (keypad maths, a code test that fails, a ray angle that does not add up);
- a code exercise about a rule whose tests a constant answer would pass;
- a lesson that does not have its type's shape (Understand without an explaining page, Apply with one);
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

## 6. Where the teaching lives

The course-authoring skills are removed from the MCP, as T'jae asked. There is no `guide` tool, no skill files, no prompts and no skills extension. What an AI is taught lives in `packages/mcp/directions/`, one short file each:

- `types.md`: the five lesson types (section 2).
- `writing.md`: the writing foundation (section 3).
- `subjects.md`: one paragraph each for maths, programming and SNC2D science.
- `instructions.md`, `tools.md` and `apps/`: what the server and each tool say.

`teach.ts` builds every reply from these files and the plan. A later skills product, for clients that read skills, can be made from the same files.

## 7. How it is proved

1. **Replays of the bugs.** Each row of section 5 is a server test that fails today and passes after.
2. **A weak-author replay.** A scripted author makes the mistakes small models make: pages counted from 1, a fence in a choice, a retried save, a lesson sent out of order, a half-patch, a missing field. Each must recover in one more call.
3. **The pilot.** The three cases from the Course Authoring Pilot, made by fresh AIs that see only tool replies, before and after. Measured: refused writes, calls, kilobytes read. Scored blind by a separate reader with the pilot scorecard (scope, progression, explanation, activity, feedback, independent use).

A small model (Gemini Flash, GPT mini) could not be run from this environment: no model API is reachable here. The test that matters most is T'jae's own Gemini on Alpha, with the same three prompts.

## 8. Decisions

1. A lesson's type is its teaching purpose: Understand, Explore, Practise, Apply, Master. Every planned lesson names one.
2. A unit starts with Understand and ends with Apply or Master. Syntax refuses a plan that does not.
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
