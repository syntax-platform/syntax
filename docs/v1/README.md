# Syntax Extensions V1

This folder is the plan and the living record for the Syntax extension system. It replaces the earlier attempts, which are kept in `docs/extensions/` as history only.

| File | What it holds |
|---|---|
| [README.md](README.md) | What we are building, priorities, principles, glossary, architecture |
| [DECISIONS.md](DECISIONS.md) | Every settled decision and why. Wins over the specs when they differ |
| [ROADMAP.md](ROADMAP.md) | Stages, gates, status and evidence. The current state of the work |
| [LESSONS-LEARNED.md](LESSONS-LEARNED.md) | Mistakes from the earlier attempts and the rule that now prevents each |
| [specs/](specs/) | The detailed design for each part (runtime, API, reliability, content and blocks, packaging and CLI, libraries and repos, product UI, experience and logging, AI authoring, extension model research) |
| `contracts/` | The exact interfaces, written in stage S0.5 before implementation widens |

## What we are building

Syntax is a browser learning platform that people extend the way players mod Minecraft. A course or a tool is an **extension**: real code with full access to Syntax, packaged as one `.syntax` file, installed by dropping the file, pasting a link, or one click in the Community Hub. Syntax supplies the shell, a Brilliant-quality lesson player, a library of interactive blocks, a CLI, and diagnostics so good that a small AI model can build an excellent course and fix its own mistakes.

## Priorities (owner's ranking, used for every trade-off)

1. Functionality: an extension can add or change almost anything.
2. Reliability: bugs are prevented, caught, attributed, and recovered from; extensions stay compatible with Syntax and with each other.
3. Simplicity: the simplest design that delivers 1 and 2, optimized down to the smallest detail.
4. Extensibility.

Ease of implementation for small AI models runs through all four: it is why simplicity, locked structure, typed contracts, and excellent diagnostics matter so much.

Not a goal: security against malicious extensions. The only protected area is what keeps Syntax itself working.

## Principles

1. **Extensions are mods, not data packs.** Full code. Structure (typed lessons, block contracts) lives inside the code to make the common path fast and testable, never to cap what an author can build.
2. **Locked structure for the common path.** Courses come from a strong template: course, unit, lesson, page, problem, block. Most authoring is filling typed props. New interactivity means a new block written from a block template with the contract pre-wired.
3. **Every block is machine-readable and testable.** Props schema, state, actions, grading, solution, scene description. One generic runner verifies every problem.
4. **One runtime, one package format, one install path** for official and community extensions alike.
5. **Host-provided libraries.** One live copy of React and the Syntax libraries; courses get improvements automatically.
6. **Move, don't rewrite.** Original tuned code from `eb8d860` moves into libraries with minimal change, verified against screenshots of the original.
7. **Every state is designed.** Each edge case has a defined screen, message, action, data outcome, and log event. One message catalogue.
8. **Diagnostics are a product.** Structured events, crash reports that name the extension, readable by people and agents.
9. **Small, perfected milestones** with objective gates.

## Glossary (the only words we use)

| Term | Meaning |
|---|---|
| Syntax | The app (shell, Library, player, Extensions manager). |
| Extension | Anything installable. Real code. Kinds: **course** (appears in Library, contains lessons) and **tool** (adds abilities: blocks, screens, commands, panels). |
| Embedded extension | An extension shipped inside a course package because the course needs it (for example a course-specific block set). Installed with the course; kept while any installed course references it; removed with the last reference. |
| Block | One unit of lesson content: text, image, choice, graph, and so on. Graded blocks implement the full contract. |
| Lesson, page, problem | A lesson is a sequence of pages; a page holds blocks and at most one problem; a problem is a prompt, one graded answer block (or ordered parts), hints, and an explanation. |
| Registry | A typed list extensions add to (screens, commands, blocks, courses, settings, slots, services). |
| Protected core | The parts of Syntax that never run extension code in their render path: boot, loader, Extensions manager, recovery, account, navigation rail, Library shell. |
| Safe Mode | Syntax starting with all extensions paused, entered automatically when startup fails. |
| `.syntax` file | The package: a ZIP with `syntax.json`, `main.js`, optional `styles.css`, chunks, assets. |

## Architecture overview

