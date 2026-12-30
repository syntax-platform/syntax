# Historical progress report: course authoring rebuild

This is the original pilot report from `authoring-rebuild`; it is not the current status. PR #741 has since merged to Beta. Follow-up work is on a separate branch based on that merge. Current decisions and source study: [README.md](README.md), [SOURCES.md](SOURCES.md), and [research/17-freecodecamp-and-railway.md](research/17-freecodecamp-and-railway.md).

## In one minute

The rebuild works end to end, and every check on the PR passes. A fresh AI, seeing only what Syntax's tools say, built all three pilot courses on the new version without getting stuck.

- **Refusals fell by more than half.** 10 of 48 lesson saves were refused (21%), against 15 of 30 (50%) before.
- **Every new course opens with a real introduction**, and later lessons bring earlier ideas back. Before, two courses had a partial opening and one had none.
- **Quality was mixed.** In a blind review the new maths course scored higher than the old one. The new Java and optics courses scored lower. I know why in both cases, and both causes are in Syntax's replies, not in the AI.
- **Not proved yet:** a small model. None can be reached from this machine.

```
                     BEFORE (today's Syntax)     AFTER (this branch)
Lesson saves refused  15 of 30  ██████████        10 of 48  ████
Java course           12 / 12                     11 / 12   one false Java claim
Maths course          11 / 12                     12 / 12
Optics course         12 / 12                      9 / 12   no drawn diagrams
Opens with an intro   2 partial, 1 none            all three
```

## 1. What was done this session

1. **Checked the branch.** GitHub was reachable, and the branch on GitHub was 2 commits ahead of the zip. Those commits had already moved the last old server tests to the blueprint flow, so nothing was missing.
2. **Fixed the 3 failing CI checks.** All three were left over from removing Syntax's own skills and the `guide` tool:
   - The server image still copied the deleted `packages/mcp/skills` folder, so the image could not be built.
   - The release test caught the same missing path.
   - The MCP proof script still called `guide` and `plan_course`. It now reads the server's instructions and grows a course from a blueprint.
3. **Ran every check.** App tests: 1551 passed. Server: 158 passed. MCP: 59 passed. Course rules: 921 passed. The only failures are the 3 full-Python tests, because that runtime cannot be downloaded on this machine; CI runs them and they pass there. The type check and the build pass. On GitHub, every check on the PR is green.
4. **Reran the three pilot courses** with fresh AIs, using word for word the same prompts as the baseline.
5. **Had a separate AI score all six courses blind**, without knowing which version made which.

## 2. How the pilot was run

Each author is a fresh AI that knows Syntax only through its tools, the way Gemini sees them in a browser: plain text, no cards. It may not read files. When Syntax says to ask the person, it assumes they said "Just start, use your best judgement".

```
 Author AI  ──(shell)──▶  call.ts  ──MCP over HTTP──▶  local Syntax server (this branch)
     ▲                                                        │
     └──────────── the exact text the tool returned ◀─────────┘
                    (also logged: call, arguments, reply, size)
```

The three requests were the same as before: Java ticket prices, Grade 10 maths pricing plans, and SNC2D mirror reflection.

## 3. What the AI actually sees, call by call (the Java course)

These are the real calls and replies, shortened only where marked `…`.

### Call 1: the AI says what the course is about

```
AI ──▶ blueprint_course
       { "subject": "code", "subtype": "Java",
         "topic": "A small Java ticket-price program",
         "level": "beginner", "request": "ready",
         "learner": "Adult who understands whole numbers and ordinary arithmetic
                     but has never written a program." }

AI ◀── (5.9 KB)
       Nothing is saved yet. Read this, then send the blueprint.
       Next: blueprint_course {…, "key":"code-beginner-uhni", "name":"…",
             "goal":"…", "outcomes":["…"], "chapters":[{"name":"…","can":"…",…}]}

       ## The blueprint
       A blueprint is the shape of the course, not its lessons. You will write
       each lesson when you reach it, knowing what the lessons before it taught.
       …
       The first chapter is the introduction, as W3Schools opens Java with
       "What is Java?" and "Why use Java?" …
       ## This level: Beginner …   ## This subject …
```

