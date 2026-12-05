---
name: write-a-blueprint
description: Write the blueprint for a part of Syntax before any code for it exists. Use before implementing any part, or when asked to plan how code will be organised. Not for reviewing code that already exists.
---

# Write a blueprint

On this project every line is planned before it is written. A blueprint is that plan for one small part. It is reviewed before the code is kept, and it stays in the repository afterwards as the reason the code is the way it is.

What a blueprint must state, where the file goes, who reviews it, and what happens after are in `plan/PROCESS.md`, section 6. Read it there. It is kept in one place so it cannot drift.

## Before writing

You may write a throwaway trial of the part first, a few hours at most, and delete it. A blueprint that has met real code is a better plan.

1. Read `plan/VISION.md` and the decisions in `plan/DECISIONS.md` that touch this part.
2. Read the layout and naming rules in `plan/design/`, once that folder exists.
3. If the original app does the same job, read how it behaves there. That behaviour is the specification, and it may not get worse.
4. Look for a proven library that already does this well. Check its current version, licence and health today.

## After writing

For a part that others will build on, open a pull request that contains only the blueprint, and use the `council` skill. For a leaf part, the blueprint is the first commit of the pull request that adds the code.