### 6.1 Layers

```
┌──────────────────────────────────────────────────────────────────────────┐
│ Extensions (courses and tools): main.js + styles.css + assets             │
│   defineExtension(ctx) · defineCourse · defineLesson · defineBlock        │
├──────────────────────────────────────────────────────────────────────────┤
│ Host-provided libraries (one live copy, imported like npm packages)       │
│   @syntax/api (types)  @syntax/lesson (model, player, runner)             │
│   @syntax/blocks (/choice /arrange /input /math /media)                   │
│   @syntax/ui  @syntax/ui/math  @syntax/draw  @syntax/walkthrough  sema    │
├──────────────────────────────────────────────────────────────────────────┤
│ Runtime (app/src/runtime): loader · registries · scopes · lifecycle ·     │
│   dependency resolution · attribution · boot journal · safe mode          │
├──────────────────────────────────────────────────────────────────────────┤
│ Protected core (never runs extension code in its render path):            │
│   boot · shell and navigation rail · account and sync · Library shell ·   │
│   Extensions manager · Safe Mode screen · #/recovery                      │
├──────────────────────────────────────────────────────────────────────────┤
│ Diagnostics: one event log (SyntaxEvent), one message catalogue,          │
│   crash reports that name the extension, developer log per extension      │
└──────────────────────────────────────────────────────────────────────────┘
Tooling outside the app: create-syntax · @syntax/cli (dev, add, check, test,
inspect, build, preview, publish) · @syntax/app (local Syntax for dev and test)
```

### 6.2 What each layer owns

| Layer | Owns | Design |
|---|---|---|
| Runtime | Reading packages from IndexedDB, turning files into blob URLs, rewriting imports to host modules, registries with automatic cleanup, activation order, embedded extensions, dev reload | 01 |
| API (`@syntax/api`) | Everything an extension can call, grouped by area (`ctx.library`, `ctx.commands`, `ctx.ui`, ...), the protected-core boundary, extension points for changing behavior | 02, revised by 10 |
| Reliability | Attribution, auto-disable, Safe Mode, transactional install and update, data migrations, compatibility checks, test kit | 03 |
| Content (`@syntax/lesson`, `@syntax/blocks`) | Course model, block contract (logic half plus view half), the player and its protocol, the generic runner | 04 |
| Packaging and CLI | `.syntax` format, `syntax.json`, install paths, `npm create syntax@latest`, the `syntax` commands, project layout and naming | 05 |
| Libraries and repo | Library map, moving the original code with parity proof, one monorepo, delete and keep lists | 06 |
| Product UI | Shell, Library, unified Extensions page, lesson player look and feel | 07 |
| Experience and diagnostics | Journeys, edge-case catalogue, message catalogue, event log, crash reports, copy rules | 08 |
| AI authoring foundation | Locked templates, block templates, enforced practices, docs and skills, small-model benchmark | 09 |

### 6.3 Flow: an extension starts

1. Boot renders the protected core (shell, Library from stored summaries, Extensions manager). No extension code has run.
2. The boot journal is read. If the last start died inside an extension, that extension is paused and a toast explains why. If Syntax cannot tell who caused it, Safe Mode starts with every extension paused.
3. The runtime resolves `requires`, `breaks` and `embeds`, orders extensions topologically, and activates each one: files become blob URLs, host imports point at the host's modules, `activate(ctx)` runs, and every registration is owned by the extension's scope.
4. If activation throws, everything that extension registered is disposed, the failure is logged with its code and hint, and the other extensions continue.

### 6.4 Flow: a learner answers a problem

1. The player renders the page. The answer block's view dispatches typed actions (`select`, `move-point`, `type`) into the block's pure reducer.
2. Check calls the block's `grade(props, state)`. The player applies the attempt policy, plays the sound, shows feedback, and records the attempt.
3. The attempt policy decides when "Why?" (the explanation steps) and Reveal become available. Reveal applies the block's `solution`. Completion is written to a monotonic completion store, and the resume snapshot to a separate store, both in IndexedDB under the course and lesson id.
4. The same `apply`, `grade`, `solution` and `describe` functions run in Node in `syntax test`, so every problem is verified without a browser, and an agent can drive the real player through the same actions.