Nothing is saved yet. The AI gets the teaching for this subject and level once, and the key to send with the blueprint.

### Call 2: the blueprint, which is the whole plan

```
AI ──▶ blueprint_course
       { …, "key": "code-beginner-uhni", "name": "Ticket Prices in Java",
         "goal": "Write or finish, on their own, the Java rule that prints the total
                  price for a new ticket order, applying the 2-off discount …",
         "outcomes": [ "Understand the printed output …",
                       "Understand how the price is calculated …",
                       "Understand how the program decides when the discount applies …",
                       "Get enough practice to write or finish the rule …" ],
         "chapters": [ { "name": "Meet Java and Print a Result",     "outcomes": [1] },
                       { "name": "Calculate the Order Price",        "outcomes": [1,2] },
                       { "name": "Make the Program Decide",          "outcomes": [1,2,3] },
                       { "name": "Write the Rule for a New Order",   "outcomes": [1,2,3,4] } ] }

AI ◀── (5.2 KB)
       The blueprint is saved: "Ticket Prices in Java", level beginner, 4 chapters,
       courseId "048bf80b-…". Write one lesson at a time, in order, with write_lesson.
       ## How a lesson is written   (7 rules, each with a weak and a strong example)
       ## The page kinds            (only the kinds this subject uses, with their fields)
       ## Write this now
       Chapter 1 of 4: "Meet Java and Print a Result". …
       Nothing is taught yet. Start from what the learner knows: Adult who …
       This is the course's introduction. Open with a text page that says what
       A small Java ticket-price program is, what people use it for and why it is
       worth learning …
```

No lesson is planned ahead, and no number of lessons is fixed.

### Call 3: the first lesson, refused once for its format

```
AI ──▶ write_lesson { "chapter": 1, "name": "What a Java Program Is",
                      "taught": [ "A program is a list of instructions …", … 5 lines ],
                      "pages": [ 5 pages ] }

AI ◀── This lesson is not ready for its learner.
       - pages[0].parts[2].say: A part is at most 220 characters. …
       - pages[0].parts[0].on: Only the last part may leave "on" out. …
       Nothing was saved, and your pages are kept. Send only page 0, with "at" as
       shown, and only its fields that change.
```

The AI resent page 0 alone, as a plain `body`, and the lesson saved.

### Call 4: saved, and the next brief says what was taught

```
AI ◀── Saved "What a Java Program Is" in chapter 1.
       Syntax noticed 3 things to look at when the course is finished.
       ## Write this now
       Chapter 1 of 4: "Meet Java and Print a Result". …
       Taught so far: A program is a list of instructions the computer follows in order,
         top to bottom; Java is a programming language used for apps, websites and
         machines such as ticket kiosks; A Java program starts running at the line with
         main; System.out.println(...) prints what is inside the brackets on its own
         line; Text in double quotes is printed exactly as written.
       Usually next: practise, with the help still on screen.
```

This is how nothing is asked before it is taught. The AI writes each lesson knowing exactly what the learner has seen, so it does not need to be refused afterwards.

### Later: the brief names old ideas to bring back

```
AI ◀── … Chapter 3 of 4: "Make the Program Decide". …
       In this chapter so far: "Compare the Ticket Count", "Take 2 Off With if", …
       Usually next: apply, then master to finish the chapter: questions on this
         chapter and on earlier ones, in mixed order.
       Use again, beside this chapter's ideas: A whole number written without quotes
         inside println is printed as a number; Java works out arithmetic inside …
```

The AI then sends what it reused, in `uses`:

```
AI ──▶ write_lesson { "chapter": 3, "name": "Check: Deciding the Discount",
                      "endsChapter": true,
                      "uses": [ "Java works out arithmetic inside println before printing",
                                "println(total) with no quotes prints the value …",
                                "if (comparison) { … } runs … only when it is true",
                                "Testing a rule on both sides of its boundary: check 4 and 5", … ] }
```

### Before, for comparison: today's Syntax

```
AI ──▶ plan_course { "topic": "Java ticket prices", … }
AI ◀── topic: Too big: expected string to have <=80 characters

AI ──▶ write_lesson { lessonId, pages }   (lesson planned in advance)
AI ◀── This lesson is not ready for its learner.
       - pages[4]: This asks about "int" before anything has explained it. …
       - pages[0]: "string" is used in "…", and nothing has said what it means. …
```

