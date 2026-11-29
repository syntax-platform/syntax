# Decisions

Each row is settled. Where a spec in `specs/` says otherwise, this file wins. New decisions are added here with the reason, never silently.

## Core decisions

| # | Decision | Why |
|---|---|---|
| 1 | The extension API package is **`@syntax/api`**: TypeScript types published to npm, implementation provided by the host at runtime. | Matches the Obsidian `obsidian` model: one implementation, no SDK-versus-host drift, live updates. "API" says what it is; "SDK" suggests tooling, which lives in `@syntax/cli`. |
| 2 | Entry point **`defineExtension((ctx) => { ... })`**; content helpers **`defineCourse`, `defineLesson`, `defineBlock`**. The word "mod" stays out of the API. | One product word ("extension"); the content helpers read like the content they define. |
| 3 | Extension id **`publisher.name`** (lowercase, two segments, for example `syntax.analytic-geometry`, `maya.storyboard`). Registry entries are **`<owner>:<name>`** where owner is the extension id, or `syntax` for core. Authors write local names; the host qualifies them. | VS Code style ids are readable and unique per publisher; Fabric style `owner:name` keeps registry entries from colliding; authors never type the long form for their own things. |
| 4 | Relations: **`requires`, `recommends`, `breaks`, `embeds`**. | Same words in manifest, errors, and UI. `conflicts` merges into `breaks`. |
| 5 | Manifest field for compatibility: **`"syntax": "^1.0.0"`** (the `@syntax/api` range). | One field, one meaning, short. |
| 6 | Error codes are **symbolic** (`DEP_MISSING`, `LESSON_EXPLANATION_MISSING`) in **one catalogue** shared by app, CLI, docs, and tests. | A small model can understand `DEP_MISSING` without a lookup; one catalogue keeps copy and codes in sync. |
| 7 | Code loads from **blob URLs** with a host map from URL to extension, plus source maps, so stack traces name the extension and the original file. | Keeps the single loader of design 01 while meeting design 08's attribution requirement. |
| 8 | Libraries: `@syntax/api` (types), `@syntax/ui` and `@syntax/ui/math` (components; keeps the owner's naming), `@syntax/sema`, `@syntax/draw` (original tldraw workspace), `@syntax/walkthrough` (original Video.js 10 + WinBox player), `@syntax/lesson` (course model, player, runner), `@syntax/blocks` with sub-libraries `/choice`, `/arrange`, `/input`, `/math`, `/media`. Dependencies point one way; nothing below `@syntax/lesson` imports the host API. Entry points ending in `/content`, `/logic`, `/testing` are bundled into extensions; everything else is host-provided. | "Block" is the product word, so the interactivity family is `@syntax/blocks` (replaces `@syntax/interactive`). Splitting math components from graded math blocks keeps the UI layer independent of the lesson model (design 06). |
| 11 | **One monorepo**: `syntax-platform/syntax` becomes a pnpm workspace (`app/`, `packages/*`, `storybook/`, `docs/`); `syntax-sdks` is archived. Original code moves by `git mv` from `eb8d860` with history, each move verified against the original side by side (pure-function outputs, recorded interaction traces, component and page screenshots in light, dark, desktop, mobile). | The libraries are part of the running app; the split caused tarball links, a stray `vendor/` folder, duplicate graph code, and half-finished work in two repos at once. Reverses the owner's earlier separate-repo choice, so it is listed as an owner question. |
| 9 | **The extension ladder** (research 10): use the lowest rung that works. (1) Add: registries and slots. (2) Observe: events. (3) Change a value or decision: typed hooks whose name fixes their kind. (4) Change existing UI: `ctx.ui.wrap(target, Component)` where the wrapper is a named React component receiving `Original`, and `ctx.ui.replace`. (5) Swap another owner's registry item: override. (6) Escape hatch: `ctx.internals.*`, tracked, labeled "no compatibility promise", never in templates or default skills. Drop the `props` patch and the auto-wrapping build plugin; patchable core components are explicit typed handles enforced by lint. Conflicts never throw: one deterministic winner, a report, and a user choice. | Syntax owns its core and can add typed extension points, so Mixin-style rewriting is unnecessary; Fabric, Harmony and Emacs all steer authors away from raw patching. Small models misuse rare and untyped APIs; rungs 1 to 3 are easy and hard to misuse with strict types. |
| 12 | **Reliability policy** (design 03): every failure becomes an `Incident`; one pure `decide()` returns `none`, `inline`, `stop`, `rollback` or `safe-mode`. Syntax stops an extension only when attribution is certain (its error boundary, a host call into it, a stack frame under its blob URLs, or a journal step). Boot journal: one `localStorage` key per page load plus a Web Lock, so tabs never overwrite each other and hidden-tab deaths never count. Safe Mode after two consecutive starts that die before settling with nobody to blame; a static recovery page in `index.html` covers Safe Mode itself failing. Health keyed by a host-computed content hash; the same build is never retried automatically after its second stop. Updates run on probation with the previous files kept; numbered, host-run, atomic data migrations; learner progress is host-owned and only moves forward. Orphaned files are garbage collected at start. | Acting only on certain attribution avoids blaming the wrong extension; per-load journal keys fix the multi-tab and mobile-discard flaws of a single shared record. |
| 13 | **Error codes:** one readable catalogue (`DEP_MISSING`, `LESSON_EXPLANATION_MISSING`), mapping 04's `S001` style and 05's `SX####` into it (design 03 section 9.3). **CLI JSON:** newline-delimited events with the result object as the last line. | One scheme for app, CLI, docs, tests and agents. |
| 14 | **Product structure** (design 07): five core places (Home, Library, Extensions, Settings, Profile); four phone tabs. One Extensions page (Community Hub merged): search, then Needs attention, Updates, Installed, Discover; one "Add from file or link" button; developer connection moves to Settings behind Developer mode. One detail page per extension (About, What it adds, Log); every toast's Inspect opens the Log. Original Home, Library and Profile screens restored by moving `eb8d860` code with screenshot parity. The lesson player is a written contract per answer state. | Merges the split the owner called a mess; restores the screens the owner built. |
| 10 | The CLI serves a local copy of Syntax for dev and test (`syntax dev`, `syntax test`). | No hosted site, no network, no loopback prompts; agents can test live. |

## Decisions from design 09 (AI authoring foundation)

| # | Decision | Why |
|---|---|---|
| 15 | **Two block tiers, one contract family.** Authors write `defineBlock` with about 10 fields: `props` (zod), `initial`, `grade` (using result helpers), `solution`, `describe`, plus `view.tsx` using React-style `state`/`setState`. Official blocks may add the fine-grained `actions` reducer from 04 for richer agent driving and replay. The runner needs only the author tier: start state is not correct, `grade(solution)` is correct, authored wrong answers give their authored feedback. | 09 measured 04's contract at about 21 members; small models need the short path. 04's reducer stays available where it pays off (official blocks, agent driving). |
| 16 | **Locked structure.** Host libraries own the shell, the lesson player, page layout, attempt policy, progress and sounds. A course project holds content: `syntax.json`, `src/course.ts`, `src/lessons/*.ts`, optional `src/blocks/<id>/{block.ts,view.tsx}`, optional `src/main.ts`, `public/`. Blocks register automatically from their folder. Recipes generate lessons (concept, practice, review, catch-up, mock). | Small models fill structure instead of inventing it. Everything else is still possible through `main.ts` and the extension API. |
| 17 | **Content shapes chosen to remove error classes:** `correct: true` lives on the option itself; math answers are written the way a learner types them. Typed page variables let blocks on one page drive each other (a slider moving a graph). | Each removes a mistake small models make constantly (mismatched ids, LaTeX-versus-typed answers). |
| 18 | **`syntax check` rule catalogue** with readable codes (`CONTENT_PROP_UNKNOWN`, `CODE_RAW_STORAGE`, `COPY_EM_DASH`, ...). Each error gives location, value found, a literal fix, and machine-applicable edits. `@ts-ignore` and `as any` are errors in course code. Tailored messages for the ten TypeScript errors small models hit most. The `FILE_FOREIGN_ASSET` rule proposed by 09 is dropped per the owner's decision to leave existing assets alone. | Fix-in-one-step is the target metric. |
| 19 | **Docs and skills:** the doc set, a full `AGENTS.md` in every project, 13 agent skills (each under 150 lines) shipped inside `@syntax/cli` so they always match the tools; a 27-row lessons-learned table from the session history, each row tied to an enforced rule. | Skills that ship with the tools never drift; every past mistake becomes a check. |
| 20 | **Small-model benchmark:** 24 tasks in four tiers, pass bars, fix-in-one-step rate per error code, and a fixed response order to failures (make the mistake impossible, then improve the error, then the template, then the docs). | Makes "small models succeed" measurable. |
| 21 | **Block versions** are derived from the library version a course was built against (instead of 04's bundled factories); **`zod` becomes a host module**. To be confirmed by the integration critique. | Fewer bundled pieces, one zod instance for schemas shared across extensions. |

## Decisions from critique c3 (small-model walkthrough)

| # | Decision | Why |
|---|---|---|
| 22 | **One versioned authoring contract is the single source.** Templates, `syntax add` snippets, CLI help, MCP tool inputs, docs examples and skills are generated from the same contract definitions; every docs example compiles in CI against the current host. | The walkthrough found conflicting API examples across designs; a small model copies whichever it sees first. |
| 23 | **`syntax blocks [id]`** (and the same MCP tool) answers one block at a time: exact import, props with ranges and defaults, one complete graded example for the installed version, grading tolerance. `syntax add problem --type <block>` scaffolds from it. Suggestions match intent ("pick one" suggests `choice`). | Small models fail on rare APIs; one precise answer beats a catalogue dump. |
| 24 | **Drag-answer template** (pointer, touch and keyboard sharing one placement function) ships with the CLI; the tier 2 runner performs one real interaction per block (an actual drag or click), confirms saved state, then grades it. | Without it, tests pass while dragging is broken. |
| 25 | **Repair-friendly diagnostics:** each error has one code, an exact location or insertion range, and a revision-checked literal fix when the fix preserves meaning. A grading failure reports the problem id, props, initial state, revealed state, grade result, and the source locations of `solution` and `grade`, plus the exact command to rerun it. No automatic semantic edits when more than one function could be wrong. | Target: fixed in one step. |
| 26 | **`syntax add screen <id> --open-command <id>`** generates the screen, the palette command and a smoke test that runs the command, asserts the screen id, and checks cleanup on disable. Plus a short `build-a-tool` skill. | The tool path must be as short as the course path. |
| 27 | **Benchmark tasks with independent answer keys:** the four walkthrough tasks (fractions course, pie block, three repairs, tool with screen and command) join the 09 benchmark; correctness is scored by fixtures independent of the author's own key; first pass, pass after one repair round, tool calls, tokens and visual quality are measured separately. The MCP route uses a project handle, bounded reads and revision-checked edits, verified from a browser agent with no shell. | Prevents "graded twice against the same wrong key" from counting as success. |

## Reliability hardening from critique c4 (requirements, mapped to stages)

Decision 28: **hangs are recovered by a fresh load, not survived live.** Extensions run in the page thread because full access is the top priority; a hung extension freezes the tab, and the next load starts with it paused (journal plus Safe Mode). Moving extension code to workers would cost the functionality the owner ranked first.

| Requirement | Stage |
|---|---|
| The recovery decision is made before any extension code, CSS or dev copy is imported; two consecutive unexplained visible deaths start paused with "Syntax stopped responding twice. Extensions are paused." Module evaluation and activation are bracketed separately in the journal. | S1, S2 |
| Activation generations with deadlines for import and activate; an expired generation cannot publish registrations or writes; host cleanup runs in a bounded path even if extension cleanup never settles; states "didn't finish loading" and "restart to finish turning off". | S2 |
| Core keeps early references to `fetch`, timers and journal writes so extension globals cannot break core calls; wrappers are tracked for attribution. | S2 |
| First install stages activation writes in a temporary view and commits them only after every required activation succeeds; on failure "Nothing was changed." | S2, S6 |
| The sealed navigation rail is re-probed on route changes and after global style changes; unknown ownership offers "Restart with extensions paused" without guessing. | S3 |
| Block state transitions are validated against the state schema and checked for serializability before they are accepted; on failure keep the last good state and show "This answer couldn't be saved" with Retry. | S5 |
| The host owns pending lesson saves: the latest snapshot is handed to the host before any route or revision disposal; saves serialize per course and lesson; a second tab forks or leases. | S5, S8 |
| A broken check never awards score or XP; if no valid checks remain the result is incomplete; a changed block resets its draft and dependent phase together with a one-time explanation. | S5 |
| The test runner enforces deadlines from outside the tested code (terminable Node process, browser under an external controller) and reports the exact phase of a hang. | S6 |
| Migration and revision switch commit in one transaction with a durable trial marker; an unfinished trial is resolved before either revision loads; the test kills the page at every transaction boundary. | S8 |
| Probation saves the first pre-image of every key written; rollback restores data and flips the record in one transaction; on quota failure "The previous version is ready. Free up space to finish restoring your saved work." with Retry and Export. | S8 |
| Downgrade never writes over newer data: open read-only with "This older version can't read your current saved work." | S8 |
| Learner data deletion only through the host's confirmation flow; extension scratch storage is separate from progress. | S8 |
| Cross-tab maintenance publishes a request with an id and deadline; on a missed deadline name the blocking course and offer "Close the other Syntax tab". | S8 |
| Media blob URLs are revoked only after every consumer releases them; a missing asset shows a reloadable placeholder. | S2, S5 |
| Repeated lifecycle tests flag untracked listeners, timers and React roots in author checks. | S6 |
| Bisect (later) must reproduce the failure before naming a culprit. | after S8 |

Decision 29: **one styling path.** `@syntax/cli` scopes extension CSS at build time with PostCSS (selectors under the extension's root attribute, namespaced keyframes, font families and custom properties), and the host orders layers so sealed core styles always win. Styles injected at runtime by extension code are flagged by lint. Resolves the conflict between 01 (runtime scoping) and 02 (build prefixing) in favor of the deterministic, testable build step.

## Cuts from critique c2 (simplicity), accepted unless noted

| # | Decision | What it removes |
|---|---|---|
| 30 | **The bar: building on Syntax should be as easy for an AI as building a React app is today.** That ease comes from a foundation that is consistent, well structured, typed, tested and documented, so models succeed by following its structure. (React is the owner's example of the bar, not a directive about which patterns to use.) Every author-facing concept must be consistent with the rest of the system and earn its place by preventing a real class of bugs. | Inconsistent or one-off concepts that models would guess wrong. |
| 31 | **API groups: 22, not 31.** `defineExtension`, `extension`, `signal`, `onDispose`, `courses`, `screens`, `blocks`, `commands` (shortcuts included), `ui` (slots, `wrap`, `replace`), `settings`, `notify`, `sound`, `sema`, `storage`, `progress`, `events`, `hooks`, `services`, `assets`, `dom`, `log`, `internals`. Theme readings and player customization live in the UI and lesson libraries. Deferred: public account facade, Documents registry, `experimental`, `api.has()`. | Nine API groups. |
| 32 | **One ordering rule:** a single numeric `order`, then dependency order, then extension id. No `before`/`after` constraints until a real pair cannot compose. Extension-owned events, slots and hooks are shared through typed service handles, not module augmentation. | A second topological sort at every extension point. |
| 33 | **Extensions cooperate through typed services only.** A required provider activates first; an optional service handle reports availability. No `ext:` imports between installed extensions, no `ctx.extension()`, no `onReady()`. | Three overlapping cooperation paths. |
| 34 | **CLI: 13 commands.** `create`, `dev`, `add` (`lesson`, `block`, `screen`, `extension`), `blocks` (from c3), `check`, `test`, `inspect` (including `--live` for the running host), `build`, `publish`. `dev` is one foreground command with a readiness event and clean shutdown. Deferred: dev daemon subcommands, `preview` (becomes `dev --package`), `upgrade`, `info`, `login`/`logout` (publish signs in when needed), `doctor` (its checks live in `check` and `inspect --live`), `logs`. | Twelve commands. |
| 35 | **Manifest: 15 fields.** `$schema`, `manifestVersion`, `id`, `name`, `version`, `kind`, `syntax`, `description`, `author`, `icon`, `cover`, `requires`, `recommends`, `breaks`, `embeds`. Licence, language and links go in the README and Hub listing; no free-form `custom`. | Five fields. |
| 36 | **Project layout trimmed.** No mandatory per-block story or CSS file; one block example drives tests and Storybook; one lesson convention (file or folder with the same import path); empty folders and `vite.config.ts` only when needed; README and CHANGELOG are the default listing sources. | Ten layout conventions. |
| 37 | **Runtime trims.** No configurable `entry`/`styles` names, no per-library compile versions, no author `devState`, no hosted loopback dev connection (the local `@syntax/app` serves dev). One internal registry implementation behind typed domain APIs. | Duplicate archive vocabulary and dev protocol. |
| 38 | **Reliability trims.** Bisect and Long Animation Frames hints deferred; no broad automatic restoration of raw global writes (tracked wrappers plus the sealed-UI probe instead; recovery from untracked damage is a clean restart). Transactional migrations, pre-images, probation and the per-session journal stay. | Heuristic repair code that cannot be made reliable. |
| 39 | **One copy and diagnostics path.** A code and its fix hint are defined once; each journey picks its copy and presentation through one shared presenter. One event store with views by extension and session; one log component and report formatter for Inspect, Settings and recovery. 03's per-session journal replaces 08's single-record sketch. | Duplicate catalogues, readers and journals. |
| 40 | **Product trims.** One Extensions screen: Installed (needing attention first, updates shown on the row) and Discover, one Add sheet, one detail and log page. Deferred: separate Updates list, volume slider, motion override, tour replay, Featured strip. | Second lists and new preference furniture. |
| 41 | **Monorepo in small steps.** Add the workspace around the current app and move only what the dependency layout needs; the wholesale `app/` rename and archiving `syntax-sdks` wait until parity is proven. | A big-bang move. |
| 42 | **Count real interactions.** The 20-interaction bar counts distinct learner interactions only; presets and static blocks count zero. Choice and multi-select share a tuned engine but stay distinct for authors; order, match and categorize share drag mechanics. | Inflated block counts. |
| 43 | **Vertical slice first** (roadmap below): prove the whole path end to end with one block before widening any layer. | Big-bang layers that only meet at the end. |

## Revisions and gaps from critique c1 (integration)

Revised decisions:

| # | Revision |
|---|---|
| 2 (revised) | **Object entry point:** `export default defineExtension({ activate(ctx) { ... }, data?: { version, migrations } })`. One mandatory `activate`; data migrations are an optional typed declaration the host runs before activation (decision 12). No second callback convention. |
| 4 (revised) | `conflicts` is dropped, not merged into `breaks`; `breaks` stays the only hard incompatibility. |
| 5 (revised) | During alpha the range follows the alpha versions: `"syntax": "^0.1.0"`; `^1.0.0` after the 1.0 release. |
| 44 | **Embedded extensions are reference-owned** (01 section 8.4): installed with the course that embeds them, kept while any installed course references them, removed when the last reference goes. |
| 45 | **Learner flow wording:** "Why?" availability, Reveal conditions and attempt counts come from the attempt policy, not a fixed "wrong twice". **Resume snapshots and completion records are separate stores:** completion is monotonic; resume snapshots carry page, part, props hash and block version, are validated on load, and are quarantined if malformed. |
| 46 | **One guarded invocation and boundary API** (`invokeExtension` with typed origin, phase and point) used by runtime, API and reliability; **one structured extension logger** `ctx.log.debug|info|warn|error(message, fields?)` with scalar fields; every emitted event returns an event id kept through folding, and one learner-facing outcome attaches to one incident id. |
| 47 | **Service edges are recorded** with ranges and provider generation; a mandatory startup service requires a declared `requires` edge; consumers are disposed and rebound when a provider changes. |
| 48 | **Versioned surface handles** are stamped at compile time; `@syntax/api/internals` is a registered host subpath; using an internal handle classifies the extension as using internals. |
| 49 | **Uninstall Undo** uses a compare-and-swap token valid for the toast window (10 seconds); the previous revision is retained 10 minutes as a cleanup policy. |
| 50 | **Optional `bugs` link** in `syntax.json` (normalized) so crash reports and detail pages can point authors' users to issue trackers. Manifest is 16 fields. |
| 51 | **One CLI argument scheme** for selecting lessons and problems (`--lesson <id> --problem <id>`), one exit-code matrix, and every docs example executable against it in CI. |
| 52 | **Codegen edits the canonical course outline** (`src/course.ts`) when adding lessons; other generators call the same one-object contribution APIs as hand-written code. |

Gaps, each assigned an owner design and a stage:

| Gap | Requirement | Stage |
|---|---|---|
| G1 Activation transaction | Activation gets an attempt id and scope; host-managed writes and contributions are buffered and committed atomically with install records; on throw, timeout or retry the attempt is disposed and buffered changes dropped; dependents restored. Arbitrary same-realm side effects are documented as not undoable. | S0.5, S2 |
| G2 Cross-tab locks | Shared locks only around version-dependent use; coordinated unload request to all tabs before exclusive ownership; lock order, deadlines, acknowledgement, release on page lifecycle; pending state shown in UI. | S8 |
| G3 Cutover from today | Map old DB stores, manifest ids, course and lesson ids, deep links, preference names and Clerk install references; migrate a seeded real profile twice and after interruption; keep unknown records for export; retire old readers only after. | S10 |
| G4 Node test input | A generated test index references bundled pure factories, block logic and inert view references; dependency logic resolved from pinned artifacts; package-only testing falls back to the browser contract. | S0.5, S6 |
| G5 Multi-part progress | Resume snapshots separate from completion (decision 45); whole-snapshot winner across tabs; trial-revision rollback rules for progress keyed under the trial. | S5, S8 |
| G6 Artifact identity | Same id and version with different hashes: explicit repair path; install provenance recorded; per-source update policies; catalog metadata validated against the downloaded manifest before commit. | S6 |
| G7 Offline boot | The shell and host modules get their own offline cache, versioned together; cold offline start after a prior visit is a product gate; static recovery boot when IndexedDB, locks or localStorage are unavailable. | S2, S8 |
| G8 Stale writers | Host-issued generation checks on managed writes; revision and deletion epochs broadcast to other tabs so a stale tab cannot restore deleted progress; a tool required by another extension cannot be turned off without explaining the dependent. | S8 |
| G9 Wrap behavior | Child-state preservation is promised only where a fixture proves it, otherwise remount is documented; detection of a wrapper that never renders `Original`; per-instance predicates and failure fallback; method patch contract with a required stable key. | S3 |
| G10 Inspection | One typed query for contributions, combined order, active replacements, compatibility and predicate facts, per extension and per point; shared by `syntax inspect`, the detail page Log and agents. | S3, S6 |
| G11 Resource contract | Asset access is async (`await ctx.assets.url(path)`) with preloaded handles for the entry chunk; consumers release URLs before revocation; source maps retained after code URLs are revoked. | S0.5, S2 |
| G12 Minimum-host check | `syntax check` validates the declared `syntax` range against the imports actually used; `syntax test --min-api` runs against the pinned minimum published host. | S6, S13 |
| G13 Authoring exercise | The reference authoring exercise (scaffold, add lesson and custom block, repair from a JSON diagnostic, inspect live, build, reinstall) runs from clean Windows and Linux checkouts against the packaged host; commands, first-try success, repair count and time recorded; snippets are executed documentation. | S0.5 gate, S11 |

The S0.5 slice writes these contracts down first (in `docs/v1/contracts/`) and implements them for one fixture before anything widens.

## Owner decisions

Decided: **drawing = keep the original system.** The original tldraw-based drawing workspace from `eb8d860` (`src/mpm2d/pen/`: `PenCanvasWorkspace`, `PenCornerHud`, `PenRadialMenu`, `MathPackageWorksheet`, `WorkspaceSplitter`, `penStudio.css`, and the split-view toggle logic in `GeoLessonPlayer.tsx`) moves into the package named `@syntax/draw` unchanged (move, don't rewrite) and is proven equal to the original; no engine swap (owner, Nov 29: "We already have the engine"). **The current rewrite in `syntax-sdks/packages/draw` (perfect-freehand engine built to a 15 KiB budget) is broken and worse than the original; it is deleted and never used as a starting point.** "Pen Studio" is only renamed. The tldraw licence terms are recorded in item 1 below as a note only; one monorepo adopted in small steps; `@syntax/blocks`; releases gated on cheap hosted small models with on-device models tracked; the tracked escape hatch is allowed and labeled.


1. **Drawing engine licence (tldraw).** The original drawing workspace uses tldraw 3.15.6. Its LICENSE file points to tldraw's current terms, which allow production use only with a licence key: a free hobby licence (non-commercial only, "made with tldraw" watermark must stay visible) or a paid commercial licence (price on request). There is no open-source licence, and anyone else who deploys Syntax needs their own key. In 3.15.6 the code still runs in production without a key but shows the watermark and pings tldraw's tracking URL; newer versions stop working without one. Options:
   - **A. Hobby licence now** (if Syntax stays non-commercial): keep the original exactly, accept the watermark. Simplest, but blocks any commercial future and forks.
   - **B. Commercial licence:** keep the original exactly, no watermark, ongoing cost, and forks still need their own.
   - **C. Keep the original drawing UX and tuning on an open engine** (perfect-freehand strokes, MIT; or Excalidraw, MIT) behind the same `DrawCanvas` boundary, verified against the original with the parity harness. More work, but fully open.
   - **Owner decision: keep the original tldraw system as it is.** Options B and C are not pursued.
2. **One monorepo** (reverses the earlier separate-repo choice). Lean: yes.
3. **`@syntax/blocks`** as the interactivity family name. Lean: yes.
4. **"Small model in the browser":** a model running on the student's own device, or a cheap hosted model called from the browser? Lean: gate releases on the cheap hosted model, track the on-device one.
5. **Tracked escape hatch** (`ctx.internals`, no compatibility promise, never in templates): allow? Lean: yes, labeled.

### Decided by the coordinator (owner may override)

| Question raised by a lead | Decision |
|---|---|
| A fresh install fails on its first start: undo it or keep it installed as stopped? (03) | Undo it and say why; the file or link can be retried. |
| Automatic Safe Mode after one or two failed starts? (03) | Two, as designed. |
| Guided search for a broken extension (bisect) now or later? (03, 10) | Later (after S8). |
| A core change breaks a community extension in CI: block or warn? (03, 10) | Block for official extensions, warn for community ones during alpha. |
| Mark core components patchable by hand, enforced by lint? (10) | Yes. |
| Run the ecosystem compatibility job on every core pull request? (10) | Yes once the Hub has extensions (S13). |
| Courses using internals on the Hub? (10) | Allowed, labeled. |
| Name of the merged place (07) | "Extensions". |
| Settings top tabs (07) | Back to Library, Settings, Extensions. |
| Tools with their own screen (07) | A small "Tools" row at the bottom of Library. |
| Profile activity charts (07) | Keep below "Your courses". |
| Official courses need zero lesson-quality warnings to publish (09) | Yes; community courses see warnings only. |
| Weekly benchmark size (09) | Start smaller (one run per task per model weekly), grow if costs allow. |

## Decisions made while building

Calls made during the stages, each with its reason. The owner may override any of them.

| # | Stage | Decision | Why |
|---|---|---|---|
| B1 | S0 | Golden outputs run on plain Node with esbuild bundling (`tests/parity/goldens.mjs`), not Vitest. | The modules compared are pure TypeScript and the original already bundles with esbuild (`scripts/verify-graphs.mjs`). Adding a test framework in S0 would change the tooling the gate is meant to hold still. Vitest can come with the first package that needs TSX tests. |
| B2 | S0 | The gate builds the original and serves the production build instead of the dev server. | On a cold start the dev server can reload the page while it prepares dependencies, which made traces differ between runs. A built bundle is also what learners actually load. |
| B3 | S0 | Behavior traces use a small clock of our own (`tests/parity/fixed-clock.js`) instead of Playwright's clock. | Playwright replays its clock setup in each page using the real time between `install` and `pauseAt`, so `performance.now()` starts at a random offset. Traces differed in about one run in three. With our clock, every run since has matched. |
| B4 | S0 | The component harness (tier 3 in spec 06 section 3.4) is built with the first moved package, not in S0. | It renders the original and the moved component side by side, and nothing has moved yet. S0 has the tiers that can run against the original alone: goldens, traces and page screenshots. |
| B5 | S0 | The docs site stays at `docs-site/` during the monorepo move and joins the workspace as a package. It moves when the docs are rebuilt (S11). | `docs/` holds the plan itself (`docs/v1`), which sessions and tools refer to by path. Spec 06's tree would move those notes to `docs/internal/` and mix them with the site's source, breaking every link for no gain in S0. |
| B6 | S0 | Test tooling (`playwright-core`, `pixelmatch`, `pngjs`, `esbuild`) is declared in the root `package.json`, which otherwise holds only scripts. | The tests live at the repository root and run against the app and the original side by side, so they belong to the workspace root rather than to `@syntax/app`. |
| B7 | S0 | A pixel-art Sema is built as its own package, `@syntax/pixel-sema`, with new README banners drawn from code. It is not shown in the app yet. | The owner asked for it. The original Sema still moves to `@syntax/sema` with parity first (S4). Switching the app to the pixel version is a visible change, so it gets its own pull request afterwards with before and after screenshots. |
| B8 | S0 | Workflows that can build an older commit (Dev deploy, PR preview, Beta, the release workflow) detect the layout of the commit they build: pnpm and `app/dist` when `pnpm-workspace.yaml` exists, otherwise npm and `dist`. The npm branch is removed in S10. | Dev, Beta and Stable deploy explicitly chosen commits, and the currently approved ones predate the move. Without this, re-releasing an approved commit would fail. A shared action file cannot do it, because older commits do not contain one. |
| B9 | S0 | The release version lives only in the root `package.json`; `@syntax/app` has none. | Release workflows read the root version in both layouts. Two version fields would drift. |
| B10 | S0 | The pixel-art Sema (owner request) is built on the original bloub engine from `eb8d860`, moved unchanged with history into `packages/sema`, ahead of the rest of the Sema move in S4. The `sema` golden suite must report zero mismatches for the moved copy (`--b-layout moved`). Nothing is built on the `syntax-sdks` copy of bloub. | The owner wants a live 3D pixel head driven by bloub. The original engine is the quality reference; the SDK copy is a degraded rewrite. Moving the pure engine early costs one proven move and avoids a second copy. |
| B11 | S0.5 | The gate's `npm create syntax@latest` runs against a local registry (Verdaccio) in CI. Publishing to the public npm registry waits for S13, which needs the owner to claim `create-syntax` and the `@syntax` scope on npm. | A local registry tests the exact command and package contents now. The npm names were free when checked on 2026-11-29, but only the owner can claim them. |
| B12 | S0.5 | The new runtime lives in `app/src/extensions/v1/` beside the old runtimes until S10. The old import map stays; the new loader uses stable host module URLs (`__host/react.js`, `__host/syntax-api.js`). | The app keeps working and deployable at every step. Stable names fix the index-named shim problem (spec 01 section 2.2). |
| B13 | S0.5 | Contracts are TypeScript and zod in `packages/api` and `packages/lesson`; `docs/v1/contracts/` points at them and never copies types. `@syntax/api` may import `@syntax/lesson` types, never the reverse; `@syntax/lesson` reports problems with plain code strings that the CLI turns into catalogued diagnostics. | One source (DECISIONS 22). The layer rule (DECISIONS 8) keeps `@syntax/lesson` free of the host API. |
