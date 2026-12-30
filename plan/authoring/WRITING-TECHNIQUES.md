# What W3Schools actually does sentence by sentence, where the AI's lessons break, and how to get Gemini there

T'jae's verdict on the first version (17:40): the techniques were generic. They were: "one claim per sentence" and "cut what doesn't teach" are in every style guide, and a model already knows them. This version starts from the pages themselves.

**Method.** I read five W3Schools Java pages (Output, Variables, Strings, If...Else, While Loop) sentence by sentence on 30 December: each sentence's opening words, length, subject, and where the code boxes fall. W3Schools blocks copying its pages word for word, so its lines are quoted only in short pieces. Against them I put AI-written lessons from this branch, quoted exactly:

- `rerun-1/ticket-prices-in-java.md`, written by a strong model through the MCP, guided by Syntax's instructions.
- `voices/java-in-three-voices.syntax`, the Plain voice T'jae played and called bad.
- `trial-intent/v2-lessons-java.md`, written with the newest guidance.

No course written by Gemini is saved anywhere I can reach; the Beta course lives only on Beta. A strong model making these mistakes points at our guidance more than at the model, and section 3 shows the guidance lines that cause each one.

## In short

```
W3Schools page                         AI lesson
──────────────                         ─────────
heading = one case of the construct    heading = a step in a story
one sentence: what the next box shows  a paragraph: setting, plan, terms
box                                    box, then a note on every line
one sentence: the one new thing        three facts about the same line
same box, one token changed            a new example with new content
"If you forget the quotes, an error    "The quotes are missing. What
 occurs:" then the error               happens?" with nothing shown
"integers (whole numbers)"             "a frame like this"
unexplained parts: never mentioned     "you don't need to understand
                                        public, class, static, void…"
```

---

## 1. The W3Schools Output page, one sentence at a time

The page teaches three things in nine sentences and six code boxes: about 120 words of prose, around 20 words per box. Here is the job each sentence does.

| # | Sentence (short quote or paraphrase) | Its job |
|---|---|---|
| 1 | "You learned from the previous chapter that you can use…" `println()` to print text | Starts from what the reader already did. Nothing new yet |
| – | box: the Hello World line | Shows the known thing again |
| 2 | "You can add as many println() methods as you want." | Widens the rule. Still no new idea |
| 3 | "Note that it will add a new line for each method:" | The one new fact, and only because the next box makes it visible |
| – | box: three `println` lines | The fact, made visible |
| 4 | Heading "Double Quotes". Text must be wrapped in double quotes | Names the rule |
| 5 | "If you forget the double quotes, an error occurs:" | **Tells** the result before showing it |
| – | box: the working line, then the same line without quotes | Two versions, one token apart |
| 6 | Heading "The Print() Method". "There is also a print() method…" similar to `println()` | Defines the new thing by the old one |
| 7 | "The only difference is that it does not insert a…" new line | Names the single difference |
| – | box: two `print` lines | Shows it |
| 8 | "Note that we add an extra space…" | The one trap that box contains |
| 9 | "In this tutorial, we will only use println()…" | A decision that closes the topic |

What the page leaves out is just as deliberate. It never mentions `class`, `public`, `static` or `main`, though every box contains them. It never says why you would want to print, never sets up a story, and never asks a question.

The other four pages follow the same pattern. On the Strings page, seven methods get about 20 sentences, and each method gets one: "The toUpperCase() method converts a string to upper case letters." Then a box. No reasons, no warnings, no recap.

## 2. Eight techniques, each with W3's line, the AI's line, and the cause

### 1. Teach only what this example makes visible

**W3:** a fact arrives together with the box that shows it. The new line after `println` is mentioned only above the box with three `println` lines. On their own page, the quotes get their own section with their own box.

**AI** (rerun-1, the note on one line of the first program):
> "This line prints `Tickets: 2` on the screen. `println` prints what is inside the brackets, then moves to a new line. The text in double quotes is printed exactly as written, without the quotes."

That is three facts on one line. The program prints only one line per statement, so the new line after `println` can't be seen yet, and the reader has to take it on trust.

**Why the AI does it:** our guidance tells it to. `subjects.md` says "Explain the line that produces each result, beside that line", and a read-code page asks for a note on every line. The AI empties everything it knows about a line into that line's note.

**Check:** a note may only state what the program's own output shows.

### 2. Tell the result, then show it, and never ask first

**W3:** "If you forget the double quotes, an error occurs:" Then the broken line and its error. "This example counts from 3 to 1, and then prints…" Then the loop. The reader reads the code to confirm what they were told, not to guess.

**AI** (Plain voice, the second page of the course):
> "The double quotes are missing. What happens when you run this line?"