Before, Syntax planned every lesson at the start and then refused lessons on guesses about teaching. Now it tells the AI what was taught before each lesson, and only flags a doubt.

## 4. The new Java course's introduction chapter

Chapter 1, "Meet Java and Print a Result", has 4 lessons:

```
Chapter 1  Meet Java and Print a Result
│
├─ 1. What a Java Program Is          text → read-code → 3 questions
│     "A program is a list of instructions a computer follows, one after another.
│      Java is one language for writing those instructions precisely.
│      People use Java for phone apps, banking systems, websites and machines like
│      ticket kiosks. A kiosk program takes how many tickets you want, works out the
│      price and shows it. That is the program you will build here …"
│     then a 2-line program that prints "Tickets: 2" and "Total: 6",
│     stepped through line by line, and "Where does this program start running?"
│
├─ 2. Print a Ticket Receipt          read-code → fill the gap → put lines in order → predict
├─ 3. Write Your First Receipt        a real Java editor: print 3 exact lines
└─ 4. Check: Reading Printed Output   mixed questions: find the missing ;, count the lines …
```

Before, the old Java course started straight on a program ("A program is a list of instructions…"). It never said what Java is or why it is worth learning.

## 5. How later chapters reuse earlier ideas

```
Chapter 1 Print ──────────┬──────────────┬──────────────┐
                          ▼              ▼              ▼
Chapter 2 Calculate   "Total: " + total  │              │
   int, =, *              │              │              │
                          ▼              ▼              ▼
Chapter 3 Decide      if (tickets >= 5) { total = total - 2; }   then println
                          │
                          ▼
Chapter 4 Rule        price(int tickets) uses * , if and println together
                          │
                          ▼
Course end            "Your Own Ticket Kiosk": tests price(2)=6, price(4)=12,
                      price(5)=13, and a hidden price(20)=58
```

- **Each brief** names the earlier ideas that have not been used for longest.
- **Each chapter ends** with a mixed check. Chapter 3's check asks about printing, arithmetic, storing and deciding in mixed order.
- **The course ends** with the learner's own project, checked by tests.

The maths course did the same: Gym X and Gym Y, met in chapter 2, came back in chapters 3 and 5.

## 6. The pilot scorecard

### Saves

| Course | Lesson saves | Refused | Lessons saved | Reading, KB |
| --- | --- | --- | --- | --- |
| Java, before | 10 | 5 | 5 | 52 |
| Java, after | 24 | 6 | 18 | 82 |
| Maths, before | 7 | 2 | 5 | 71 |
| Maths, after | 14 | 2 | 12 | 64 |
| Optics, before | 13 | 8 | 5 | 56 |
| Optics, after | 10 | 2 | 8 | 55 |
| **All, before** | **30** | **15 (50%)** | 15 | 179 |
| **All, after** | **48** | **10 (21%)** | 38 | 201 |

- The optics opening took 7 tries before. Now no optics lesson took more than 2.
- A course now has as many lessons as its AI chose, because nothing fixes the count. The AIs made more lessons, so they read a little more in all, but about half as much per lesson: 10 to 14 KB per lesson before, 5 to 7 KB now.

**What the 10 refusals were:**

| Kind | Count | Example |
| --- | --- | --- |
| A limit the AI was not told about in advance | 5 | a `taught` line over 160 letters (2), a text part over 220 letters, `uses` over 8 items, `choose-many` takes `answers` |
| A real mistake, fairly caught | 2 | the AI wrote `\$25` inside maths; a note on `;`, which appears 3 times in the code |
| **Syntax's own mistake** | **3** | see below |

Syntax's own mistakes:
1. **Put-in-order of code lines refused as "asks about code that is not on the page".** The code was on the page: it was the lines to put in order.
2. **A second refusal for the same reason**, on a question whose code stood only in its words.
3. **A maths prompt refused for "an odd number of $ signs" when it had four.** Syntax had glued the keypad's answer label ("C = \$") onto the front of the question, then counted that dollar sign.

### Blind quality review

