# Review instructions

This branch is a rebuild done to an unusually high bar. Read `AGENTS.md` and `plan/PROCESS.md` section 6 as they are on `next`. If the pull request changes either, review that change first. The review service gives the reviewer three files as they are on `next`: this one, `AGENTS.md` and `plan/PROCESS.md`. That is the list `RULE_FILES` in `.review-service/review.mjs`, and a rule file added later must be added to it. The owner's rule: every line is planned, reviewed and shown to be the simplest and best way to write it.

## What Important means here

Mark a finding Important when any of these is true:

- The change is wrong: a bug, a broken edge case, lost learner progress, or a way for an extension to break core Syntax.
- Code was added without a blueprint in `plan/blueprints/`. For a part that others build on, the blueprint is merged before the code. For a leaf part, it is in the same pull request. This covers all code, tooling included. Trial code never enters `next`, so it is no exception.
- Code departs from its blueprint, and the blueprint was not corrected in the same pull request with the change named in the description.
- A simpler way to write the same thing exists. Say what it is.
- A line, file, option or abstraction has no stated reason to exist.
- Something the owner tuned in the original would look or behave worse.
- Someone else's material, or material of unknown origin, is added: code or stylesheets in any form (as shipped, reformatted, renamed or translated, or reproduced rule for rule or field for field), another product's names for messages, fields, classes or tokens, text (lesson text and interface wording), images, sounds, fonts, name or branding. Openly licensed work that `plan/DECISIONS.md` N10 allows is the exception.
- A blueprint takes code from the private product study and does not give the study's commit, the path of the piece's entry in the study's code origin list, and the thread of the agent that checked it. Or a blueprint cites the study, and the pull request does not say which study agent compared its names and wording with the product's (`plan/DECISIONS.md` N32). You cannot open the study, so check that these are present and say that is all you checked.
- A decision in `plan/DECISIONS.md` is contradicted without a new decision recording why.
- A file listed under "Editing the original" in `AGENTS.md` is edited. It is the reference and must not change.
- An unusual situation is handled silently: no message for the person, no next step, or no log entry.

## Always check

- Names: is each one clear, short and hard to confuse with another?
- Is everything in the right place? Once `plan/design/` exists, check against the layout recorded there.
- Could anything be deleted with no loss?
- Is the writing plain English, with no em dashes, in comments, messages and documents?
- For changes under `plan/`: is it consistent with `plan/VISION.md`, and does `plan/STATE.md` still describe reality?
- Does the pull request say what was checked and what was not?

## How to report

- Give evidence for every finding: the file and line, and for a claim about behaviour, the reason it follows from the code, not from a name.
- When you say something could be simpler, show the simpler version.
- When you say something could fail, give the failing case: the steps, and what goes wrong.
- When you say a name is unclear, give the clearer name.
- A finding that says "simpler", "could fail" or "unclear name" without showing its case is listed last, under "Not shown", and is not acted on.
- Report every finding that has evidence. There is no limit on how many.
- If you find nothing, say what you checked.
- Do not soften, and do not pad.

## Do not report

- Anything about the original app's own code quality. It is the example, not the product.
- Formatting that a formatter would fix.
