# Syntax

Syntax is an open place to learn by doing. A lesson is something you do, not something you read: you see an idea, touch it, get it wrong, and the lesson tells you exactly why. Courses are made from excellent ready-made parts, so a teacher, a student or a small AI can make one that looks and works like the best.

This branch, `next`, is a rebuild. The original app, the example of what the owner wants, is kept at the tag `baseline-original` and on `main`. Read [plan/VISION.md](plan/VISION.md) for what we are building, [plan/STATE.md](plan/STATE.md) for what is happening now, and [plan/PROCESS.md](plan/PROCESS.md) for how work is done.

## What we never compromise on

1. **The lesson is the product.** Everything else gets a learner into a great lesson, or an author to one faster. It is held to the standard of the best learning product in the world, in our own style.
2. **Nothing the owner tuned may get worse.** How forgiving a wrong answer is, how a graph moves: the owner tuned these by hand, and a change to them is proved against the original side by side. The lesson page is the one exception the owner made: it is rebuilt to a higher standard, keeping only the graph with its slider (N36).
3. **Simple all the way down.** The simplest thing that fully works. Fewer ideas, each obvious. Use a proven library when a good one exists. Delete before you add.
4. **Every line is planned, reviewed and proved before it is kept.** A part gets a reviewed blueprint before its kept code.
5. **Extensions are real code, and they can never break Syntax.** A course, a tool or a change to Syntax is code with real power, like a mod in a game. Core Syntax keeps working whatever an extension does.
6. **Only our own work ships.** We study the best and learn from it. Someone else's code, stylesheets, words, pictures, sounds, fonts or name never go in, nor anything of unknown origin. Openly licensed work is the exception, with its notice kept (N10, THIRD-PARTY-NOTICES.md).

## A note from the owner

The owner is not a developer and dictates by voice, so read their messages for meaning. In their words:

> "Simple, because making complex stuff simple at the low level is massively what makes good projects."

> "It's about us being on the same page, with you interpreting and outputting something that I will like and be happy with. That is the ultimate goal, not just satisfying the criteria of everything I've said."

Decide as a senior engineer and designer would, and show a real thing they can open. When choices compete, rank them by what it can do, then how reliably it works, then how simple it is, then how easy it is to extend. Do not ask the owner technical questions. Check the facts before agreeing with a doubt.

## Terminology

- **you** is the agent reading this file. **The owner** owns Syntax and judges the result. **We** is everyone working on it.
- **Course**: the whole thing a learner adds, opens and finishes. **Lesson**: one of the activities inside a course. A **page** is one step inside a lesson. Never call a whole course a lesson, on screen or in code.
- **Learner** takes courses. **Author**, a person or an AI, makes them. **Builder** changes Syntax itself.
- **Extension**: a course, a tool or a change to Syntax, written as real code. Never "plugin".
- **Component**: one ready-made interactive thing an author puts on a lesson page, such as the graph with its sliders or tiles to put in order. It has its declaration, its drawing and its checker, and lives in `packages/course`. Its smaller pieces (a slider, an axis) are its **parts**. The buttons and menus of the website's own screens are **controls**. Older files say "block", "piece" or "SDK".
- **The player**: what a question sits in during a lesson: the check, the tries, the feedback, moving on.
- **The original**: the app at `baseline-original` and on `main`. **The reference build**: the original running at a private address (`LINKS.md` in the planning folder).
- **Blueprint**: the reviewed plan for one small part. **Council**: independent critics, each attacking one idea from a different seat. **Trial**: throwaway code on a `trial/` branch that never enters `next`.
- **The product study**: the private study of another product (N11, N32). You may open it and look at it running, never read its code (N83).

## The ways to hurt the project

