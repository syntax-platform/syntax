---
name: write-a-blueprint
description: Write the blueprint for a part of Syntax, the reviewed plan its kept code must follow. Use before implementing any part, or when asked to plan how code will be organised. Not for reviewing code that already exists.
---

# Write a blueprint

On this project every line is planned, reviewed and proved before it is kept. A blueprint is that plan for one small part. It stays in the repository afterwards as the reason the code is the way it is.

What a blueprint must state, where the file goes, who reviews it, and what happens after are in `plan/PROCESS.md`, section 6. Read it there. It is kept in one place so it cannot drift.

## Before writing

1. Read `plan/VISION.md` and the decisions in `plan/DECISIONS.md` that touch this part.
2. Read the layout and naming rules in `plan/design/`, once they are written there (milestone 4 of `plan/ROADMAP.md`).
3. If the original app does the same job, read how it behaves there. That behaviour is the specification, and it may not get worse. The lesson page is the exception, apart from its graph: it is rebuilt to a higher bar (`plan/DECISIONS.md` N36, item 5).
4. Look for a proven library that already does this well. Check its current version, licence and health today.
5. If the part saves anything, read "Where data lives" in `AGENTS.md`: a browser key goes in `src/site/core/storage/saved.ts`, and a request to the course server is an action in `packages/course/src/actions.ts`.
