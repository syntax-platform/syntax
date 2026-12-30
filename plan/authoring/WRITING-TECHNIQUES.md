# The writing techniques behind a readable lesson, whether a small model can use them, and how to get Gemini there

T'jae asked for the fundamentals: the English writing techniques that make W3Schools read easily, each one taken apart, with an explanation of why teaching them as parts is different from handing a model example sentences, and an honest answer on whether weak models can write this way. This is that write-up. It comes before any more chapters.

W3Schools lines marked **Q** are quoted in `research/13-w3schools-java-full-pass.md`. Other W3Schools lines are close paraphrase, because www.w3schools.com can't be read word for word from the build machine. Lines from our benchmark course are exact.

## In short

```
A readable lesson is not a style. It is about 15 small, separate decisions,
each one with a measured reason and each one checkable on its own.

  sentence      ─ who the sentence is about, where the new part goes, one claim
  link          ─ each sentence starts from something the reader already has
  example       ─ say what to look at, show the code, show what it prints
  page          ─ one job per page, cut what doesn't serve it, defer the rest
```

A model given example sentences copies their surface (topic, rhythm, length) and misses the decisions. A model given the decisions as named parts, one pass at a time, with code checking whatever can be counted, can apply them to any subject. A small model can't hold all 15 at once. It can hold three or four per pass, and code can check most of the rest.

---

## 1. The techniques

### A. Inside one sentence

