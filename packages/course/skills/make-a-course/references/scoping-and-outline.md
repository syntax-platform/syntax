# Scoping and outlining for small sessions

Step 1 of `make-a-course` sets the course boundary before writing any JSON. Long single-shot courses hit chat output limits, get cut off mid-session, and degrade into repetitive multiple-choice quizzes. Starting with a compact, complete 3-lesson arc prevents truncation and gives the user a playable course right away.

## The small-session rule

Every new course starts as **Batch 1**:

- **Lessons:** 3 lessons (use 2 only for a tiny micro-topic, or 4 only when the user explicitly lists 4 short lessons).
- **Pages per lesson:** 5 to 7 pages (15 to 21 pages total for Batch 1).
- **One idea per lesson:** each lesson teaches one concrete skill the learner can demonstrate by page 6.
- **Growth plan:** keep lessons 4 to 6 (and beyond) in mind as a named next batch offered in the closing menu, added later with `edit_course` (`lesson.add`).

## Write the learner outcome first

State in one plain sentence what the learner can do after Batch 1 that they could not do before:

- Weak: "Understand Java fundamentals."
- Strong: "Declare and update Java variables, trace `if`/`else` branches, and count how many times a `for` loop runs."

Every lesson in Batch 1 must build directly toward that sentence. Cut any sub-topic that does not serve it; save it for Batch 2.

## When to ask vs. when to build right away

Ask only what the prompt leaves genuinely open:

- **Build right away (no scoping round)** when the user named a clear topic and scope ("Make a 3-lesson course on Python lists", "Turn these 2 pages of notes into a short course on supply and demand", "Make a beginner course on Java variables, conditions, and loops").
- **Ask one short scoping check** (or propose a 3-lesson outline and wait for "go") when:
  - the topic is huge ("Teach me Java", "Make a course on physics") and `start-here`'s Too broad reply did not already narrow it;
  - the learner's starting level would completely change the lessons (e.g., "linear algebra" for a high-schooler vs. a grad student).
- **Default level when the user does not say:** curious beginner with no jargon assumed (roughly 10th-grade / introductory level), matching ChatGPT Study Mode's fallback.

If you propose an outline without a question tool, keep it compact:

```
**Proposed first course (3 lessons, ~18 pages)**
Goal: {one-sentence learner outcome}.

1. **{Lesson 1 name}.** {What the learner does in one clause.}
2. **{Lesson 2 name}.** {What the learner does in one clause.}
3. **{Lesson 3 name}.** {What the learner does in one clause.}

Say go to build these 3 lessons, or tell me what to swap.
```

## Working from notes, assignments, or external sources

When the user supplies notes, a syllabus, an assignment, or names a website/book:

1. **Extract only the concepts, facts, and target skills**, never the wording.
2. **Invent fresh examples, numbers, names, code snippets, and scenarios.** Even if the user says "port this page", never reuse sentences, paragraphs, or exact problem stems from the source.
3. **Scope Batch 1 to the first 3 core skills** from the material (or the 3 skills the assignment tests most heavily). Mention the remaining units in the closing menu as Batch 2.

## Outline check before step 2

Confirm these four points in your notes before designing pages:

1. Can a learner finish all 3 lessons in ~10 to 15 minutes total?
2. Does Lesson 2 use Lesson 1, and does Lesson 3 combine Lesson 1 and Lesson 2?
3. Does every lesson have a concrete action verb ("trace", "calculate", "order", "match", "adjust", "spot")?
4. Will the whole Batch 1 JSON fit comfortably in one tool call (~15 to 21 pages)?
