# Intent-first lesson writing: evidence

Scope: why an AI that writes lessons should first decide its teaching intent (learner's state, the one new idea, the proof question, why each page now, what to leave out), and why its examples should show decisions, not finished pages.

Reading note: quotes were pulled through a page-fetch tool and are short. "Read" means the page itself was fetched. "Abstract only" means only the abstract was read. "Not read" means the claim comes from a secondary source.

---

## 1. Backward design (Wiggins & McTighe, *Understanding by Design*)

- The three stages, in this order: "Stage 1: Identify desired results", "Stage 2: Determine acceptable evidence", "Stage 3: Plan learning experiences and instruction". Stage 2 asks: "How will we know if students have achieved the desired results?" and "What will we accept as evidence of student understanding and proficiency?" Planners should "think like an assessor" before they design units and lessons. Read: https://www.liberty.edu/lucom/wp-content/uploads/sites/82/2019/08/Understanding_by_Design.pdf
- The "twin sins" of design that skips intent: activity-oriented design, which is "hands-on without being minds-on", and "coverage", where students march through a textbook page by page. Same URL.
- "Assessment is designed before lesson planning, so that instruction drives students toward exactly what they need to know." (Wikipedia, citing Buehl 2000.) Read: https://en.wikipedia.org/wiki/Backward_design

**For us:** the "proof question" is UbD Stage 2. Write it before any page. A lesson that copies a template's headings is the "coverage" sin in another form: it fills the structure instead of serving the goal.

## 2. Illustrative Mathematics (IM): how a lesson's intent is written down

- Teacher-facing goals "describe, for a teacher audience, the mathematical and pedagogical goals of the lesson." Student-facing goals "start with the word 'Let's'" and "are intended to invite students into the work of that day." Read: https://im.kendallhunt.com/k5/teachers/teacher-guide/learning-goals.html
- A real lesson (Grade 2, Unit 1, Lesson 8) shows every layer in its own words:
  - Learning goal: "Solve compare problems with difference unknown using data presented in a bar graph."
  - Lesson Purpose: "The mathematical purpose of this lesson is for students to use the structure of a bar graph to solve compare problems."
  - Narrative (why this tool): "The bar graph allows them to see the difference between the two quantities"
  - Student goal: "Let's solve compare problems about data."
  - Each activity has its own purpose: "The purpose of this activity is to highlight the counting up and counting back strategies..."
  - Lesson Synthesis (the one line the learner should leave with): "We learned that we can add or subtract to compare two categories represented by two different bars."
  - Read: https://illustrativemathematics.org/wp-content/uploads/2020/10/IM-K%E2%80%935-Math-Beta-Lesson-Plan-Grade-2-and-Grade-3.pdf
- Activity narratives explain "the mathematical purpose of the activity and its place in the learning sequence". The synthesis surfaces "the mathematical punch line of the activity." Read: https://im.kendallhunt.com/MS/teachers/how_to.html
- Every lesson follows the same order: warm-up, activities, synthesis, then a cool-down "given to students at the end of the lesson" and done alone. The cool-down is the lesson's proof question. Read: https://im.kendallhunt.com/MS/teachers/typical_lesson.html

**For us:** IM is the best published model of an intent record. Purpose, why-this-activity-now, a one-line punch line and an exit check are each written separately, and in plain words, before the student-facing text. Our intent schema can mirror these fields: `purpose`, `per_page_purpose` ("the purpose of this page is to..."), `synthesis_line`, `cool_down`.

## 3. Cognitive apprenticeship, and what expert teachers decide first

- "In schooling, the processes of thinking are often invisible to both the students and the teacher." "Cognitive apprenticeship is a model of instruction that works to make thinking visible." On sequencing, teachers should vary "the diversity of situations and articulate the common aspects so that students can transfer what they learn." Read (fetch summary): Collins, Brown & Holum 1991, American Educator, https://www.aft.org/node/18441
- Expert teachers: Berliner's account of Leinhardt & Greeno (1986). An expert works from a mental agenda: "I don't have this written down anywhere, but in my mind, I have it." Asked to plan the first lessons, "Most of the experts saw the problem as consisting of two integral parts: finding out what students already knew and starting the classroom over from scratch." Novices were "not as clear about their goals". Postulants (career-changers) "seemed to want to know where the class was, and not what the students knew." Read: https://core.ac.uk/download/192921586.pdf (Berliner 1986)
- Borko & Livingston (1989), via Fletcher-Wood: experts "drew on their existing knowledge of powerful explanations and examples", and their plans "were not too detailed or too tightly timed". Novices "planned in time-consuming, inefficient ways, as they slowly made sense of what they were trying to teach." Secondary: https://schoolsweek.co.uk/how-to-improve-your-lesson-planning/ (the primary AERJ paper was not read).

**For us:** experts decide first what the learner already knows. Where the class is in the syllabus comes second. The "learner's current state" field should therefore be the first thing the model writes. The postulant mistake, "where the class was, and not what the students knew", is exactly what a model does when it copies the previous lesson's structure. Examples should model the expert's hidden reasoning (cognitive apprenticeship) and leave out their finished product.

## 4. Variation theory and comparing examples

- "Variation theory sees learning as the ability to discern different features or aspects of what is being learned." "Variation, therefore, is a primary factor in encouraging student learning." The four patterns are "contrast, generalization, separation and fusion". Generalisation works "When the same invariant pattern appears in different situations". Read: https://kb.edu.hku.hk/approaches_variation_theory/ (summarising Marton & Booth; the primary text was not read)
- Gick & Holyoak (1983): with two analogs, "subjects often derived a problem schema as an incidental product of describing the similarities of the analogs." "The quality of the induced schema was highly predictive of subsequent transfer performance." Aids that "had failed to facilitate transfer from one analog ... proved highly beneficial when paired with two." Abstract only: https://deepblue.lib.umich.edu/items/196ea13e-fb69-4a74-a6f9-864c81aed465
- Subgoal labelling (Catrambone): "Understanding the structure of worked example can help students identify the similarities between different problems." Secondary: https://en.wikipedia.org/wiki/Subgoal_labeling (Catrambone 1995 and 1998 not read)

**For us:** a single finished example invites surface copying, for people and for models alike. Two or three examples that differ on the surface (topic, format, length) but share the same reasoning let the invariant part, the decisions, stand out. Where possible, label each example's decisions as subgoals ("chose this proof question because...").

## 5. Misconception-first questions (Craig Barton, Diagnostic Questions / Eedi)

- "You should learn something from each incorrect response without the student needing to explain." Distractors are "chosen very, very carefully in order to reveal specific misconceptions." Also: "we should be able to accurately infer a student's understanding from their answer alone." A good question shouldn't let a student answer correctly while still holding the misconception. Read: https://medium.com/eedi/what-makes-a-good-diagnostic-question-b760a65e0320
- On why students pick a wrong answer: students "gravitate towards something that looks a bit like what they need". The fix: "I need to ensure I present students with a full range of examples when presenting concepts." Read: https://www.cambridge.org/insight/blog/guess-the-misconception

**For us:** the proof question should name the misconception it is built to catch, and each wrong option should map to one named error. That makes "the one new idea" testable and keeps the page from turning into generic practice.

## 6. LLM research: plan first, and what demonstrations actually transfer

- **Plan-and-Write** (Yao et al., AAAI 2019): "with explicit storyline planning, the generated stories are more diverse, coherent, and on topic ... than those generated without creating a full plan." Abstract only: https://arxiv.org/abs/1811.05701v3
- **Re3** (Yang et al., EMNLP 2022) prompts a model "to construct a structured overarching plan", then drafts, reranks and edits. Its stories were more often judged coherent (+14% absolute) and premise-relevant (+20%). Abstract only: https://arxiv.org/abs/2210.06774v2
- **DOC** (Yang et al. 2023): a "detailed, hierarchically structured outline", plus a controller that "ensures the more detailed outline is still respected during generation". Gains over Re3: plot coherence +22.5%, outline relevance +28.2%, interestingness +20.7%. Abstract only: https://ar5iv.labs.arxiv.org/html/2212.10077
- **Self-Refine** (Madaan et al. 2023): one model acts as "generator, refiner, and feedback provider", "improving by ~20% absolute on average in task performance." Abstract only: https://arxiv.org/abs/2303.17651v2 (persona-based critique was not looked into.)
- **What demonstrations transfer** (Min et al. 2022): "randomly replacing labels in the demonstrations barely hurts performance". What demonstrations supply is "(1) the label space", "(2) the distribution of the input text" and "(3) the overall format of the sequence." Abstract only: https://arxiv.org/abs/2202.12837 **This is the key result for our copying problem.** Finished examples teach format and surface distribution more than they teach correctness or intent.
- **The copying mechanism** (Olsson et al. 2022): induction heads "complete token sequences like [A][B] ... [A] -> [B]". That is a built-in tendency to continue patterns seen earlier in the context. Abstract only: https://arxiv.org/abs/2209.11895
- **Few-shot generation repeats itself** (SynthesizRR, Divekar & Durrett 2024): sampling many outputs from fixed few-shot prompts "leads to issues of repetition, bias towards popular entities, and stylistic differences from human text." Varying the seed content fixes it: "as retrieved passages vary, the LLM is 'seeded' with different content." Read (partially): https://arxiv.org/html/2405.10040v3
- **Reasoning traces as demonstrations:** in chain-of-thought prompting, "a few chain of thought demonstrations are provided as exemplars". Eight such exemplars greatly improved reasoning, so demonstrations of reasoning transfer the reasoning. Abstract only: https://arxiv.org/abs/2201.11903v5. Distilling step-by-step "extracts LLM rationales as additional supervision", and a "770M T5 model outperforms the few-shot prompted 540B PaLM". Rationales carry more of the task than answers alone. Abstract only: https://arxiv.org/abs/2305.02301
- **Gap:** I found no paper that directly tests "write a rationale first, then output" as a way to reduce verbatim copying of off-topic few-shot examples. The case rests on Min et al. (examples transfer format), on induction heads (the copying mechanism), on SynthesizRR (fixed examples cause repetition) and on CoT/distillation (reasoning examples transfer reasoning). This is an inference to test in our own evals.

**For us:** (a) Make the model write the intent record before the page, as in Plan-and-Write, Re3 and DOC, and check the page against it the way DOC's controller does. (b) Make examples show decisions (intent records plus a short "why"), not finished pages, because finished pages mostly transfer format. (c) If finished pages must appear, use several of them on different topics with different surfaces, so that no single surface becomes the pattern to complete. (d) Add a critique pass (Self-Refine) that asks: does every page serve the stated purpose, and does the page echo an example's phrasing?

## 7. Writing craft: every sentence has a job

- "Focus each sentence on a single idea, thought, or concept." "Just as statements in a program execute a single task, sentences should execute a single idea." Filler is "textual junk food that consumes space without nourishing the reader." Read: https://developers.google.com/tech-writing/one/short-sentences.md
- Diátaxis on tutorials: "Your job as teacher is to close the loops of learning by pointing things out, in passing, as the lesson moves along." "A tutorial is not the place for explanation." "Every step the learner follows should produce a comprehensible result, however small." "It's important to allow the learner to form an idea of what they will achieve right from the start." "Explanation is only pertinent at the moment the user wants it." Read: https://diataxis.fr/tutorials/

**For us:** the "what to leave out" field is backed by Diátaxis ("not the place for explanation"). An example: "Every Java program needs the lines around it. What they mean comes later." That line does its job by telling the learner what to ignore for now. A per-sentence check (what job does this sentence do for the one new idea?) can go in the critique pass.

---

## Summary of design implications

1. Write the intent first, in order: learner state, the one new idea, the proof question with its target misconception, the purpose of each page, what to leave out. (Sources: UbD, Berliner/Leinhardt, IM, Barton.)
2. Write intent fields in IM's plain register: "The purpose of this page is for the learner to..." and a one-line synthesis.
3. Examples should show decisions plus rationale, with two or more examples that vary on the surface and share the same reasoning. (Sources: Gick & Holyoak, variation theory, CoT, distillation.) Finished pages mostly transfer format. (Sources: Min et al., induction heads, SynthesizRR.)
4. Generate against the plan and check adherence to it, then critique. (Sources: Plan-and-Write, Re3, DOC, Self-Refine.)
5. Each sentence gets one job. Point out what to notice, and defer explanation. (Sources: Google, Diátaxis.)