A separate AI scored each course 0, 1 or 2 on six rows, without knowing which version made it. 2 means the pages are enough on their own; 1 means a learner still needs outside help.

| Course | Scope | Progression | Explanation | Activity | Feedback | Own use | Total | Critical |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Java, before | 2 | 2 | 2 | 2 | 2 | 2 | **12** | 0 |
| Java, after | 1 | 2 | 2 | 2 | 2 | 2 | **11** | 1 |
| Maths, before | 2 | 2 | 2 | 2 | 1 | 2 | **11** | 0 |
| Maths, after | 2 | 2 | 2 | 2 | 2 | 2 | **12** | 0 |
| Optics, before | 2 | 2 | 2 | 2 | 2 | 2 | **12** | 0 |
| Optics, after | 2 | 2 | 1 | 1 | 2 | 1 | **9** | 1 |

## 7. What got better and worse, and why

**Maths got better (11 → 12).** It uses the class's graphs and substitution together throughout. It says what each coordinate means, and it catches a learner who mixes up the cost and the number of minutes: typing 150 gets "150 is the minutes at break-even, the first coordinate."

**Java got worse (12 → 11), for two reasons:**
1. **It grew past the request.** The person asked for a short course "about those things". The AI wrote 18 lessons and added methods and `return`, which nobody asked for. Nothing in Syntax's replies says to keep to the size and scope the person asked for.
2. **One question states something false.** It says that a method with an `if` after `return total;` gives 18 for 6 tickets. In Java that code does not compile at all.

**Optics got worse (12 → 9), for one reason in Syntax's reply.** The old course had the learner drag the normal and the reflected ray on a drawn mirror, using the `plot` page. The new reply's list of page kinds for science leaves `plot` out. So the AI asked Syntax for a "figure", got nothing, and drew every ray diagram as text characters. In one of them, the 25° label sits on the wrong side of the normal.

## 8. Other faults found in the replies

- **Notes that break rule 2 (no hard-coded counts):** "This lesson has 7 pages. Cut what the next lesson does not need", "2 is the most" new words on a page, and "at least as many pages to do as to read". The blueprint directions also say "two to four sentences" for a chapter's `about`, and the last chapter's brief says "two to four short requirements".
- **Notes that contradict Syntax's own directions:**
  - The introduction page is flagged for naming "program", "Java" and "output", which is what it was told to say.
  - Every chapter-end check is flagged for "no page explains anything", which is what a check is for.
  - Bold step labels like **Undo the fee** are counted as new words.
  - "Shown, for later" keeps listing ideas after a lesson taught them, and "Use again" suggests ideas the AI already reused. Both match the AI's wording exactly, letter for letter, so the same idea in other words is missed.
- **Missing from the page list:** `choose-many` for code, and `plot` for science.
- **The course end for maths and science:** the brief asks for "the learner's own project" with details the learner chooses. Only code has a page that can check that (a workspace with tests). Maths and science need their own kind of ending in their subject file.
- **The course picture ignored the AI's list** in the optics course.

## 9. What is left

**Next: the fixes, then the pilot again.**

1. Fix Syntax's 3 false refusals.
2. Take the hard-coded counts out of the notes and directions.
3. Make the notes agree with the directions.
4. Match "for later" and "used again" by meaning, not exact words.
5. Add `plot` to science's page kinds, and `choose-many` to code's.
6. Give each subject its own way to end the course.
7. Tell the AI each field limit up front, so it never meets one by surprise.
8. Say in every brief to keep to the size and scope the person asked for.
9. Rerun the three pilots and the blind review, and compare with both runs above.

**Not proved yet:**
- **A small model.** This machine can only run strong models, and has no key for a small one. The real test is a small model, such as Gemini, against Alpha. Alpha only gets this branch through a merge to main, which needs your yes.
- **The course page with chapters** has not been looked at in a browser on a phone and a computer.

**After that, the Beta plan.** I will set out what a Beta release would involve and wait for your yes. Nothing is merged or released until then.

## Evidence on the branch

- `plan/authoring/rerun-1/`: the three new courses as saved, the measurements and the blind review.
- `plan/authoring/baseline/`: the three courses from before, and every refusal.
