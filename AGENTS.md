# Syntax

Syntax is an open learning platform. A lesson is something you do, not something you read: you see an idea, touch it, get it wrong, and the lesson tells you exactly why. Courses are made from excellent ready-made pieces, so a teacher, a student or a small AI can make one that looks and works like the best.

This branch, `next`, is a rebuild from scratch. The original app, the example of what the owner wants, is kept at the tag `baseline-original` and on `main` (DECISIONS N39).

Read these in this order before you do anything else: [plan/VISION.md](plan/VISION.md) for what we are building, [plan/STATE.md](plan/STATE.md) for what is happening now, and [plan/PROCESS.md](plan/PROCESS.md) for how work is done.

## What we never compromise on

### 1. The lesson is the product

Everything else exists to get a learner into a great lesson, and an author to a great lesson faster. The lesson is held to the standard of the best learning product in the world, and the website's own screens to a second bar the owner named (`plan/DECISIONS.md` N36, item 4). Our own work, in our own style, at that level.

### 2. Nothing the owner tuned may get worse

The owner built the original by hand over many sessions: how forgiving a wrong answer is, how a graph moves, how the drawing space opens. That is the specification. Any change that touches it is proved against the original side by side. Every earlier rewrite that came out worse cost the owner an entire attempt. One exception is the owner's own: the lesson page. They judged a faithful rebuild of it short of the best, so it is rebuilt to the product study's standard, and from it only the graph with its slider is kept (`plan/DECISIONS.md` N36, item 5).

### 3. Simple all the way down

The simplest thing that fully works, in every part. Fewer ideas, each one obvious. Complexity is how four earlier attempts failed. Use a proven library when a good one exists. Delete before you add.

### 4. Every line is planned, reviewed and proved before it is kept

Nothing is merged because it works. It is merged when it has been shown to be the most organised, simplest and best way to write it. Each small part gets a reviewed blueprint before its code is kept, and each change is read line by line against it.

### 5. Extensions are real code, and they can never break Syntax

A course, a tool or a change to Syntax is real code with real power, like a mod in a game. There is no permission system and no approval list. The one protection is that core Syntax keeps working whatever an extension does.

### 6. Only our own work ships

We study the best to understand why it is good, and we use what we learn: how a screen is laid out and moves, how a lesson is paced, how code is organised. Someone else's material never goes into Syntax, whether a company's or a person's: not code or stylesheets, text (lesson text and interface wording), artwork, sounds, fonts or a name. Nothing of unknown origin goes in either. Openly licensed work is the one exception (`plan/DECISIONS.md` N10). N32 draws the exact line for the private product study, and N35 says when a component rebuilt there may cross.

## A note from the owner

The owner is not a developer, and has said so. They dictate by voice, so read their messages for meaning. These are their words:

> "Simple, because making complex stuff simple at the low level is massively what makes good projects."

> "Every line of code has to be planned, reviewed, and seen as the simplest, best possible implementation. That way we actually know that every piece of code was proven to be the most organized, simplest, and best way to write it."

> "It's about us being on the same page, with you interpreting and outputting something that I will like and be happy with. That is the ultimate goal, not just satisfying the criteria of everything I've said."

So: understand what the owner is after, decide as a senior engineer and designer would, and show a real thing they can open. When choices compete, rank them by what it can do, then how reliably it works, then how simple it is, then how easy it is to extend. Do not ask them technical questions. Do not agree with a doubt before checking the facts. Usage is unlimited, so depth is never cut to save effort.

## Terminology

