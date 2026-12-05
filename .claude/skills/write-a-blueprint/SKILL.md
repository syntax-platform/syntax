---
name: write-a-blueprint
description: Write the blueprint for a part of Syntax before any code for it exists. Use before implementing a module, component, function family or file, or when asked to plan how code will be organised. Not for reviewing code that already exists.
---

# Write a blueprint

On this project every line is planned before it is written (`plan/PROCESS.md`, section 6). A blueprint is that plan for one small part. It is reviewed and merged before the code is started, and it stays beside the code afterwards as the reason the code is the way it is.

## Before writing

1. Read `plan/VISION.md` and the decisions in `plan/DECISIONS.md` that touch this part.
2. Read the layout and naming rules in `plan/design/`.
3. If the original app does the same job, read how it behaves there. That behaviour is the specification, and it may not get worse.
4. Look for a proven library that already does this well. Check its current version, licence and health today.

## What a blueprint contains

Write one Markdown file with these sections, in this order:

1. **Purpose.** One sentence on what the part is for. One sentence on what it is not for.
2. **Files.** Every file it adds, and why each one exists. If a file has no reason, it does not exist.
3. **Exports.** For each file: every exported name with its type or signature.
4. **Order.** The order of things inside each file.
5. **Key lines.** The logic in plain numbered steps. The shapes of the data. Every edge case and what happens in it, including what the person sees and what is logged.
6. **Dependencies.** What it imports, and what is allowed to import it.
7. **Tests.** How it is checked, with the cases listed.
8. **Alternatives.** At least two other ways it could have been written, and why this one is simpler or better. "Simpler" means fewer ideas to hold, not fewer characters.
9. **Carried forward.** What behaviour of the original this must match, and how that will be proved.

## Rules

- Small. If the blueprint is long, the part is too big. Split it.
- Concrete. Real names, real signatures, real cases. No "handles errors appropriately".
- Plain English, no em dashes.
- Do not write the code. A reviewer must be able to judge the plan without it.

## After writing

Open a pull request that contains only the blueprint. It needs review from at least five seats: simplicity, naming, the maintainer a year from now, a small AI that must use or change it, and correctness at the edges. Use the `council` skill for a part that others will build on. Revise until a round finds nothing serious.