No page before it had shown a line without quotes. That is the "asked before taught" T'jae flagged when playing it.

**Why:** three lines in our guidance send the model there. `types.md` says "End by having them predict a case they have not tried." `subjects.md` says to "let the learner change one line and predict what happens". The v2 intent says "Need: ...seeing Java refuse the same words without quote marks". Each makes predicting the point of the page. W3's teaching pages have no questions at all; its practice lives on separate pages.

**Check:** `askedBeforeTaught` already catches terms. It should also catch outcomes: a question whose answer is an output or an error that no earlier page has shown.

### 3. Use the real word, with the plain word in brackets

**W3:** "stores integers (whole numbers)", "the index (the position)", the heading "Declaring (Creating) Variables", "Uppercase letters (If or IF)". The term the reader needs stays, and the gloss comes along in brackets, in the same sentence.

**AI:**
> rerun-1: "Every Java program sits inside a frame like this."
> v2 intent: "Leave out: ... the word "string" ..."
> v2 lesson title: "Make the booth's sign"

"Frame" isn't Java. A learner who searches for it, or hears a teacher say "class", has nothing to connect it to.

**Why:** `levels.md` says "words used at home. One new word in a lesson." The model obeys by swapping in stand-in words.

**Check:** a glossary of real terms. Flag a stand-in word, such as frame, box or sign, used where a term belongs.

### 4. Leave the parts you aren't teaching unmentioned

**W3:** the Output page shows `public class Main` and `public static void main` five times and never names them.

**AI** (rerun-1):
> "For now, you don't need to understand `public` and `class`. … You don't need to understand `static`, `void` or `String[] args` yet."

That puts five new terms in front of the reader in order to tell them to ignore all five. Naming something makes it the topic, so the reader now wonders about all five.

**Why:** our own `writing.md` hands the model that exact sentence as the right way: "For now, you don't need to understand `public`, `static` and `void`. You'll learn them later." The model copied it almost word for word.

**Check:** flag a term that is named and also deferred on the same page. At most one forward pointer, at the end of a page, like W3's "You will learn more about data types in the next section."

### 5. A comparison is one line long, and its nouns become the code's names

**W3** (If...Else): "Think of it like real life: If it rains, take an umbrella. Otherwise, do nothing." That is three short sentences. The next box declares `isRaining`, so the comparison's own words become the variable's name, and the comparison is never mentioned again.