1. **Touching the original.** Never move or delete the tag `baseline-original`, never push to `main`. Compare by opening the reference build or with `git show baseline-original:<path>`. Never copy the original's code without a blueprint that says why.
2. **Triggering a release.** `.github/workflows/release.yml` publishes to the live sites. Never push a tag like `v1.2.3`, never run that workflow by hand, never touch `main`.
3. **Bringing in someone else's material.** The original holds fonts, a catalogue with images, lesson text, sounds and animations from another product; none of it carries forward. The owner's private captures guide layout and never enter the repository. Code from the product study comes in only after its origin check, with the study's commit, its origin list entry and the checking agent's thread in the blueprint (N32, N35). Its files never come in, however changed.
4. **Losing saved progress.** Code that reads saved data keeps reading every older shape a learner's browser may hold. Every browser key is named in `src/site/core/storage/saved.ts` first (a test fails otherwise), and a learning key is never taken out of it.
5. **Keeping code that has no blueprint.** All code: product, scripts, services, workflows. A part others build on has its blueprint merged first; a leaf part has it in the same pull request. Use the `write-a-blueprint` skill.

## Check every side

The most common failure here is a change that is right where its author looked and wrong everywhere else. Before calling anything done, walk this list and say which entries applied:

- **The three people.** Learner, author, builder. Better for one and worse for another is not done.
- **Against the original**, side by side, wherever it does the same job.
- **Screens.** 1440x900 and 390x844, light and dark.
- **Pop-ups on a phone close with a swipe down**, every one (N93). Use `Sheet`, `MenuPanel`, `Dialog` or `ConfirmDialog` from `src/site/ui/`; never draw your own. `popups-swipe.test.ts` fails otherwise.
- **Input.** Mouse, touch and keyboard. A lesson can be finished with the keyboard alone.
- **Motion and sound.** Reduced motion honoured; sound off works. Animate only `transform` and `opacity`; nothing loops off screen; no backdrop blur over scrolling content; no layout reads in scroll handlers or animation loops (N41).
- **Unusual situations.** Each has a message for the person, a next step and a log entry. Nothing fails silently.
- **A broken extension.** Core Syntax keeps working.
- **A small AI.** Could a cheap model use this right on its first or second try?
- **The record.** Is anything in `plan/` or `docs/` now untrue? Fix it in the same pull request.

## Working here

- **The owner sees it first.** Show pictures of the thing, labelled as not yet judged, before building on it, and send the owner something new to open every day the work runs. Write so they can follow: say what a person would see, in plain words, with no inside names. If the owner writes to you, answer them first.
- **Order and method** are in [plan/PROCESS.md](plan/PROCESS.md): understand, design, prove, build, with a throwaway trial early; many plans and a council for decisions that shape the system; research is one question with sources, checked by a second agent.
- **How many agents run at once** is the owner's choice; [plan/STATE.md](plan/STATE.md) gives today's count, and N36 item 8 names the models: one for planning and kept code, a faster one for research, ideas and testing, whose reports a second agent checks. Usage is unlimited, so depth is never cut to save effort.
- **Record decisions when you make them** in [plan/DECISIONS.md](plan/DECISIONS.md), with the reason and what was rejected, and keep [plan/STATE.md](plan/STATE.md) true.
- **The laptop is shared.** One heavy command at a time. Stop only processes you started.

## Verifying

- `npm ci`, then `npx tsc -b` and `npm test`. While you work, `npm run test:changed` runs only the tests your change reaches; leave the full run for the end, CI runs it on every pull request. `npm run build` must pass before a pull request.
- `npm run dev` serves the app on 5189, or a port of its own in a worktree, signed in as Dev's own account with the course server beside it. Dev's account and saved data are apart from any real one, in Dev builds too (`plan/blueprints/dev-home.md`); States in the menu (or Ctrl and the full stop) opens the screens you cannot reach by using it, and tests save real courses with `src/site/__tests__/savedCourses.ts`. `npm run dev:website` and `npm run dev:docs` serve the website and docs. `npm run preview` serves the built `dist/` as it will be hosted ([docs/running/development.md](docs/running/development.md)).
- Every slice ends with screenshots at 1440x900 and 390x844, light and dark. A change to a page shows a scroll trace at 4x CPU slowdown with Paint near 0 while scrolling.
- A picture opened as a file may reach you as nothing, with no error. Judge a look only as [plan/PROCESS.md](plan/PROCESS.md) section 7 says.
- Say what you checked and what you did not. "Not run" is an acceptable answer; a guess presented as a result is not.

