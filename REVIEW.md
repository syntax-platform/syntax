# Review instructions

This branch is a rebuild done to an unusually high bar. Read `AGENTS.md` and `plan/PROCESS.md` section 6 as they are on `next`. If the pull request changes either, review that change first. The owner's rule: every line is planned, reviewed and shown to be the simplest and best way to write it.

## What Important means here

Mark a finding Important when any of these is true:

- The change is wrong: a bug, a broken edge case, lost learner progress, or a way for an extension to break core Syntax.
- Code was added without a merged blueprint in `plan/blueprints/`, or it departs from its blueprint without the blueprint being changed first. This covers all code, tooling included.
- A simpler way to write the same thing exists. Say what it is.
- A line, file, option or abstraction has no stated reason to exist.
- Something the owner tuned in the original would look or behave worse.
- Material from another product, or of unknown origin, is added: fonts, images, sounds, text, styles or code.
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
- Do not cap the number of findings. On this project a long, careful review is wanted.
- If you find nothing, say what you checked.
- Do not soften, and do not pad.

## Do not report

- Anything about the original app's own code quality. It is the example, not the product.
- Formatting that a formatter would fix.
