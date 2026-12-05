---
name: review-a-change
description: Review a pull request, diff or piece of code in Syntax line by line against its blueprint. Use when asked to review, check or audit a change on the next branch, or before merging anything.
---

# Review a change

Nothing here is merged because it works. It is merged when it has been shown to be the most organised, simplest and best way to write it.

## Steps

1. Read `REVIEW.md` at the repository root. It defines what counts as important.
2. Find the blueprint this change implements. If there is none, that is the first finding, and it is important.
3. Read every file the change touches in full, not only the changed lines.
4. Go through the change line by line. For each line ask four things:
   - Is it needed? What breaks if it is deleted?
   - Is it in the right place?
   - Is it named well?
   - Is there a simpler way to say it?
5. Compare with the blueprint: files, exports, order, edge cases. Anything different is a finding unless the blueprint was changed first.
6. For anything a person sees, look at it: light and dark, a desktop and a phone-sized screen. Compare with the original where the original does the same job.
7. Run what can be run and show the output.

## Reporting

- One finding per problem, with the file and line and the evidence.
- When something could be simpler, write the simpler version.
- Say what you checked and what you could not check.
- Do not soften. Do not pad. A review that finds nothing says exactly what was examined.