- **you** is the agent reading this file. **The owner** is the person who owns Syntax and judges the result. **We** is everyone working on the rebuild.
- **Learner**: someone taking a course. **Author**: someone, or some AI, making a course. **Builder**: someone changing Syntax itself.
- **Extension**: a course, a tool, or a change to Syntax, written as real code. The word is never "plugin".
- **Component**: one ready-made interactive thing an author puts on a lesson page, such as the graph with its sliders, a keypad, tiles to put in order, or a unit circle for trigonometry. Say **course component** when it could be confused with a website control. Each component has its declaration (what an author or an AI may write), its drawing and its checker, and lives in `packages/course`. A page's kind names the component it uses. The smaller pieces a component is built from (a slider, a draggable point, an axis) are its **parts**. The owner once called components "SDKs" and then "course pieces"; both names are retired (N78). Components are the heart of Syntax: they get the most careful design, their own commands in the `syntax` CLI, and skills that teach an AI the design process the first graph went through. The buttons, menus and dialogs of the website's own screens are **controls**. Older files say "block" or "piece" for a component.
- **The player**: what a question sits in during a lesson: the check, the tries, the feedback, moving on. **The lesson's header and end screen** are around it, and are the website's own. **The site frame**: what is on every screen of the website, the header and the tabs at the bottom on a phone.
- **The original**: the app at the tag `baseline-original` and on `main`, no longer on this branch (N39). **The rebuild**: what this branch is for.
- **Blueprint**: the reviewed plan for one small part. Its kept code follows it.
- **Council**: independent critics, each attacking one idea from a different seat. About twenty for a decision that is costly to undo, five otherwise.
- **The reference build**: the original, unchanged, running at a private address, for side-by-side comparison.
- **The product study**: the private study of another product (DECISIONS N11, N32). When you design a screen you may open it and look at it running, but not read its code (N83). Its own agents also rebuild every kind of component there, in our own code (N35). It has one name (N36, item 12).
- **Trial**: throwaway code written to learn something. It lives on a `trial/` branch and never enters `next`.

## The four ways to hurt the project

1. **Touching the original.** Since decision N39 the original app is no longer on `next`. It lives at the tag `baseline-original` and on `main`, and those are the reference every comparison is made against. Never move or delete the tag and never push to `main`. To compare, open the reference build (its address is in `LINKS.md` in the planning folder) or read a file with `git show baseline-original:<path>`. Never copy the original's code into kept code without a blueprint that says why.
2. **Triggering a release.** `.github/workflows/release.yml` belongs to the original and publishes to the live sites. Never push a tag that looks like `v1.2.3`, never run that workflow by hand, and never touch `main`. The original's skill that explained how to release was removed from this branch for that reason.
3. **Bringing in someone else's material.** The original contains fonts, a course catalogue with its images, the Thinking in Code lesson text, and some sounds and animations that appear to come from another product. None of it carries forward. The owner's private captures guide layout, hierarchy, spacing and states, and never enter this repository. From the private product study you may use the design, the measured values and the way the code is organised, under Syntax's own names, once its written standards have been checked. A piece of the study's own code is read, and comes in, only after it has passed its origin check, and the blueprint that takes it gives the study's commit, the path of its entry in the study's code origin list and the thread of the agent that checked it (DECISIONS N32). The studied product's own files never come in, whatever was done to them: reformatted, renamed or translated.
4. **Keeping code that has no blueprint.** This covers all code: product code, scripts, services and workflows. A part that others build on has its blueprint merged before its code. A leaf part, one that nothing else depends on, has its blueprint in the same pull request. A throwaway trial may come before either, on a `trial/` branch that is never merged. Code with no blueprint has no reason anyone can check. It will be sent back.

## How work is done here

[plan/PROCESS.md](plan/PROCESS.md) is binding. In short:

- **The owner sees it first.** The original runs at a private address as the reference build. Every new piece is compared with it side by side, and the owner is sent something new to open every day the work runs.
- **Write so the owner can follow.** The owner reads agents' threads. Say what a person would see, in plain words, with no inside names, and explain a term the first time you use it. Show the thing inside the conversation as soon as it can be looked at, labelled as not yet judged. If the owner writes to you directly, answer them first (PROCESS.md, section 0).
- **The order.** The owner set the order (DECISIONS N36). [plan/ROADMAP.md](plan/ROADMAP.md) has it, and each milestone ends in something the owner opens. Inside a milestone the work is understand, design, prove, build, with a throwaway trial early. No kept product code exists until its design is recorded in `plan/` and has survived critique.
- **Research** is one focused question, one report with sources. A second agent checks the claims a decision is about to rest on.
- **Decisions that shape the system** get many independent plans, then a council. The shape of the codebase gets about fifty one-page sketches and real trials of the best three. A finding is serious only if it shows its case, and there are two rounds at most.
- **A part** gets a blueprint before its kept code. Use the `write-a-blueprint` skill.
- **A change** is evaluated by an agent that did not write it, using the running thing, then read line by line against its blueprint. Use the `review-a-change` skill.
- **Milestones have time budgets, and there are stop signs.** PROCESS.md, section 10.
- **The owner sets how many agents run at once** (DECISIONS N36, item 8, and N37, item 1), and [plan/STATE.md](plan/STATE.md) gives today's count. The total can be in the hundreds. The limit is on how many run together, never on how much is done. The models are named in DECISIONS N36, item 8: one for planning and kept code, and a faster one for research, ideas and testing, whose reports a second agent checks.
- **Record decisions when you make them** in [plan/DECISIONS.md](plan/DECISIONS.md), with the reason and what was rejected. Keep [plan/STATE.md](plan/STATE.md) true.