**1. Make the thing being taught the subject.**
Readers take the grammatical subject as "who this sentence is about" (Gopen and Swan's *topic position*; Williams: put the main *characters* in the subjects). In a programming lesson, the main character is the piece of code.

> W3 (Q): "main() is the starting point of every Java program."
> Ours: "`%` gives the **remainder**: what is left over when one whole number is divided by another."

Weak version: "The remainder of a division can be obtained by using the `%` operator." The subject is now "the remainder of a division", an abstraction, and the code only shows up at the end, in a passive verb.

*Check:* the first noun phrase of a definition sentence is the code element or the term.

**2. Put the subject and verb close together, near the start.**
Readers hold the subject in mind until the verb arrives. Anything long between them feels like a detour (Gopen and Swan: "Readers expect a grammatical subject to be followed immediately by the verb.").

> Ours: "`length()` counts the characters."
> Weak: "`length()`, which is one of the many methods that every String comes with, counts the characters."

**3. One claim per sentence.**
"Every unit of discourse ... should serve a single function or make a single point" (Gopen and Swan). The American Press Institute's newspaper study, as reported, found readers understood almost everything at 8 words or fewer, about 90% at 14, and under 10% at 43. Length isn't the cause. Long sentences usually carry several claims, and the reader has to keep them all in mind.

> W3 (Q): "Note that it will add a new line for each method:"
> Ours, after the first review (worse): "An instruction like this, ending in a semicolon, is called a **statement**. Each `println` statement prints its text and then moves to a new line, so two statements print two lines, in the order you wrote them:"

The second sentence makes three claims: prints, moves to a new line, and comes out in order.

*Check:* flag sentences over 20 words. The benchmark course now averages about 10 words a sentence, with 4% over 20, and the one over 25 is a task list. Measured with the script described in section 4.

**4. End on the new part.**
The end of a sentence carries the stress, so the new information goes last and the known part first (Gopen and Swan's *stress position*).

> W3 (paraphrase): "The println() method, short for **print line**, ..."
> Ours: "`println` is short for "print line"."
> Ours: "Joining text like this is called **concatenation**."

The new word lands at the end, where the reader's attention is, after a phrase they already understand.

**5. Use verbs for actions, not nouns.**
Williams's second principle: express actions as verbs. "Division is performed" hides who does what. "Java divides" doesn't. Pinker calls the noun forms "zombie nouns".

> Ours: "`/` divides. When both numbers are whole numbers, Java gives a whole-number answer and drops anything after the decimal point."
> Weak: "The division operation results in the truncation of the fractional part."

**6. Present tense, active, "you".**
Plain-language guidance asks for short sentences in the active voice. Mayer's *personalization* principle, conversational wording that speaks to the learner, has a median effect size of about 1.0 in his review. W3 is mostly impersonal present tense, with "you" in its lead-ins.

> Ours: "Put `(double)` in front of a value to use it as a `double`."

### B. Between sentences

**7. Start from what the reader already has (given before new).**
Clark and Haviland's *given-new contract*: each sentence should point back to something the listener can find in memory, then add one new thing to it. When readers have to build a bridge themselves, it costs them time. In their experiments, a sentence that needed a bridging inference took about 180 ms longer to understand (1016 ms against 835 ms).

> W3 (paraphrase): "You learned from the previous chapter that you can use the println() method to output values or print text."
> Ours: "You've written `fuel = fuel + 10;` to add to a variable. `+=` does the same in less space:"

The known thing comes first. The new operator gets attached to it.

**8. One name for one thing.**
When a writer uses a new word, readers assume it means a new thing. "brackets", then "parentheses", then "round brackets" read like three things. This is the vocabulary half of the given-new contract: the reader can only find the antecedent if the word matches.

> Before (our chapter 1): "between its brackets" in one place and "parentheses" in another.
> After: "parentheses" everywhere, defined once as "the round brackets `( )`".

*Check:* keep a course glossary. Flag a known synonym of a glossary term, such as *brackets* for *parentheses* or *small letter* for *lowercase*.

**9. Purpose or condition first, then the instruction.**
Google's developer style guide: state the circumstance before the instruction, because "Mentioning the circumstance first lets the reader skip the instruction if it doesn't apply."

> Ours: "To print another line, write another `println` statement under the first one, inside `main`:"
> Weak: "Write another `println` statement under the first one if you want to print another line."

### C. Around an example

**10. The lead-in names what to look at and ends with a colon.**
This is Mayer's *signaling*: cues that point at the key material (median d about 0.70). W3 does it on almost every page.

> W3 (Q): "It is where the program starts running:"
> Ours: "This statement has no semicolon:"

The colon is a promise that the next box shows exactly what the sentence just said.

**11. Show what the code prints, right under it.**
Mayer's *spatial contiguity* (median d about 0.82) says to put the explanation next to the thing it explains. W3's biggest gap is a bare `Math.max(5, 10);` that prints nothing, and a result that sits only in a comment. We always print the output under the code.

```
W3 Math page:  Math.max(5, 10);                 → nothing to see until Try it
ours:          System.out.println(Math.max(4, 9));
               This prints:  9
```

**12. Show it broken, then fixed.**
Contrast is how W3 teaches its clearest point ("If you forget the double quotes, an error occurs:"). The reader sees the exact difference between working and not working, with nothing else changed.

> Ours: `7 / 2` prints 3, then `7.0 / 2` prints 3.5. Only one character changed.

**13. Grow the example one move at a time.**
Mayer's *segmenting* (median d about 0.67): break the lesson into parts the learner can take one at a time. W3's Output page goes from one `println`, to two, to `print`. Each new example is the last one plus one change.

### D. The page

**14. Each section opens by defining its one thing.**
W3 puts the term in the first sentence of each section, using "X is ..." or "X is used to ...". Headings name a task or a question, not an API ("Finding a Character in a String").

> Ours: "## What Is Left Over / `%` gives the **remainder**: ..."

**15. Cut what is interesting but doesn't teach.**
Mayer's *coherence* principle has one of the largest effects in his review (median d about 0.86): learners do better when interesting but unnecessary material is removed. This is where our early drafts were weakest. "What You Will Do" talks about the course. "Here, the line turns yellow" talks about our app. The launch story wraps the content. W3 never talks about itself inside a lesson.

> Before (ours): "Each lesson shows a few lines of Java, what they do when they run, and why. Then you write and run the code yourself, with nothing to install."
> W3 instead goes straight to what Java is and what it is used for.

**16. Name what is for later, once, and move on.**
W3 (paraphrase): "Don't worry about the keywords before and after main. You will get to know them bit by bit." Half-explaining a thing costs more than deferring it. Pinker's *curse of knowledge* (writers forget what the reader doesn't know) pulls the other way, toward explaining everything, and that leads to long asides.

**17. Show it before you ask about it.** (Ours, not W3's.)
A question may only ask about a result a page has already shown. W3 has no questions on its teaching pages, so it never breaks this rule. Our first Plain voice broke it. It is now rule one in `writing.md`.

---

## 2. One section, taken apart

```
## What Is Left Over                           ← heading names the task (14)
`%` gives the **remainder**:                   ← code is the subject (1), term at the end (4)
what is left over when one whole number         ← definition in the first sentence (14)
is divided by another.
14 crew sit in rows of 4:                       ← lead-in, colon, says what to look at (10)
    System.out.println(14 / 4);                 ← the known operator (/) first (7)
    System.out.println(14 % 4);                 ← then the new one, one change (12, 13)
This prints:  3  2                              ← output under the code (11)
That is 3 full rows, with 2 people              ← the why, one claim per sentence (3)
left over.
```

Every line in that section is doing one of the jobs above. If you take a line out, a specific technique breaks. If you add a line that does none of them, technique 15 breaks.

---

## 3. Why teach the parts, not example sentences

```
example sentences ──► model copies the surface: topic, rhythm, length, opening words
                      (the "Tickets" lessons came back about tickets)

named techniques  ──► model applies a property to its own content
  + the reason        ("the code is the subject" works for SQL, maths, chemistry)

properties a      ──► code counts them and names the exact line to fix
  machine can check   (sentence length, one name per thing, output under code)
```

- **What a model learns from examples is mostly the form.** Min et al. (2022) found that replacing the labels in demonstrations with random ones "barely hurts performance". What carries over is the format and the distribution of the text. A sample lesson teaches its surface, not the decisions behind it. That is the copying T'jae saw.
- **A technique can be named and checked; a whole example sentence can't.** "Make the code the subject" is one property. An example sentence bundles ten properties with a topic, and nothing tells the model which ones matter.
- **The reason makes it generalize.** Anthropic's prompting guidance says that explaining why behind a rule lets the model "generalize from the explanation". Each technique above has its reason next to it for that purpose.
- **Each part can be checked separately.** A whole page judged as "good or bad" gives a model nothing to fix. "Sentence 3 makes three claims" does.

## 4. Can a weak model write to this standard?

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
one prompt, 17 techniques, small model      → drops most of them, mostly the later ones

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
- **Give each model pass three or four techniques**, the most important first, not seventeen.
- **Use a fixed shape per page kind** (heading, definition, lead-in, code, output, why) so the model fills in blanks rather than inventing structure. Duolingo uses fixed exercise templates the same way.
- **The realistic ceiling:** a small model with this pipeline can get to correct, consistent and plain: right answers, short sentences, one name per thing, nothing asked before it is shown. Getting the last part, W3's smoothness across a whole course, is still a job for a strong model's final pass or a person. I couldn't test a small model from the build machine, so that ceiling is an estimate from the research above, not our own measurement. Our own evidence is limited to strong models: the intent-first guidance beat the old guidance in blind review (Java 9 against 4, maths 10 against 6; see `trial-intent/`).

## 5. What this asks of Syntax (not built yet)

1. A checker for sentence economy: sentences over 20 words, more than one claim (two "and"/"so" clauses), app or course talk.
2. A course glossary: one name per thing, with a synonym list that flags drift.
3. Run every claimed output, not only workspace solutions: the code in a question's `before`, code-like choices, and every "This prints" box (finding 8 in `benchmark/COMPARISON.md`).
4. Rewrite `writing.md` around these techniques: each one named, with its reason and a check, so the AI applies them in short passes.

## 6. Gemini only: what Syntax can control today, and what it could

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

## 7. Every part of a good course, taken one at a time

Each part below has the same four answers: what good looks like, the evidence, how Gemini gets it right, and how code checks it. **App** means what works in the Gemini app today. **API** means what Syntax calling Gemini itself would add.

**1. What the course is for.** A short list of things the learner will be able to do, chosen with them, not a list of topics. Evidence: backward design, Wiggins and McTighe. App: the blueprint tool asks for outcomes as required fields. API: planned at high thinking with a schema. Check: every outcome is covered by at least one lesson's Proof.

**2. Order: nothing asked before it is taught.** Evidence: cognitive load (Sweller); our rule 1 in `writing.md`. App: the brief lists "Taught so far". Check: `askedBeforeTaught`, already built.

**3. The climb.** Each lesson adds one thing and removes a little help. Evidence: worked-example fading (Renkl). App: the blueprint's `harder` field per lesson. Check: none by code. This is teaching judgement, so it goes to the strong-model polish pass.

**4. Each page has one job.** Evidence: Mayer's segmenting and coherence principles. App: the intent brief (Now, After, Proof, Need, Leave out). Check: the course check's page-kind and length limits.

**5. The sentences.** The 17 techniques in section 1. App: 3 or 4 per tool answer, most important first. API: one technique group per rewrite pass. Check: sentence length, glossary words, course and app talk, show-before-ask.

**6. The examples.** Correct, short, and printing something you can see. Evidence: worked examples (Sweller and Cooper); Mayer's contiguity. App and API: the model writes them; Syntax runs them. Check: run every program and every "This prints" box. Today only workspaces run.

**7. The questions.** Each tests one idea just taught, and each wrong choice is a real mistake a learner makes. Evidence: retrieval practice (Roediger and Karpicke); distractors from misconceptions. App: the brief names the mistake each choice stands for. API: a separate pass that writes only distractors. Check: run code-like choices and confirm only one answer is right.

**8. The feedback on a wrong answer.** One sentence on why, naming the mistake. Evidence: elaborated feedback beats right/wrong alone (Shute 2008). Check: present on every choice, under the note limit.

**9. The exercises.** A clear task, starter code that runs, and a solution Syntax has proved. Check: `syntax-course work`, already built.

**10. One name for each thing.** Section 1, technique 8. App: the brief carries the course glossary so far. Check: the glossary check, not built yet.

**11. Accuracy of facts.** Science and maths claims are true. API: Grounding with Google Search for a stated source. Check: maths worked by code; Java run by Syntax; science facts listed for review.

**12. Voice.** Plain, present tense, "you", no talk about the course or the app. App: server instructions. Check: the app-talk check.

**13. A connected example world.** One running example across a chapter (our launch crew), only where it helps and never as a story wrapper. Evidence: concreteness fading; coherence. App: the blueprint names it once. Check: none; polish pass.

**14. Variety of page shapes.** Evidence: interleaving (Rohrer). App: the list of page kinds with what each is for. Check: the repeated-shape warning, already built.

**15. Length.** Each lesson short enough to finish in one sitting. Check: page and word limits, already built.

The pattern across all fifteen: **a part that code can check goes to code. A part that needs judgement gets its own short pass with a few rules and the reason for each. Nothing relies on one prompt remembering everything.**

## Sources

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