**AI** (rerun-1, the course's first page):
> "People use Java for phone apps, banking systems, websites and machines like ticket kiosks. A kiosk program takes how many tickets you want, works out the price and shows it. That is the program you will build here: one ticket costs 3, and orders of five or more get 2 off. First piece: making a program show a result."

The story becomes the setting for every page that follows. Our hand-written benchmark does the same with its launch crew, and that is the main reason T'jae found its first lessons wordier than W3's.

**Why:** every code example in `writing.md` is about tickets (`tickets >= 5`, "At four tickets…"), and the model carries that world into the course.

**Check:** a story sentence with no name in the next box that matches it.

### 6. Show the broken version next to the working one, one token apart

**W3:** `println("This sentence will work!")` beside the same line without quotes and its error. In the While Loop section "While Loop With False Condition", the same loop starts at 10 instead of 0 and runs zero times. In If...Else: "Here is the same example with the value false…" The reader sees exactly one change.

**AI** (rerun-1, about the semicolon):
> "The semicolon `;` ends each instruction, the way a full stop ends a sentence. … Without `;` Java refuses to run the program."

The broken line is described and never shown, and there's a comparison to a full stop where one line without `;` and its error would have done.

**Check:** when a page states what goes wrong, it shows the wrong version and its real error.

### 7. Explain the example by repeating its values

**W3** (If...Else, "Example explained"): "As x is 20, and y is 18, and we know that 20 is greater than 18, we print…" The explanation is the run, with numbers.

**AI** (Plain voice, the `why` on the first page):
> "The println() method prints whatever is inside the double quotes, so when you changed the text, the output changed too."

That restates the rule and contains no value from the page.

**Check:** a `why` must contain a value or token that appears on its page.

### 8. Each heading names a case of the same construct

**W3** (While Loop): "Countdown Example", "While Loop With False Condition". (If...Else): "Using Boolean Variables", "If Without Braces", "Potential Problem", "The Safe Way". The page is a tour of the cases of one thing.

**AI** (rerun-1 lesson titles): "What a Java Program Is", "Print a Ticket Receipt", "Write Your First Receipt". These are steps in a story.

**Check:** in the blueprint, each lesson heading names the construct or a case of it.

### What I dropped from the first version

"One claim per sentence", "short sentences", "present tense", "cut what doesn't teach" and "one name per thing" are all true, and none of them is what fails. The AI lessons above already have short sentences. They fail by explaining too much on one line, asking first, inventing words, naming what they skip, and wrapping everything in a story. "The code is the subject" survives only as part of technique 1.

## 3. The fault is mostly in our guidance

| Failure | The guidance line that causes it |
|---|---|
| A note explains everything about a line (1) | `subjects.md`: "Explain the line that produces each result, beside that line" |
| Asks before showing (2) | `types.md`: "End by having them predict a case they have not tried." `subjects.md`: "change one line and predict what happens" |
| Invented stand-in words (3) | Not `levels.md`, as first written here: its "words used at home" is for the elementary level only. The v2 trial guidance's "Leave out ... the word string" did it, and no guidance line asked for the real word |
| Names what it skips (4) | `writing.md` gives "you don't need to understand `public`, `static` and `void`" as the model answer |
| Story wrapper (5) | every code example in `writing.md` is about tickets |

These lines contradict each other. `writing.md` now says "Show it before you ask about it", while `types.md` still says to predict an untried case. A strong model obeys whichever line it read last. A weak one follows whichever line comes first, as section 5 explains.


## 3b. Built: the repertoire in layers, first pass (30 December, 18:05; superseded by 3c)

T'jae's direction: not hard-coded fixes, but a layered system of corrections the model learns as principles. Each correction is a principle, its reason, and the weak line it came from beside a strong one. It sits at the widest level where it holds, and is handed out only to courses where it applies.

```
general     packages/mcp/directions/writing.md            every course
  14 corrections. Each shows its pair from another subject than the course's, so the move is learned, not the words.
subject     packages/mcp/directions/writing-by-subject.md  only the course's own subject
  code 8 · maths 5 · science 3. Pairs from more than one language or topic.
narrower    packages/mcp/directions/topics/<topic>.md      one language or topic
  only when a lesson shows a need no wider principle covers. None yet.
```

How a correction is placed. The println case ("prints what is in its brackets") is not stored as itself. It is one instance of a code principle: call each symbol by its name and show it the first time. "In c the angle is wrong", "In chapter 1 you…" and "the words around it" are one general principle: point with the exact name or text.

| Level | Correction | From |
|---|---|---|
| general | Give each section one case: a heading, a sentence or two, then the example | W3 headings; AI's setup paragraphs |
| general | Tie each fact to an example that shows it | technique 1 |
| general | Show it before you ask about it | technique 2 |
| general | Use the field's own word, with the plain word in brackets | technique 3; "Gather the x terms"; "flat mirror" |
| general | Point with the exact name or text | "the words around it"; "In c"; "In chapter 2" |
| general | Set apart what the learner types or sees | "int tickets = 2; . What"; outputs run into sentences |
| general | State a rule only as wide as what was shown | "every statement ends with a semicolon"; "Physics always…" |
| general | Cut what does not teach (now also course and screen talk, one-line comparisons) | technique 5; "You have seen every piece…" |
| general | Leave out what you are not teaching (replaces "Say what is for later") | technique 4 |
| code | Call each symbol by its name, and show it the first time | "what is in its brackets" |
| code | Put keywords and names in code font; never start a sentence with one bare | "if runs the lines…" |
| code | A person or the language does the work, never the code or the punctuation | "Brackets work out a sum" |
| code | Keep a whole line of code out of a sentence | "comes from int tickets = 4; and…" |
| code | Say "line of code" and "line of output", and quote an output line whole | "the line Price:" |
| code | Keep the language's symbols out of everyday arithmetic | "price = 9 * 3 = 27" |
| code | Show what a program prints right under it, on the same page | a separate "What You See When It Runs" page |
| code | Show an error in a box, and say what it means in general | "cannot find symbol = missing quotes" |
| maths | Show the general form first, then match each letter | "It is the slope m" before $C = mx + b$ |
| maths | Say what each letter stands for, with its unit | |
| maths | Write each kind of quantity one way | "$40", "40 dollars", "$\$40$" |
| maths | Name the operation before the line it makes | |
| maths | Put the answer back into the question | |
| science | Show the diagram the question is about | "In the diagram, a ray comes in from the upper left…" with no diagram |
| science | Give every measurement its unit and reference | "The gray 30° is to the mirror" |
| science | Keep what was observed apart from what is explained | |

Also fixed: `subjects.md` (explain a line only for what its output shows; predict a case like one seen) and `types.md` (predict a new case of a rule seen working). The example world in `writing.md` is no longer tickets everywhere.

Cost: the answer that hands out the writing comes once per chat and is now about 10,700 characters (was under 9,000). The test budget is 11,000.

Not built yet: mechanical checks for the countable corrections (a choice named by letter, a chapter named by number, a statement's `;` running into a sentence). They should come back as notes on a saved lesson, not refusals, so a small model is not sent round in circles.


## 3c. Second pass: mined, measured and pressure-tested (30 December, 18:28 to 18:52)

T'jae: "actually think hard." The first layers were 30 corrections from reading a few lessons. This pass is systematic.

### The corpus

Every AI-written course on the branch: 15 courses, 2,446 lines a learner reads (titles, explanations, prompts, choices, hints, replies, notes). Java, maths (linear systems) and optics, from the baseline, both reruns, the repertoire drafts and the three voices. All of them were written by strong models through Syntax's MCP. No Gemini-written course is saved where I can reach it.

### What breaks, counted

| Fault | Lines | Where |
|---|---|---|
| A code name or keyword in plain letters (`if`, `tickets`, `println`) | 159 | every Java course |
| A whole line of code in plain letters, often a choice | 134 | every Java course; my own benchmark had 8 |
| A pointer that is not the thing ("this line", "that part") | 107 | all |
| Money written two ways in one course ("$40", "40 dollars") | 96 | maths |
| A rule stated wider than shown ("always", "every") | 73 | all; about half are real |
| A reason with no number, code or step from its page | 64 | all |
| Talk about the screen ("What appears on the screen?", "the output panel") | 44 | Java |
| A sentence over 25 words | 41 | mostly maths and optics, describing a diagram in words |
| Talk about the course ("In chapter 2", "By the end", "You have seen every piece") | 33 + 31 | reruns |
| A made-up word where a term belongs ("frame", "the check", "box named price") | 22 | Java, optics |
| Choices named by order ("In c", "the first two") | 17 | all; my benchmark had 5 |
| A statement's `;` running into a sentence ("int tickets = 2; . What…") | 6 | rerun 2 |

Page shape, which T'jae called the formatting:

| | Explaining pages with a heading | Words before the first code box (median) | Code boxes per page |
|---|---|---|---|
| AI courses (reruns) | 0 to 5% | 24 to 59 | 0.2 to 0.5 |
| Hand-written benchmark | 92% | 20 | 1.4 |
| W3Schools (Strings page) | every section | about 15 | one per section |

The AI explains in walls of prose and shows code on separate pages. W3Schools puts a heading, a sentence and the code together, every time.

### The same moment in the best material

- **W3Schools** (five pages, section 1): one sentence per code box, the heading names a case, the result is told before it is shown.
- **Oak National Academy**, solving simultaneous equations by substitution: each lesson names its one common misconception ("not using brackets when one expression is substituted into another") and the fix sits next to it ("always use brackets when substituting"). Keywords are defined as "X means …".
- **A GCSE physics revision note** on reflection: the rule is said against its mistake: angles are measured "against this line, not the mirror". Terms are bold where first used, with "is called".

The rule-beside-its-mistake move is in all three and in none of the AI lessons. It became a general correction.

### Pressure test

Each correction was asked four things: does it hold in every subject of its layer; is it at the right layer; does it clash with another; can a weak model follow it as worded (one action, its reason, a weak and a strong line)?

| Correction | Holds? | Layer | Clash, and how it was settled |
|---|---|---|---|
| Show it before you ask about it | yes, all three | general | none |
| Tie each fact to an example that shows it | yes | general | none |
| Give each part a heading, a sentence, then the example | yes; scoped to explaining pages | general | merged with "Say what it is, then show it" |
| Point with the exact name or text | yes | general | clashed with "leave out what you are not teaching" (naming `public` to defer it). Settled: point exactly at what you teach or ask about; name nothing you defer |
| Use the field's own word, plain word in brackets | yes | general | none |
| Explain with the case on the page | yes, explanations and reasons | general | merged "Use the numbers on the screen" and "Put the reason on the line" |
| Set apart what the learner types or sees | yes | general | now covers choices and hints, where most of the 134 were |
| Say the rule beside the mistake it prevents | yes | general | new, from Oak and the GCSE note |
| State a rule only as wide as shown | yes | general | none |
| Name what each step does | yes | general | none |
| A wrong-answer reply says what they did | yes | general | none |
| Leave out what you are not teaching | yes, but W3Schools does say once "you need not understand this yet" | general | now allows one sentence, the first time, naming none of it |
| Cut what does not teach (now with screen talk) | yes | general | screen talk folded in; "say what it does, not where it shows" |
| Code in code font everywhere; a whole line in a box | code only | code | the two first-pass code rules merged |
| Call each symbol by its name | code only | code | your parentheses case is one instance of it |
| Name what a program does with its own verb | code only | code | new: "print, store, return", not "appears on the screen" |
| Line of code vs line of output | code only | code | none |
| Language symbols out of everyday arithmetic | code only | code | my own general example wrote "4 * 3" in prose; fixed |
| A person or the language acts | code only | code | none |
| Output under the program, same page | code only | code | none |
| Error message in a box, general meaning | code only | code | none |
| General form first; letters with units; one form per quantity; name the operation; put the answer back | maths | maths | none |
| Diagram on the question's page; measurement with unit and reference; seen apart from why | science | science | none |

Not adopted, and why:
- "Write a substituted number in brackets", Oak's misconception. The AI lessons already do it, so there is no evidence it fails. It belongs in the linear-equations topic file if a lesson ever shows the need.
- "Ask with the subject's command words (state, describe, calculate)". The AI's questions are not worse for lacking them.
- "Never start a sentence with So, Now or Note". 62 lines do, and W3Schools does it too ("Note that…").

### What the checks find now

Seven of the corrections can be counted, so Syntax now checks them on every saved lesson and notes them, without refusing (packages/course/src/wording.ts). Each was run on every AI course and on the hand-written benchmark, and narrowed until what it flagged on the benchmark was a real fault.

| Course | Code in plain letters | Pointing by place | Screen talk | `;` in a sentence | Reason with no case | Unheaded page | Two forms |
|---|---|---|---|---|---|---|---|
| Rerun 1, Java (65 pages) | 7 | 13 | 7 | 0 | 13 | 3 | 0 |
| Rerun 1, maths (81) | 0 | 12 | 0 | 0 | 2 | 8 | 1 |
| Rerun 2, Java (41) | 14 | 7 | 3 | 6 | 4 | 5 | 0 |
| Rerun 2, optics (29) | 0 | 2 | 0 | 0 | 0 | 5 | 0 |
| Benchmark before (120) | 8 | 7 | 0 | 0 | 3 | 0 | 0 |
| Benchmark after its fixes | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

The benchmark's own faults were real. Its choices showed code in plain letters, because only code in backticks is drawn in code font. Four replies said "the first two" about choices that are shuffled. One page said "as in chapter 4". All are fixed, and the course was proved again: 30 exercises in Syntax's Java, every program through javac.

## 4. Why teach the parts, not example sentences

```
example sentences ──► model copies the surface: topic, rhythm, length, opening words
                      (our ticket examples came back as ticket courses; our
                      "you don't need to understand public" came back word for word)

named techniques  ──► model applies a property to its own content
  + the reason        ("real word, plain word in brackets" works for SQL, maths, chemistry)

properties a      ──► code counts them and names the exact line to fix
  machine can check   (a question about an output no page has shown yet)
```

- **What a model learns from examples is mostly the form.** Min et al. (2022) found that replacing the labels in demonstrations with random ones "barely hurts performance". What carries over is the format and the distribution of the text. A sample lesson teaches its surface, not the decisions behind it. That is the copying T'jae saw.
- **A technique can be named and checked; a whole example sentence can't.** "Tell the result, then show it" is one property. An example sentence bundles ten properties with a topic, and nothing tells the model which ones matter.
- **The reason makes it generalize.** Anthropic's prompting guidance says that explaining why behind a rule lets the model "generalize from the explanation". Each technique above has its reason next to it for that purpose.
- **Each part can be checked separately.** A whole page judged as "good or bad" gives a model nothing to fix. "This note states two things the output doesn't show" does.

## 5. Can a weak model write to this standard?

**Not in one pass from a long guide. Partly, with structure and checks.**

What the research shows:

| Finding | Source |
|---|---|
| Following many rules at once collapses fastest in small models: gpt-4.1-nano follows 94% of 10 instructions, 52% of 100 and 16% of 500. Most failures are rules simply dropped, and later rules suffer more. | Jaroslawicz et al., *How Many Instructions Can LLMs Follow at Once?* (2025) |
| Even GPT-4o satisfied all of 5 instructions only 57% of the time, and all of 10 only 21%, when checked by rules. Judged by another LLM, those looked like 82% and 66%, which hides the drop. | *When Instructions Multiply* (2025) |
| Without outside feedback, a model checking its own work rarely improves it and sometimes makes it worse. | Huang et al., *LLMs Cannot Self-Correct Reasoning Yet* (ICLR 2024) |
| Even with correct, targeted feedback, models plateau short of the target. Most remaining errors are feedback they don't take up. | *Feedback Friction* (2025) |
| Draft, critique and refine as three separate prompts beat the same three steps in one prompt, which "may only simulate refinement". | Sun et al., *Prompt Chaining or Stepwise Prompt?* (ACL Findings 2024) |
| Turning instructions into yes/no checklist questions and refining against them gave a 7.8-point absolute gain. | Cook et al., TICK (2024) |
| Strict output formats reduce reasoning quality, and more so as the constraints tighten. | Tam et al., *Let Me Speak Freely?* (2024) |

What that means for us:

```
one prompt, every technique, small model      → drops most of them, mostly the later ones

  1. decide (intent: Now, After, Proof, Need, Leave out)     few rules
  2. draft the content and the code                          few rules
  3. code checks: run every program and every claimed        no model
     output, sentence length, glossary words, course and
     app talk, asked-before-taught
  4. rewrite only the flagged sentences, 3 or 4 techniques   few rules,
     at a time, each with its reason                          narrow target
  5. check again
```

- **Move everything countable into code.** Sentence length, one name per thing, output under every code box, course or app talk, asked-before-taught, and running every program and claimed answer can all be checked by code. In chapter 4, javac caught two wrong answers in my own drafts that a review would likely have missed.
- **Give each model pass three or four techniques**, the most important first, not all eight.
- **Use a fixed shape per page kind** (heading, definition, lead-in, code, output, why) so the model fills in blanks rather than inventing structure. Duolingo uses fixed exercise templates the same way.
- **The realistic ceiling:** a small model with this pipeline can get to correct, consistent and plain: right answers, short sentences, one name per thing, nothing asked before it is shown. Getting the last part, W3's smoothness across a whole course, is still a job for a strong model's final pass or a person. I couldn't test a small model from the build machine, so that ceiling is an estimate from the research above, not our own measurement. Our own evidence is limited to strong models: the intent-first guidance beat the old guidance in blind review (Java 9 against 4, maths 10 against 6; see `trial-intent/`).

## 6. What remains for Syntax

1. **Keep the prompt and check aligned.** The MCP now gives the shared writing principles and subject-specific code distinctions. Check changes in one place: when a rule moves, remove its conflicting version instead of layering another instruction over it.
2. **Add checks to the course check**, each pointing at the line to fix:
   - a note that states something the program's output doesn't show (1)
   - a question whose answer is an output or error no earlier page showed (2)
   - a stand-in word where a glossary term belongs (3)
   - a term named and deferred on the same page (4)
   - a story sentence with no matching name in the next box (5)
   - a stated error that is never shown (6)
   - a `why` with no value from its page (7)
3. **Run every claimed output**, not only the exercises: question code, code-like choices and every "This prints" box.
4. **Recheck the benchmark's opening and each transition** against the learner's prior knowledge; the course remains the bar, not permission to keep a weak example.
5. **Run the matched Gemini comparison** on the same briefs, with the real saved Gemini course in the review set. Blind-score the start, middle and finish and record refused saves, retries and stop/resume behavior. No matching Gemini course is currently visible in the connected account, so these results are not claimed here.

## 7. Gemini only: what Syntax can control today, and what it could

T'jae's direction (30 December, 17:31): Claude and ChatGPT are set aside, and the work goes into getting Gemini to make something good, using everything Gemini offers. I checked Google's current docs on 30 December rather than relying on memory.

### How Gemini reaches Syntax today

```
person ─▶ Gemini app (their model, their plan) ─▶ Syntax's MCP server ─▶ course
                 ▲                                       │
                 └──────── text answer = next prompt ────┘
```

Checked in the code: course writing has no Gemini API call at all. The Gemini app picks the model and talks to Syntax's tools (`packages/mcp/apps/gemini.md`, `src/site/create/connect/routes.ts`). The one Gemini API call in the repo writes release notes (`scripts/generate-release-notes.mjs`, `gemini-2.5-flash`).

That means the person's own plan sets the writer:

- **Free Gemini app:** no model menu. Auto sends most prompts to Flash-Lite, and only some to Flash or Pro. Low, Medium and High effort are rolling out to everyone ([9to5Google, Oct 2026](https://9to5google.com/2026/10/09/gemini-auto-free-users/)). Free and school chats hold about 32,000 tokens.
- **Paid plans:** Helium, and Neon on AI Pro and Ultra (`INTAKE-AND-UI.md`).

So the "weak model" is most often Flash-Lite, chosen by Google, not by us.

### What Syntax can and can't set in the app

| Gemini feature | In the Gemini app | Where Syntax has it instead |
|---|---|---|
| System instructions | Partly. The server's instructions "will be added directly to the model's system prompt" ([Google](https://developers.google.com/connected-apps/mcp/server-optimization)). | `apps/gemini.md` |
| Thinking level | No. The person picks the effort. | Nothing |
| Temperature, top-p | No. Newer Gemini models ignore them anyway: "Gemini 4 and Gemini 3.6+ models ignore custom values for `temperature`" ([prompting strategies](https://ai.google.dev/gemini-api/docs/prompting-strategies)). | Nothing, and nothing lost |
| Structured output (response schema) | No, but tool arguments have a schema. Enums, required fields and item counts shape what the model sends. | Each tool's input schema |
| Function calling | Yes. This is how Syntax works. | The tools |
| Prompt chaining | Yes, through tool answers. "The response is the next prompt." | Each tool answer says what happened and asks for one next step |
| Code execution | No. Gemini runs Python only, for at most 30 seconds ([code execution](https://ai.google.dev/gemini-api/docs/code-execution)). | Syntax's own Java runner, which is better for this |
| Grounding with Search, URL context | Gemini's own, out of our hands | Facts the course states are checked by our code or a stated source |
| Context caching | No | Nothing. Short answers keep the 32k chat from filling up |
| Structured answers back to the model | No. "`structuredContent` is not yet supported", so the model reads text only | Every answer carries everything in its text |

### The other way: Syntax calls Gemini itself

If Syntax's server called the Gemini API to write the lessons, and the Gemini app only asked the person what they want, every feature would be in our hands:

```
Gemini app: asks the person ─▶ Syntax server ─▶ Gemini API, step by step:
  1 plan        gemini-4-argon, thinking high, a response schema for the blueprint
  2 draft page  3.8 Flash or Flash-Lite, a response schema per page kind,
                3 or 4 writing techniques in the system instruction
  3 check       Syntax's code: runs Java, checks sentence length, glossary,
                asked-before-taught, claimed outputs
  4 rewrite     only the flagged sentences, with the check's message
  5 polish      one strong-model pass over the whole lesson
  guidance placed first in every call, so Gemini's implicit cache reuses it
```

- **Thinking level:** high for planning and the polish pass, low for drafts ([thinking](https://ai.google.dev/gemini-api/docs/thinking)). Google: complex multi-step planning wants the maximum.
- **Response schema:** each page kind becomes a JSON schema with `enum`, `minItems` and `maxItems` (choose-many 3 to 6, put-in-order at most 6). Google guarantees valid JSON in that shape, but "does not guarantee the values are semantically correct", so our checks still run. `minLength`, `maxLength` and `pattern` aren't supported, so word limits stay in our code ([structured output](https://ai.google.dev/gemini-api/docs/structured-output)).
- **Implicit caching:** on by default from Gemini 2.5. Long shared guidance at the start of each call is cached once it passes 4,096 tokens on current models ([caching](https://ai.google.dev/gemini-api/docs/caching)).
- **Prompt chaining:** Google's own advice is "Instead of having many instructions in one prompt, create one prompt per instruction" and to "make each step a prompt and chain the prompts together".
- **Examples:** Google says to "always include few-shot examples", and warns that too many make the model "overfit the response to the examples". So each pass gets two short contrasting examples for its 3 or 4 techniques, from a different subject than the one being written.
- **Dates:** Google advises telling Gemini 3 and later the current year in the system instruction.

This costs Syntax money for every course, where today the person's Gemini plan pays. That choice is T'jae's, and nothing here assumes it.

## 8. Every part of a good course, taken one at a time

Each part below has the same four answers: what good looks like, the evidence, how Gemini gets it right, and how code checks it. **App** means what works in the Gemini app today. **API** means what Syntax calling Gemini itself would add.

**1. What the course is for.** A short list of things the learner will be able to do, chosen with them, not a list of topics. Evidence: backward design, Wiggins and McTighe. App: the blueprint tool asks for outcomes as required fields. API: planned at high thinking with a schema. Check: every outcome is covered by at least one lesson's Proof.

**2. Order: nothing asked before it is taught.** Evidence: cognitive load (Sweller); our rule 1 in `writing.md`. App: the brief lists "Taught so far". Check: `askedBeforeTaught`, already built.

**3. The climb.** Each lesson adds one thing and removes a little help. Evidence: worked-example fading (Renkl). App: the blueprint's `harder` field per lesson. Check: none by code. This is teaching judgement, so it goes to the strong-model polish pass.

**4. Each page has one job.** Evidence: Mayer's segmenting and coherence principles. App: the intent brief (Now, After, Proof, Need, Leave out). Check: the course check's page-kind and length limits.

**5. The sentences.** The eight techniques in section 2. App: 3 or 4 per tool answer, most important first. API: one technique group per rewrite pass. Check: sentence length, glossary words, course and app talk, show-before-ask.

**6. The examples.** Correct, short, and printing something you can see. Evidence: worked examples (Sweller and Cooper); Mayer's contiguity. App and API: the model writes them; Syntax runs them. Check: run every program and every "This prints" box. Today only workspaces run.

**7. The questions.** Each tests one idea just taught, and each wrong choice is a real mistake a learner makes. Evidence: retrieval practice (Roediger and Karpicke); distractors from misconceptions. App: the brief names the mistake each choice stands for. API: a separate pass that writes only distractors. Check: run code-like choices and confirm only one answer is right.

**8. The feedback on a wrong answer.** One sentence on why, naming the mistake. Evidence: elaborated feedback beats right/wrong alone (Shute 2008). Check: present on every choice, under the note limit.

**9. The exercises.** A clear task, starter code that runs, and a solution Syntax has proved. Check: `syntax-course work`, already built.

**10. Real terms, one name each.** Section 2, technique 3. App: the brief carries the course glossary so far. Check: the glossary check, not built yet.

**11. Accuracy of facts.** Science and maths claims are true. API: Grounding with Google Search for a stated source. Check: maths worked by code; Java run by Syntax; science facts listed for review.

**12. Voice.** Plain, present tense, "you", no talk about the course or the app. App: server instructions. Check: the app-talk check.

**13. A connected example world.** One running example across a chapter (our launch crew), only where it helps and never as a story wrapper. Evidence: concreteness fading; coherence. App: the blueprint names it once. Check: none; polish pass.

**14. Variety of page shapes.** Evidence: interleaving (Rohrer). App: the list of page kinds with what each is for. Check: the repeated-shape warning, already built.

**15. Length.** Each lesson short enough to finish in one sitting. Check: page and word limits, already built.

The pattern across all fifteen: **a part that code can check goes to code. A part that needs judgement gets its own short pass with a few rules and the reason for each. Nothing relies on one prompt remembering everything.**

## Sources

- W3Schools Java pages read sentence by sentence on 30 December 2026: [Output](https://www.w3schools.com/java/java_output.asp), [Variables](https://www.w3schools.com/java/java_variables.asp), [Strings](https://www.w3schools.com/java/java_strings.asp), [If...Else](https://www.w3schools.com/java/java_conditions.asp), [While Loop](https://www.w3schools.com/java/java_while_loop.asp)
- Gopen and Swan, *The Science of Scientific Writing* (American Scientist, 1990): https://www.win.tue.nl/~wstomv/quotes/science-of-scientific-writing.html
- Williams and Bizup, *Style: Lessons in Clarity and Grace*: https://www.clc.hcmus.edu.vn/wp-content/uploads/2015/11/Style_-_Joseph_M._Williams_Joseph_Bizup.pdf
- Clark and Haviland, *Comprehension and the Given-New Contract* (1977): https://web.stanford.edu/~clark/1970s/Clark,%20H.H.%20_%20Haviland,%20S.E.%20_Comprehension%20and%20the%20given-new%20contract_%201977.pdf
- Pinker on the curse of knowledge: https://news.harvard.edu/gazette/story/2012/11/exorcising-the-curse-of-knowledge
- Mayer, research-based principles for multimedia instruction: https://www.unh.edu/teaching-learning-resource-hub/sites/default/files/media/2023-06/itow-research-based-principles-for-designing-multimedia-instruction-mayer.pdf
- Google developer documentation style guide, clause order: https://developers.google.cn/style/clause-order
- Sentence length and comprehension (American Press Institute figures, as reported): https://wyliecomm.com/2022/07/how-long-should-a-sentence-be
- Jaroslawicz et al., IFScale: https://arxiv.org/html/2507.11538v1
- *When Instructions Multiply*: https://arxiv.org/html/2509.21051v1
- Huang et al.: https://arxiv.org/abs/2310.01798
- *Feedback Friction*: https://arxiv.org/html/2506.11930v1
- Sun et al., prompt chaining: https://arxiv.org/abs/2406.00507
- Gemini docs, read 30 December 2026: [thinking](https://ai.google.dev/gemini-api/docs/thinking), [structured output](https://ai.google.dev/gemini-api/docs/structured-output), [caching](https://ai.google.dev/gemini-api/docs/caching), [prompting strategies](https://ai.google.dev/gemini-api/docs/prompting-strategies), [function calling](https://ai.google.dev/gemini-api/docs/function-calling), [code execution](https://ai.google.dev/gemini-api/docs/code-execution), [models](https://ai.google.dev/gemini-api/docs/models), [Gemini 3 API updates](https://developers.googleblog.com/en/new-gemini-api-updates-for-gemini-3/), [Connected Apps MCP standards](https://developers.google.com/connected-apps/mcp/server-optimization)
- Gemini app models: [9to5Google, Auto for free users](https://9to5google.com/2026/10/09/gemini-auto-free-users/)
- Earlier sources (Min et al., TICK, Tam et al., Anthropic and Google prompting guides, Duolingo): `research/02-small-models.md` and `research/11-prompting-and-prose.md`