## Check every side

The most common failure on this project is a change that is right where its author looked and wrong everywhere else. Before calling anything done, walk this list and say which entries applied:

- **The three people.** The learner, the author and the builder. Good for one and worse for another is not done.
- **Against the original.** Wherever the original does the same job, compare side by side.
- **Screens.** A desk and a phone, light and dark.
- **Pop-ups on a phone.** Every pop-up closes with a swipe down: sheets, menus, sort and filter lists, confirm boxes, What's New, all of them (the owner's rule, `plan/DECISIONS.md` N93). Use `Sheet`, `MenuPanel`, `Dialog` or `ConfirmDialog` from `src/site/ui/`, which already do it, and never draw a pop-up of your own. `popups-swipe.test.ts` fails when one does.
- **Input.** Mouse, touch and keyboard. The original can be finished with the keyboard alone, so the rebuild can too.
- **Motion and sound.** Reduced motion honoured. Sound off works.
- **Unusual situations.** Each one has a message for the person, a next step, and a log entry. Nothing fails silently.
- **Saved progress.** Never lost: on reload, on an update, when an extension is removed.
- **A broken extension.** Core Syntax keeps working.
- **A small AI.** Could a small, cheap model use this correctly on its first or second try?
- **The record.** Is anything in `plan/` now untrue? Fix it in the same pull request.

## Checking your work

- `npm ci`, then `npx tsc -b` (no errors) and `npm test` (Vitest, all pass). `npm run build` must pass before a pull request.
- While you work, run `npm run test:changed`: only the tests your change reaches through imports, or every test when it cannot tell. The laptop is shared, so leave the full `npm test` for the end; CI runs it on every pull request.
- `npm run dev` serves the rebuild on port 5189. Builds and the dev server show six invented sample courses only with `VITE_SYNTAX_SAMPLES=1`; add `?homePreview=forty-samples` to the address for Home and Profile full of sample progress.
- Every slice ends with a private preview and screenshots at 1440x900 and 390x844, light and dark (PROCESS.md).
- Smoothness (DECISIONS N41): animate only `transform` and `opacity`; nothing loops unless it is on screen; no backdrop blur over scrolling content; no layout reads in scroll handlers or animation loops. A change to a page shows a scroll trace at 4x CPU slowdown with Paint near 0 while scrolling.
- For a change under `plan/`: every link resolves, nothing contradicts [plan/VISION.md](plan/VISION.md), and there is not one em dash.
- A picture you open as a file may reach you as nothing, with no error. Judge how something looks only as [plan/PROCESS.md](plan/PROCESS.md) section 7 says, under "A look must be able to see".
- Say what you checked and what you did not. "Not run" is an acceptable answer. A guess presented as a result is not.

## Pull requests

- Small pull requests into `next`. Never commit to `next` directly.
- Titles follow the conventional form in plain language: `docs(plan): record why the lesson player is one component`.
- The body says what the problem was, what changed, what was checked and what was not. It ends with the model that did the work. The template GitHub offers is the original's and asks for less. Add the rest.
- Anything a person sees needs before and after images. Motion needs a short recording. Upload them to the pull request. Never commit them.
- Every pull request is reviewed against [REVIEW.md](REVIEW.md) before it is merged. Wait for the review. If the latest commit of a ready pull request has had no review and no failure note for an hour, and the pull request has not had its two reviews, check that the service is running (`.review-service/HOW-IT-RUNS.md`, "Is it running?"). Check each finding against the source. Fix the real ones. Answer the rest in writing with the reason. Two rounds at most, then it merges or is closed.
- One problem per pull request.

## Documents

- `plan/` holds the plan: the vision, the state, the method, the decisions and the milestones. It lives in the repository on purpose, because a session can end at any moment and the next one must be able to pick up from the files alone.
- Research notes, agent scratch files, private reference material and raw copies of the owner's messages stay in the planning folder beside the checkout (`../syntax-next-planning`). They are never committed.
- Write down decisions and their reasons, limits that span several parts, and traps that cannot be seen from the code. Do not write what the code already says. Anything that can drift will.
- When a decision changes, rewrite the text that is now wrong. Do not add a second account beside the first. The exception is `plan/DECISIONS.md`, where the old decision stays and both point at each other.
- Plain English. No em dashes, anywhere: code comments, messages a person sees, documents, commit messages.