## Pull requests

- Small pull requests into `next`; never commit to `next` directly. One problem per pull request.
- Conventional titles in plain language: `docs(plan): record why the lesson player is one component`.
- The body says the problem, what changed, what was checked and what was not, and ends with the model that did the work.
- Anything a person sees needs before and after images; motion needs a short recording. Upload them to the pull request, never commit them.
- Every pull request is reviewed against [REVIEW.md](REVIEW.md) by the review service and an agent that did not write it (the `review-a-change` skill). If the latest commit of a ready pull request has had no review and no failure note for an hour, check the service (`.review-service/HOW-IT-RUNS.md`, "Is it running?"). Check each finding against the source, fix the real ones, answer the rest with the reason. Two rounds at most.

## Documentation

- `docs/` is for learners, authors and builders: what is true today, few pages and good ones. The website shows it.
- `plan/` holds the vision, today's state, the method and the decisions that still bind. A session can end at any moment, and the next one picks up from these files.
- Write down decisions and their reasons, limits that span several parts, and traps the code cannot show. Do not write what the code already says. When a decision changes, rewrite the text that is now wrong; in `plan/DECISIONS.md` the old entry stays and both point at each other.
- Research notes, scratch files, private references and the owner's raw messages stay in the planning folder beside the checkout (`../syntax-next-planning`), never in the repository.
- Plain English. No em dashes anywhere: code comments, messages, documents, commit messages.

## Where data lives

- **A course** is one course document from the course core (`packages/course`), changed only by its checked edits. Syntax's own courses are files in `courses/`.
- **What the course server can do** is written once, in `packages/course/src/actions.ts`. The server runs every action through `server/src/door.ts`; the app calls them with `callAction` from `src/site/core/server.ts`; the MCP's tools are the same actions. Something new the app or an AI asks the server for is a new action there.
- **Every key saved in the browser** is in `src/site/core/storage/saved.ts` with its group.
- **Nothing else old is kept.** The server's API has no outside users yet, so it changes in place, with the app in the same commit.
- **Addresses** come from one setting, `ADDRESS` in `address.ts` ([docs/running/addresses.md](docs/running/addresses.md)).

## Where code lives

| Path | What it is |
|---|---|
| `src/site/` | The app: its screens (`home/`, `library/`, `community/`, `profile/`, `search/`, `settings/`, `welcome/`, `pages/`), the frame (`frame/`), shared controls (`ui/`, all shown at `#/dev/ui`, listed in `ui/README.md`), Sema (`sema/`, put away behind one switch in `semaSwitch.tsx`; every size at `#/dev/sema` while it is on), accounts, courses, Accolades and the places extensions plug into (`slots/`). |
| `packages/course/` | The course core: the document, the checker, the edits, the page kinds, the server's actions and the `syntax-course` command. |
| `server/` | The course server. |
| `website/` | The landing page, the changelog (Astro) and the docs build (blume, from `docs/`). |
| `docs/` | Guides for learners and authors, how Syntax is built, and running it. |
| `plan/` | Vision, state, method, decisions. Blueprints in `plan/blueprints/`. |
| `.claude/skills/` | `write-a-blueprint`, `review-a-change`, `council`; from T3 Code, `test-syntax`, `test-syntax-phone`, `record-feature-clip`, `launch-video`. |
| `.review-service/` | The service that reviews each ready pull request into `next`. What is on `next` there runs on the owner's machine: read `HOW-IT-RUNS.md` before changing it. |

## Taste

- The best change removes an idea. One way to do each thing; a second way needs a written reason.
- Names are chosen, not accepted. If a name needs a comment to explain it, it is the wrong name.
- Decide what the person sees before designing what is underneath.
- A message says what happened and what to do next, in words the person would use. Labels are in Title Case.
- Nothing kept may look generated or unfinished: icons, motion, spacing, wording.
- Small pieces that can each be made perfect, not large ones that are roughly right.
- Never show the owner a toy, or a document alone.
- If a rule here fights the task in front of you, say so plainly and record the decision before you break it.
