**Syntax is struggling because we've built a system that knows how to create pages, but doesn't understand how those pages should teach someone.**

There are four fundamental problems.

### 1. The lesson types

We've been treating interactivity as the measure of a good lesson. That has led to too many gimmicky activities and too few ways to develop actual proficiency.

There should be a progression.

| Stage | What the learner does |
|---|---|
| Understand | Read a clear explanation alongside a worked example. |
| Explore | Experiment with the concept and observe the consequences. |
| Practise | Complete part of a real problem with guidance. |
| Apply | Solve an entire problem independently. |
| Master | Encounter an unfamiliar problem and decide how to solve it. |

Brilliant is a useful reference for exploration. W3Schools is useful for introducing concepts incrementally. A proper programming environment is useful for independent practice.

Syntax needs to support all three experiences, with the right one appearing at the right time.

### 2. The teaching skills

The previous approach accumulated dozens of overlapping instructions, prescribed examples and arbitrary rules.

For instance, Syntax actually required half of a maths course's lessons to involve moving something. That's completely inappropriate for learning algebraic elimination.

A good teaching skill should explain **how to make teaching decisions**, including:

- When to explain something before asking a question.
- How to introduce unfamiliar terminology naturally.
- How to identify what makes a concept difficult.
- How to gradually remove assistance.
- How to write explanations that are precise, natural and enjoyable to read.

Examples should demonstrate those principles and explain why they work. The model should retain creative freedom.

### 3. The browser MCP

I think we've approached this too much like a conventional developer tool.

Someone using ChatGPT in their browser should have an AI that understands the course, remembers its progression and knows exactly what to write next.

The current architecture relies too heavily on the conversation remembering everything. It also sends enormous amounts of irrelevant guidance.

**Syntax itself should own the curriculum and its progress.** The AI should concentrate on teaching the current concept. MCP should connect those two responsibilities. The CLI can remain a separate, secondary interface.

### 4. The courses themselves

A comprehensive course should have units, prerequisites, cumulative practice and independent projects.

Currently, the browser instructions were encouraging five lessons, the planner accepted eight at a time, and the system could announce completion with essential topics still outstanding.

That's one concrete reason your courses have felt shallow and unfinished.

---

**My recommendation is to rebuild from the learning experience outward.**

Start with your Grade 10 maths, science and programming curricula. Establish what an exceptional course would actually teach. Determine which lesson types it needs. Perfect those types. Then design the authoring tools and teaching guidance around them.

I've begun changing those foundations locally. The broader rewrite is unfinished, and nothing has been deployed.

You shouldn't have to keep explaining the vision. The responsibility for turning it into a coherent system is mine.