## Where data lives

One rule for each kind of saved information (decision N101, [plan/arch/PLAN.md](plan/arch/PLAN.md)):

- **A course** is one course document from the course core (`packages/course`). Only the core's checked edits change it. Syntax's own courses are files in `courses/`.
- **What the course server can do** is written once, in `packages/course/src/actions.ts`: each action's name, what it takes, what it answers, who may call it. The server runs every action through `server/src/door.ts`; the website calls them with `callAction` from `src/site/core/server.ts`; the MCP's tools are the same actions. A new thing an AI or the website asks the server for is a new action there, never a route or a client call of its own.
- **Every key saved in the browser** is named in `src/site/core/storage/saved.ts` with its group. A new key goes there first (a test fails otherwise). Never take a learning key out of it.
- **Saved progress is never lost.** Code that reads saved data keeps reading every older shape that a learner's browser may still hold. Nothing else old is kept: the server's API has no outside users yet, so it changes in place, with the website in the same commit.

## Where things are

| Path | What it is |
|---|---|
| `plan/` | The plan. Blueprints go in `plan/blueprints/`. |
| `.claude/skills/` | Skills for the rebuild: `write-a-blueprint`, `review-a-change`, `council`. |
| `REVIEW.md` | What a reviewer checks on every pull request. |
| `packages/course/` | The course core: the course document, the checker, the checked edits, the page kinds, and the server's actions (`src/actions.ts`). |
| `server/` | The course server: `src/door.ts` runs the actions, `src/courses.ts` does their work. |
| `.review-service/` | The service that reviews each ready pull request into `next` from this repository, on the review machine. Whatever is on `next` in this folder runs on the owner's machine from its next run: read `HOW-IT-RUNS.md` there before changing it. |
| `CLAUDE.md` | One line that makes Claude Code load this file. |
| `src/site/` | The rebuild: the website's screens (`home/`, `library/`, `community/`, `profile/`, `search/`, `settings/`, `welcome/`, `pages/`), the frame (`frame/`), shared parts (`ui/`, every one shown at `#/dev/ui`), Sema (`sema/`, every size at `#/dev/sema`), accounts (`clerkAuth.tsx`, `clerkSync.ts`), courses (`courses/`), Accolades (`accolades/`) and the places extensions plug into (`slots/`). Code put away for later, School and the drawing space, is in `deprecated/` (its README says the rules). |
| `src/site/ui/README.md` | The list of shared parts and how to use them. Use a shared part before writing a new one. |

### What to read before working in an area

| Area | Read first |
|---|---|
| Any design choice | [plan/VISION.md](plan/VISION.md) |
| Saved data, the course server, the MCP | "Where data lives" above, then [plan/arch/PLAN.md](plan/arch/PLAN.md) |
| What is happening now, and what is next | [plan/STATE.md](plan/STATE.md) |
| How a piece of work must be done | [plan/PROCESS.md](plan/PROCESS.md) |
| Why something is the way it is | [plan/DECISIONS.md](plan/DECISIONS.md) |
| What "done" means for a milestone | [plan/ROADMAP.md](plan/ROADMAP.md) |
| What the owner has asked for, in their words | `research/B1-owner-requirements.md` in the planning folder |
| How lessons work in the original | `research/A2-original-lesson-system.md` in the planning folder |
| How the earlier attempts were run, and why the method is what it is | `research/B4-process-postmortem.md` in the planning folder |
| The private address of the reference build | `LINKS.md` in the planning folder |
| Reviewing a pull request | [REVIEW.md](REVIEW.md) and the `review-a-change` skill |

## Taste

- The best change removes an idea.
- One way to do each thing. A second way needs a reason that is written down.
- Names are chosen, not accepted. If a name needs a comment to explain it, it is the wrong name.
- Decide what the person sees before designing what is underneath.
- A message tells the person what happened and what to do next, in words they would use themselves.
- Nothing kept may look generated or unfinished: icons, motion, spacing, wording. What the owner is shown before that is labelled with what is finished and what is not.
- Small pieces that can each be made perfect, not large ones that are roughly right.
- Never show the owner a toy, or a document alone.
- If a rule here fights the task in front of you, say so plainly and record the decision before you break it.
