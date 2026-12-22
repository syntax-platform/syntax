---
name: review-a-change
description: Review a pull request, diff or piece of code in Syntax line by line against its blueprint. Use when asked to review, check or audit a change, or before merging anything into main.
---

# Review a change

## Steps

1. Read `REVIEW.md` as it is on `main`, not the pull request's own copy. It defines what counts as important.
2. If the change adds code, find the blueprint it implements. If there is none, that is the first finding, and it is important. Documents, instruction files and skills need no blueprint.
3. Read every file the change touches in full, not only the changed lines.
4. Go through the change line by line, asking the four questions in `plan/archive/PROCESS.md` section 6, under "Line review".
5. For code, compare with the blueprint: files, exports, order, edge cases. Anything different is a finding unless it was handled as `plan/archive/PROCESS.md` section 6 says under "Writing".
6. For anything a person sees, look at it: light and dark, a desktop and a phone-sized screen. Compare with the reference build, side by side, where the original does the same job. A look counts only if it could see (`plan/archive/PROCESS.md` section 7, "A look must be able to see").
7. Run what can be run and show the output.

## Reporting

Report as `REVIEW.md` says, under "How to report".
