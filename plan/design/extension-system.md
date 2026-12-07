# The extension system, as one whole

Written 2026-12-07 by the orchestrator, from the research already paid for. Nothing here is new research. Each choice names the finding it rests on. Where the research left a question open, the plan says so and names the small trial that settles it.

Sources: `research/L1-what-the-system-must-do.md` (the 32 ranked needs, written L1 #n below), `research/M1-codebase-and-mods.md`, `research/C6-browser-code-loading.md`, `research/fast/F1` to `F12`, `research/briefs/K1-agent-facing-ui.md`, `design/agent-kit/THINKING.md` (the four locks), `research/B1-owner-requirements.md` (rows E1 to E29) and DECISIONS N35 to N39. All of these are in the private planning folder, except DECISIONS, which is in this folder.

## 1. What the owner asked for, in one paragraph

An extension is a mod: real code that can add a course, a component, a page or a tool, and change Syntax's screens at named places (E1, E4, E5, L1 #10). Making one must be very easy, for a person and above all for an AI, which will later reach Syntax through an MCP server (N35, ROADMAP 13). Installing one is a single action from a file or a link, with no GitHub (E18, L1 #11). Nothing an extension does may break core Syntax (E3, L1 #19). The owner said "better than an SDK": not a library to learn, but a system that leads its author.

## 2. The one idea: one engine, three doors

Every ability of the system lives once, in one engine, the **kit**. Three doors open onto it, and none of them can do anything the others cannot (ROADMAP 13, "every tool of the server is a command of the kit's command-line tool").

| Door | Who uses it | What it is |
|---|---|---|
| The command `syntax` | A developer, a script, a coding AI with a terminal | A thin wrapper around the kit |
| The Extensions screens in Syntax, and Studio | A learner, a teacher, anyone with a browser | Add and Manage in Syntax; making in Studio (8.3) |
| The MCP server (last) | An AI shut in a chat that can install nothing | The same commands, offered as tools |

This is why it is better than an SDK. An SDK is a library plus pages of documentation: the author must learn it, wire a build, and find their own mistakes. Here the author never wires anything, every mistake is found by the kit and explained with what to do next, and the same steps exist whether the author types, clicks or is an AI.

**The kit's checks run in the browser.** The Add screen must check a dropped file before it runs it, and Studio must check and walk a draft where the person is. So checking, walking and loading are plain TypeScript with no Node-only parts. Building code happens in the command and on the server behind Studio and the MCP, so a model that can install nothing still never needs to (section 8.1).

## 3. The layers, from the bottom

### Layer 0. Places in the website (the moddable UI)

The website is built so that its own screens are made of the same parts an extension adds. A **place** is a named spot on a screen that takes contributions: `home.islands`, `library.shelves`, `profile.cards`, `settings.sections`, `nav.items`, `lesson.components`, `commands`. `src/site/slots/` already has the start of this: a registry and a wrapper that catches a failing entry and logs it.

Rules, each from the research:

- **Core fills its own places the same way.** Home's islands are contributions from core. If core can do it through a place, so can an extension, and the place gets used every day, so it does not rot (F1: VS Code's named places; M1: Grafana's one-line places).
- **A place is one line on the screen.** `<Place name="home.islands" />`. The host wraps every entry in an error boundary and a timer that records which extension it came from (M1 candidate "one-line places").
- **One stated rule when two want the same spot** (L1 #32): entries are ordered by the number they ask for, then by extension id. A place may allow one entry to *replace* the default. When two ask to replace, the first enabled wins, and the Extensions screen shows the other as "waiting" with a one-click swap.
- **No patching.** The owner has not accepted patching code at runtime, as Fabric mods do, and asked whether a small model could use it without bugs (E22). Places only. A place is added to core when an extension needs one, by a small pull request.
- **Styles are scoped by default** with `@scope`, with an opt-in global mode (E21). C6 found exactly one way an extension reached the shell in 18 broken kinds: a stylesheet that hid the header. `@scope` stopped it.

MU2 tried three shapes of this layer on the real Library screen on 2026-12-07 (private planning folder, `scratch/MU2/TRIAL.md`). The chosen one is **parts**: a screen marks a spot with `<Part id="library.card.cover@1">` or `<Slot>`, and a mod uses `add`, `replace`, `wrap` or `hide` on it, in the same React as the site. What it measured:

- The Library screen grew by 16 lines. The foundation is about 830 lines, and the bundle grew by 4.2 kB gzipped.
- 400 courses with five mods drew in 232 ms. The worker shape took 643 ms and could not use real React.
- A mod that crashed was switched off, the default came back, and the mod was named on screen and in the log.
- A mod that looped froze the tab, as the research said it would. On reopening, the boot mark named it and turned it off, and `?safe=1` started with every mod off.
- Two mods replacing one part: the first won, both stayed loaded, and a bar let the learner switch.
- A small model, cold, at low effort, wrote 4 of 4 mods right first time.
- It also showed that mods need the host's styled pieces (a cover frame, a badge) so a small model's work looks right by default. Firefox and WebKit were not tried, because Iris has only Chrome.

### Layer 1. The package and the loader

What C6 ran in Chromium, Firefox and WebKit, kept as it was found:

- An extension is a folder of ordinary ES module files. The host page has one import map naming what an extension may import: `react`, `react/jsx-runtime`, `react-dom` and `@syntax/kit`. The host loads it with `import(url)`. No loader library, and the extension's code is never rewritten. The smallest example was 2 files and 2.8 kB.
- **The package file** (`.syntax`) is a zip of that built folder and the manifest the kit wrote (E17: a real format, not a JSON file). Dropped on the Add screen, it is unzipped in the page, stored in Cache Storage, and served by a 30-line service worker. Where there is no service worker (plain http previews), a single-file build is loaded from a blob address.
- **Never add import map entries after startup.** Firefox refuses them (C6).
- **Say each thing once** (L1 #26; M1 found that saying a thing twice causes silent failures). The author writes one entry file. The kit reads it and writes the manifest. The author never edits a manifest, so the manifest and the code cannot disagree.
- **Syntax works out what an extension touches** from the manifest the kit wrote, never from text the author wrote (E15).
- **Versions** (L1 #24, E29): the kit records which `@syntax/kit` version a package was built against. The host keeps the previous major version's adapters for one release, and the Extensions screen says plainly when a package needs an update.

### Layer 2. Never break core: recovery, not prevention

An infinite loop inside the page cannot be prevented (L1 #19; M1 froze the page with one). So the system is built to recover:

- **A boot mark.** Before extensions load, Syntax writes "loading" with the extension it is on. When the screen is ready it writes "ready". If the next start finds "loading", the last start never finished. Syntax starts with extensions off, names the extension it was loading, and offers Inspect and Re-enable (E12, E13).
- **A failing extension is switched off,** shown with a caution mark, and the learner is told by a notice at the top right (E12, E14). On re-enable, Syntax says whether anything changed.
- **Safe mode by hand.** A link, `#/?safe`, starts with every extension off, for the case where nothing else works.
- **Startup is never blocked.** The shell, Library, Settings and Extensions screens draw before any extension code runs (M1 candidate "never block startup").
- **Every message names the extension, its version, the step and the cause** (L1 #21), in the structured logs the site already has, and Inspect shows that extension's lines only.
- **Security is not the goal** (E2). Protection is against bugs and crashes. Full code access stays, with the shell protected.

### Layer 3. The kit: what an author holds

The kit is one package, `@syntax/kit`, imported by extensions and used by the three doors. It holds:

1. **The component library**, the same one the website is built from (E10, E11). When Syntax improves a button, every extension's button improves.
2. **The lesson pieces** from milestones 6 to 8. Each piece is declared once, and its reference page, its check and its playing come from that declaration (L1 #26).
3. **`defineExtension`, `defineLesson`, `definePiece`.** These are the only new words an author learns. A course, a page and a tool are things `defineExtension` holds (section 8.1).
4. **The checker**, which knows the extension rules as well as TypeScript. M1 planted 5 mistakes and the everyday checks caught none. This one must catch all 5, and every message says what to do next (F5: Elm and Rust messages).
5. **The walker**, which plays a course as a student would (lock 3). It answers each problem with the worked-out answer and with each listed wrong answer, and checks that each gives the feedback it should.
6. **The reference**, written from the pieces themselves, so it is never out of date (F5: Storybook lists the real components).

### Layer 4. Courses: the easiest thing to make

A course is the most common extension and the one an AI will make most. It gets its own shape, still inside the same system (E4: a course is an extension).

```
my-course/
  course.ts        name, cover, units, and which lessons in what order
  lessons/
    slopes.ts      one lesson: a list of steps made of pieces
```

That is the whole of a first course: two files. Two rules make it hard to get wrong:

- **Worked-out answers, never typed** (lock 1, F11). A problem gives its givens and names a checked rule, for example "the slope through two points". The kit calculates the answer and every number that depends on it, in the graph, the hints and the explanation. The AI never types an answer, so it cannot type a wrong one. The first exam showed the best route was one go, one check, one repair: 36 of 36, 1.3 calls on average (THINKING.md).
- **Fill in first, code always open** (L1's data-against-code question). A lesson is a list of filled-in pieces, which reads almost like data. When a lesson needs something no piece does, the author writes a new piece in the same folder with `definePiece`. Nothing changes form, so there is no wall to climb.

Each course, each lesson and the course list also work as **a small page on their own** at a fixed address (L1 #31). That is what lets a lesson appear later inside a chat, and what `syntax dev` opens.

### Layer 5. The command-line tool

Every ability is one command. Every command also answers in JSON with `--json`, which is what the MCP door calls.

| Command | What it does | Measure it must meet |
|---|---|---|
| `syntax new course` | Makes the two-file course above, already playable | A handful of files (L1 #28), against Grafana's 75 files and 654 MB (M1) |
| `syntax dev` | Opens the real Syntax with the folder loaded live | Edit to screen in about 1 second on any OS (L1 #28). C6 measured 381 to 585 ms |
| `syntax check` | Every mistake, explained, with the next step | Catches all 5 of M1's planted mistakes, and the kinds the testers find |
| `syntax walk` | Plays every lesson as a student, right and wrong answers | A problem with a wrong answer key cannot pass |
| `syntax pack` | Writes the `.syntax` file | The file installs on the Add screen with one drop |
| `syntax share` | Uploads it and returns a link | The link installs in one action |
| `syntax ref` | Opens the reference for the pieces | Written from the pieces, never by hand |

Starting needs nothing installed beyond Node: `npx syntax new course`. A person with no developer tools never needs the command at all: Studio (8.3) does every one of these from the browser (M1 candidate: "making does not start in a terminal").

### Layer 6. The Extensions screens: add and manage

Two screens in Syntax, built from the website's own library and to the same bar as Home. Making lives in Studio (8.3).

- **Add.** Drop a `.syntax` file anywhere on the page, paste a link (or open `#/add?url=...`), or pick from the hub. The kit checks it in the page, shows what it adds in plain words (worked out by Syntax, E15) and what it requires, and installs it and its requirements in one action with no restart (L1 #11). Then it says **Open** and puts the course in the Library where it can be seen (E19).
- **Manage.** Every installed extension: on or off, its version, what it adds, what it relies on and what relies on it, a caution mark if it was switched off, Inspect (its own log lines), Update, Remove. A place conflict shows here with its swap.

### Layer 7. The MCP server, last

Not started before the owner says the website is right (N35, N36). When it comes it adds nothing of its own. Each tool is a kit command: list the pieces with an example each, start a course, add a lesson, check, walk, open a preview (the lesson's own small page, shown in the chat), and share. The final exam is ROADMAP 14: a weak model, one assignment, one go.

## 4. How the four locks map onto the layers

| Lock | Where it lives |
|---|---|
| 1. The pieces will not let the AI be bad | Layer 4: worked-out answers. Layer 3: pieces own their look, judging and behaviour |
| 2. The system leads, in the fewest steps | Layer 5: `new` gives a working course, and `check` always names the next step |
| 3. The AI walks its own course on the exact shared version | Layer 3: the walker, run against the same build a learner gets |
| 4. One exam, climbed | ROADMAP 11 and 14: the small-model trial, three of three, steps recorded |

## 5. The order of the work

Each step ends with a running preview the owner can open, as every slice does. Revised after the council and the owner's message of the evening of 2026-12-07 (section 8).

| Step | What is built | The owner opens | Roadmap |
|---|---|---|---|
| X0 | Parts and slots across the website (MU2's `parts` shape), with the hardened recovery of section 8.1 | Home with one island added by a test extension, and a crashing and a looping one handled | 4, 10 |
| X1 | Package, loader, service worker, versioned kit keys, the mod registry with `provide` and `require` | Two test extensions, one relying on the other, installed together | 10 |
| X2 | Add and Manage screens, with dependencies installed in the same action | Drop a `.syntax` file, open the course, switch it off and on | 10 |
| X3 | The command: `new`, `dev`, `check`, `walk`, `pack` (pack runs check and walk on the built file) | A two-file course edited and seen live in about a second | 11 |
| X4 | The course shape, worked-out answers, the walker, small pages, and the first official mod, `syntax.math` | The first real lesson played as an extension, built on `syntax.math` | 7, 10 |
| X5 | Studio: drafts, the live view, edit, review and publish, tied to the account | A course in progress in Studio, opened, changed and published | 11 |
| X6 | The MCP server, writing into Studio as it works | A lesson made from a chat, appearing piece by piece in Studio | 13 |
| X7 | The outside exam (section 8.4) and a second subject | The courses a small model made, and their record | 11, 12, 14 |

X0 can start now: MU2 chose its shape. X1 and X2 need no lesson player. X4 waits for the lesson pieces of milestones 6 to 8.

## 6. What is still open, and the trial that settles each

- **Live reload of code that keeps its state.** C6 got Fast Refresh running at about 50 ms, but only with a development build of React in the host, and it failed for an extension that bundles packages which use React. Trial: `syntax dev` with re-import only (about half a second, state lost), against Fast Refresh, on a real course.
- **Studio's storage service.** Its design is a council decision when X5 starts (8.3).
- **Safari and iPhone.** C6 had Playwright's WebKit on Windows only. Trial on a real device before X2 is called done.
- **Where shared links live.** The hub and `syntax share` need a place to store files. The answer comes from the repositories proposal (Alongside B), and until then a link to any public file works.
- **Loops inside a lesson piece.** The boot mark recovers from a frozen start. A piece that loops after start still freezes the tab until reload. Trial: whether running a piece's checking code in a worker is worth its cost.

## 7. What this plan rejects

- **A plain SDK with documentation.** It leaves the author to wire a build and find their own mistakes, which is exactly what M1 measured going wrong.
- **Data packs or JSON courses** (E1, E17). A course is code, which reads like filled-in data when it can.
- **Running extensions in iframes or workers for safety.** Security is not the goal (E2), and an iframe cannot change Syntax's screens (E5).
- **Module Federation.** It worked, but added 117 kB and 13 files to the host, and made the example 254 kB in 16 files against 2.8 kB in 2 (C6).
- **Patching core code at runtime** (E22), until the owner accepts it.
- **Building the MCP first** to have something to show (N35).
- **Any of the earlier systems** (E28). The `src/extensions/` runtime and `docs/extensions/V3-*` on `main` are evidence only.

## 8. Revision after the council and the owner's message (2026-12-07, evening)

A council of seven critics attacked this plan (private planning folder, `scratch/MU2/COUNCIL.md`). Then the owner added two things it had missed (dictated, here in meaning): mods must be easy to make work together, with official core mods that others build on, as in Minecraft; and a separate place, on its own subdomain, to see and manage work in progress, where an AI building a course through the MCP is watched as it works, the person can open and edit it, and an AI can upload because it acts for the person's account.

### 8.1 Accepted from the council

- **Safe mode** is read before any mod loads, from both `?safe=1` and `#/?safe`, kept for the tab, with a visible way out. The council found the plan's form did not match the trial and was not wired.
- **The boot mark is a stack**, plus a check 3 seconds after start. The trial's single key was cleared by a child effect before its parent ran, so a loop that started after mounting froze every reload.
- **`@scope` is not enough.** A `position: fixed` overlay from a mod still blocked the header in Chromium. Every mod's root gets `contain: layout`, the host offers a Portal for dialogs, and the opt-in global CSS mode is dropped.
- **Errors outside rendering** (event handlers, rejected promises) are caught on the page and traced to the mod where the stack allows. Notices use `sonner`, themed, top right, as the owner chose (E12).
- **Every place is versioned**, `<screen>.<part>@<major>`, and the list of places is generated from the code. The names in Layer 0 were examples, not the real list.
- **One conflict rule** covers replace, hide and wrap.
- **The kit's versions are separate keys** in the import map, `@syntax/kit/v1` and `@syntax/kit/v2`, so the promise to keep the previous major version can be kept. One key could not serve both.
- **The walker must catch more**: a hint or explanation whose numbers are not the worked-out ones, two right choices, an answer in the wrong form, a control the learner cannot reach. `pack` runs check and walk on the exact built file, so nothing unchecked is shared.
- **Lessons have fixed ids**, so a course update never loses a learner's progress.
- **Building code moves out of the browser.** `esbuild-wasm` and the Chromium-only folder picker are cut. The browser checks, walks and loads; building happens in the command and on the server behind Studio and the MCP. This replaces the Make page with Studio (8.3).
- **Three words, not six**: `defineExtension` (which holds a course), `defineLesson`, `definePiece`.
- **The Fast Refresh trial is dropped**; C6 already showed it breaks with bundled React libraries.

### 8.2 Mods that rely on mods

Minecraft's lesson: the mods people love most are built on shared library mods (Fabric API, Forge) that the community trusts and keeps compatible. Syntax does the same on purpose.

- **An extension can provide things to others.** `provide('syntax.math/slope', rule)` puts a rule, a piece or a service in a shared registry. Another extension asks with `require('syntax.math@^1')` and gets it, or a clear message saying what is missing. This is a registry at runtime, not new import map entries, because Firefox refuses those after startup.
- **Dependencies are declared once** in `defineExtension`, as `requires` and `recommends` (B1 P20). Installing one extension installs what it requires in the same action. Load order follows the dependencies. A cycle is refused with a message naming both.
- **Everything shared is named** `<extension>/<thing>`, so two extensions cannot collide. A course can still carry pieces only it needs (B1 E8); they are named under the course and leave with it.
- **Official mods.** The lesson pieces beyond the basics live in first-party extensions that Syntax maintains: `syntax.math` (the checked rules, graphs and marking), `syntax.draw` (the drawing workspace), and more as they are needed. They are ordinary extensions, built with the same kit, so they prove it works. Others build on them.
- **Compatibility is tested, not hoped for.** Every change to Syntax runs the tests of every official mod. The hub runs each listed extension against the current Syntax and its declared dependencies, and shows the result on its card. `syntax check` warns when an extension uses something another extension provides without declaring it.
- **Shared events** (`lesson.completed`, `course.opened`) let mods react to each other without knowing each other.

### 8.3 Studio: where things are made

The learner's site stays calm. Making happens in **Studio**, a second site on its own subdomain, signed in with the same account.

- **Drafts.** Every course or extension in progress, whether the person or an AI started it.
- **The live view.** While an AI builds through the MCP, Studio shows each step as it lands: a lesson appearing piece by piece, with motion, checks turning green, the walk replayed. The chat's answer carries one link, "Open in Studio".
- **Edit.** Open any lesson, change a step in a form for filled-in pieces or in code for the rest, and see it change.
- **Review.** The learner's view beside the worked answer key and the walk's replay (council 2.3).
- **Publish.** To the person's own Library, to a class link, or to the hub. Every version is kept and can be restored.
- **An AI acts for the person.** Connecting an AI is signing in to Syntax (the MCP's sign-in). Its uploads land in that person's Studio as drafts, and it may add them to the person's own Library. Sharing with a class or the hub takes the person's one click, because looking and sharing are the teacher's decisions (F12).
- **Studio needs storage**, which Syntax does not have yet: one small service for drafts, versions and shared files behind the account. It also settles section 6's open question about where shared links live. Its design is a council decision when X5 starts.

### 8.4 The exam

The first exam's 36 of 36 was our own exam, which the council called a ceiling, not proof. The check that counts is L1's outside exam: unseen teacher assignments, given to the same small model once with the kit and once without, both judged by script and by an agent that can see. X7 is that exam, and the real multi-lesson math course (B1 E24) is part of it.

### 8.5 Rejected from the council's list

Running UI mods in workers to survive loops (MU2 measured it 2.8 times slower and without real React), runtime patching, Module Federation or `es-module-shims` for versions, a security sandbox, and a drag-and-drop course builder in Studio's first version.
