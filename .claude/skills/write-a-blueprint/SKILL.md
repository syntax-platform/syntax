---
name: write-a-blueprint
description: Write the blueprint for a part of Syntax before any code for it exists. Use before implementing a module, component, function family, script or service, or when asked to plan how code will be organised. Not for reviewing code that already exists.
---

# Write a blueprint

On this project every line is planned before it is written. A blueprint is that plan for one small part. It is reviewed and merged before the code is started, and it stays in the repository afterwards as the reason the code is the way it is.

What a blueprint must state, who reviews it, and what happens after are in `plan/PROCESS.md`, section 6. Read it there. It is kept in one place so it cannot drift.

## Where it goes

One Markdown file at `plan/blueprints/<part>.md`, where `<part>` is the part's own name in lower case with hyphens, for example `plan/blueprints/review-service.md`.

## Before writing

1. Read `plan/VISION.md` and the decisions in `plan/DECISIONS.md` that touch this part.
2. Read the layout and naming rules in `plan/design/` if that folder exists yet. Until it does, a blueprint may only cover tooling, and it says so in its first line.
3. If the original app does the same job, read how it behaves there. That behaviour is the specification, and it may not get worse.
4. Look for a proven library that already does this well. Check its current version, licence and health today.

## Rules

- Small. If the blueprint is long, the part is too big. Split it.
- Concrete. Real names, real signatures, real cases. Not "handles errors appropriately".
- Plain English, no em dashes.
- Do not write the code. A reviewer must be able to judge the plan without it.

## After writing

Open a pull request that contains only the blueprint. Use the `council` skill for a part that others will build on.
