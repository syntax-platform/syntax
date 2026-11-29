> Detailed design spec. Where this file and docs/v1/DECISIONS.md differ, DECISIONS.md wins.

# 06. Libraries, repository architecture and migration

Design lead: libraries, repositories and migration for Syntax Extensions V1.
Status: proposal for critique. Date: 2026-11-29.
Ranking used for every trade-off: functionality, then reliability, then simplicity, then extensibility.

Scope: the official library map (names, entry points, contents, dependency direction), the "move, don't rewrite" inventory of the original code at `eb8d860`, where the code lives (repositories, folder tree, tooling, naming, releases), what to delete and keep in core, and the migration sequence with objective gates.

---

## 0. Decisions at a glance

1. **One monorepo for the app and every official library.** The existing `syntax-platform/syntax` repository becomes a pnpm workspace: `app/` (the website), `packages/*` (libraries, CLI, scaffolder), `storybook/`, `docs/`. `syntax-sdks` is archived. Reason in one sentence: Syntax hands its libraries to every course at runtime, so the libraries are part of the app, and splitting them across repositories only adds release steps and version skew (section 4).
2. **Seven libraries, one direction of dependency.** `@syntax/api` (host API types), `@syntax/ui` (generic components, with `@syntax/ui/math`), `@syntax/sema`, `@syntax/draw`, `@syntax/walkthrough`, `@syntax/lesson`, `@syntax/blocks` (the interactivity family, with sub-libraries per interaction kind). Lower layers never import higher ones; nothing below `@syntax/lesson` imports `@syntax/api`, so the visual libraries are plain React and run in Storybook and tests without a host.
3. **One naming rule for delivery.** Every `@syntax/*` entry point is provided live by the host, except entry points ending in `/content`, `/logic` or `/testing`, which are pure TypeScript and get bundled where they are used. A small model needs to learn one sentence.
4. **Move, don't rewrite, with proof.** Every library starts as the `eb8d860` file moved with `git` (history kept, similarity measured), course coupling removed in a separate commit, and parity proven by screenshots and behavior traces against the original running side by side. The SDK rewrites in `syntax-sdks` are not used as sources.
5. **The original drawing workspace is the default.** `@syntax/draw` is the original tldraw-based Pen workspace plus the split-view state that lived inside `GeoLessonPlayer.tsx`, exposed as a top-right toggle button that opens a resizable split view. Other placements are options, not replacements.
6. **The original walkthrough player is restored**, with Video.js 10 and WinBox, then its known bugs are fixed in separate, tested changes.
7. **One version for everything.** The app and all `@syntax/*` packages share one version number, published to npm from the monorepo on Stable (`latest`) and Beta (`beta`). Authors get types and Storybook-able code from npm; courses get the live code from the host.
8. **Official courses and tools stay in `syntax-official-extensions`** and are built exactly like community extensions, guarded by a compatibility job in the monorepo CI that runs their tests against every pull request.

---

## 1. Evidence

### 1.1 The original (commit `eb8d860`)

| Fact | Source |
|---|---|
| `src/mpm2d` holds the whole course system: player (`GeoLessonPlayer.tsx`, 1,901 lines), graph (`graph/`, 11 files), components (17 files), pen (8 files), walkthrough (7 files), mascot (17 files), checkmark (3 files), data (7 files), `mpm2dBrilliant.css` (3,578 lines). | `git ls-tree -r -l eb8d860 src/mpm2d` |
| The pen workspace is built on tldraw (`PenCanvasWorkspace.tsx` imports `tldraw` and `tldraw/tldraw.css`; `MathPackageWorksheet.tsx` uses `useEditor`). | `pen/PenCanvasWorkspace.tsx` imports |
| The split-view state that makes the pen feel right lives in the player, not in `pen/`: `penWanted`, `penFlipped`, `splitRatio`, `penFullscreen`, `splitterTension`, portrait below 860 px, stored under `mpm2d-pen-open-v1`, `mpm2d-pen-flipped-v1`, `mpm2d-pen-split-v1`. The canvas is lazy (`lazy(() => import('./pen/PenCanvasWorkspace'))`). | `GeoLessonPlayer.tsx:25-29, 329-372, 1804-1834` |
| Pen availability per page was guessed with a regex over prompt text. | `pageTypes.ts:224-254` (`isPenEnabledForPage`) |
| The walkthrough player uses Video.js 10 (`@videojs/react`, `@videojs/react/video`) inside a WinBox floating window, and reaches into course data (`CATCHUP_BY_ID`), the asset helper (`assetUrl`) and the graph. | `walkthrough/WalkthroughPlayer.tsx:16-23, 168, 451-453, 517, 714, 842` |
| `WinBoxWindow.tsx` reads app preferences directly (`loadPrefs` from `../storage`). | `components/WinBoxWindow.tsx` imports |
| Graph, MathText, Sema and the bloub engine depend only on React and their own folders. | imports of `graph/BrilliantGraph.tsx`, `components/MathText.tsx`, `mascot/Sema.tsx` |
| The checkmark gate existed but was switched off (`const checkmarkPluginOn = false`). | `GeoLessonPlayer.tsx:352` |
| The course stylesheet is organized by selector family: `br-*` 158 rules (`br-plan` 41, `br-choice` 34, `br-worked` 27, `br-math` 15, `br-ms` 11), `fm-*` 78 (formula sheet), `lesson-*` 76, `geo-*` 42, `bg-*` 25 (graph), `workspace-*` 20 (splitter), `winbox` 7, `pen` 7; 49 dark-theme rules. | `grep` over `mpm2dBrilliant.css` |
| A graph verification script existed. | `eb8d860:scripts/verify-graphs.mjs` |
| 19 sound files and the sound vocabulary existed; later work removed 16 lesson sounds from core. | `eb8d860:public/assets/sounds/`, `src/services/lessonSounds.ts`; commit `ab3c3a7` |
| The Brilliant-style Home and Library lived in `src/courses/` (`HomePage.tsx`, `CourseCard.tsx`, `CourseCarousel.tsx`, `HomeLeagueArt.tsx`, `CourseOutline.tsx`, `courses.css`). | `git ls-tree eb8d860 src/courses` |
| Original dependencies to carry over: `tldraw ^3.15.6`, `@videojs/react ^10.6.0`, `winbox ^0.2.82`, `@base-ui/react 1.9.0`, `framer-motion 12.43.0`, `@rive-app/webgl2 2.43.0`. | `eb8d860:package.json` |

### 1.2 The rewrites (`syntax-sdks`, commit `ec82f2a` plus uncommitted changes)

Measured with `diff` against the `eb8d860` files (line endings normalized).

| Rewrite | Measurement | What it means |
|---|---|---|
| Graph (`packages/ui/src/math/graph`) | `BrilliantGraph.tsx` 242 changed lines of 468; `useHandlePhysics.ts` 375 changed of 288 (grew to 401); `labelLayout.ts` 160; `math.ts` 204; layers 111 to 204 each | The tuned graph was rewritten, not moved. Example: telophase viscous damping became opt-in (original: always on for 380 ms); new `GraphSurface` modes and class names. |
| `mathParser.ts` | 741 changed lines, 645 grew to 1,008 | Grading behavior can differ from the original course. |
| `MathText`, `MathInput` | 125 to 209, 166 to 295 lines | Rewritten. |
| `BrilliantPlanBuilder` (773) | Replaced by `core/SequenceBuilder.tsx` (967) | Drag tuning not preserved by construction. |
| `BrilliantChoice` | Replaced by `core/ChoiceGroup.tsx` on Base UI `RadioGroup` | Different markup and keyboard model. |
| Walkthrough | 1,440 changed lines in an 870-line file; Video.js replaced by a hand-written `useVideoPlayback` over `<video>`; WinBox replaced by a Base UI dialog | The owner asked why the libraries were removed; known bugs remain (time, speed and play state across theme changes; return from text fallback). |
| Draw | tldraw replaced by a custom `perfect-freehand` engine (`engine/DrawEngine.ts` and friends) sized to a 15 KiB gzip target (`scripts/measure-draw.mjs`) | Owner: "completely wrong and completely broken compared to the original", "doesn't look as good". |
| Styles | `ui/styles.css` 479 lines plus `math/styles.css` 550 against the original 3,578 | The tuned design was dropped. |
| Sema | 134 changed lines in `Sema.tsx`; core now re-exports Sema from `@syntax/ui` (`src/mascot/Sema.tsx`) | Core's mascot depends on a rewritten copy in another repository. |

### 1.3 The v3 course (`the v3 course release branch:/plugins/analytic-geometry-mpm2d`)

- Carries its own copy of the original graph (`src/mpm2d/graph/*`, identical line counts to `eb8d860`) while the SDK ships the rewritten graph: two graphs.
- Replaces `mpm2dBrilliant.css` with `src/course.css` (107 lines).
- Depends on GitHub release tarballs: `"@syntax/ui": "https://github.com/syntax-platform/syntax-sdks/releases/download/v0.3.0/syntax-ui-0.1.0.tgz"` and four more (`package.json`).

### 1.4 Current core (`syntax`, branch `feat/v15-release-rehearsal`)

- Three runtimes: `src/extensions/plugos` (1,127 lines), `native` (2,145), `mods` (857); 8,391 lines in `src/extensions` in total.
- Dev-only and duplicate UI: `src/ui/NativeDevExtensions.tsx` (544 lines), `ModsPanel.tsx` and `.css`, `ModLibrary.tsx`, `ModScreenPage.tsx`, `src/ui/sdk/`.
- Approval lists: `native/devPolicy.ts` (`approvedNativeDevPins`, error `PACKAGE_UNAPPROVED` "This package is not approved for this Syntax build.").
- Service worker file system: `public/mod-sw.js`.
- The app depends on three tarball URLs (`package.json`) and an untracked `vendor/syntax-sdks/*.tgz` folder sits in the checkout. Both repositories currently have uncommitted changes for the same feature (6 files in `syntax`, 12 in `syntax-sdks`). This is the cost of the split, visible today.
- Workflows that work and stay: `ci.yml`, `dev-deploy.yml`, `beta-release.yml`, `release.yml`, `pr-preview.yml`.

### 1.5 Reference projects (read for this design)

- **Khan Academy Perseus** (`github.com/Khan/perseus`, read via the GitHub API): a pnpm monorepo (`pnpm-workspace.yaml`, `packageManager: pnpm@...` in `package.json`) whose `packages/` are split by concern: `perseus-core`, `perseus-score`, `perseus`, `perseus-editor`, `perseus-linter`, `math-input`, `kmath`, `keypad-context`, `perseus-utils`, `simple-markdown`, `pure-markdown`. One Storybook at the root (`.storybook/`), one `AGENTS.md` at the root, pnpm catalogs for shared dependency versions, and Changesets (`.changeset/config.json`) for independent package versions. Perseus publishes independent versions because its consumer, Khan Academy's frontend, is a different repository that upgrades on its own schedule.
- **obsidian-api** (`github.com/obsidianmd/obsidian-api`): the repository holds only `obsidian.d.ts`, `canvas.d.ts`, `publish.d.ts` and a `package.json` with `"main": ""` and `"types": "obsidian.d.ts"`. The implementation ships inside the app. The types live in a separate repository because Obsidian's app is closed source; ours is open, so our types can be generated from the implementation in the same repository.

What we copy: Perseus's split by concern (its `math-input` and `kmath` packages are the model for `@syntax/ui/math`), its single root Storybook and root agent guide, pnpm with catalogs. What we do not copy: independent versions and Changesets, because our consumer is the app itself at runtime, not a separate repository. From Obsidian we copy "the API package is types; the host supplies the code".

---

## 2. The library map

### 2.1 Layers

```
                           host dependencies (one copy, provided by the app)
            react, react-dom, @base-ui/react, framer-motion, sonner
                                     ^
  L1 visual   @syntax/ui  <---  @syntax/ui/math (+ /logic)
                 ^    ^              ^      ^
  L2 kits     @syntax/sema   @syntax/draw   |
                 ^    ^         ^           |
              @syntax/walkthrough ----------+
                                     ^
  L3 lessons  @syntax/api (types)  @syntax/lesson (+ /content, /testing)
                                     ^      (lazy: @syntax/draw, @syntax/walkthrough)
  L4 blocks   @syntax/blocks (+ /choice /arrange /input /math /media /content /logic)
                                     ^
  App         app/ (implements @syntax/api, registers syntax:* blocks, serves every
              library as a host module)
```

Rules (enforced by `scripts/check-layers.mjs`, section 4.5):

- An arrow means "may import". Nothing imports upward. No cycles.
- **Below L3, no `@syntax/api`.** `@syntax/ui`, `@syntax/sema`, `@syntax/draw` and `@syntax/walkthrough` take plain props and callbacks (`onSound`, `storageKey`, `resolveUrl`). They render in Storybook, in tests and in any React app.
- `@syntax/lesson` imports `@syntax/draw` and `@syntax/walkthrough` only with dynamic `import()`, so a course that never opens the drawing pays nothing.
- The app may import every package. Packages never import from `app/`.

### 2.2 Packages and entry points

Delivery: **host** = provided live by Syntax at runtime (externalized by the CLI build, one shim chunk per specifier, see 01 section 5); **bundled** = pure TypeScript compiled into whatever imports it; **tool** = npm tool, never loaded into Syntax.

| Specifier | Delivery | Contents | May import |
|---|---|---|---|
| `@syntax/api` | host (implementation in `app/src/extensions/api/`); npm package is types plus a stub that throws "This module only runs inside Syntax." | `defineExtension`, `ModContext` and every type from 02, the sound vocabulary type, error codes | `react` types |
| `@syntax/ui` | host | `tokens.css` (colors, radii, type scale, light and dark), `Button`, `IconButton`, `Card`, `Segmented`, `Toggle`, `Tabs`, `Dialog`, `Popover`, `Menu`, `Tooltip`, `Badge`, `Kbd`, `ProgressBar`, `ProgressRing`, `Spinner`, `EmptyState`, `toast` (the host's Sonner), `useTheme`, `usePrefersReducedMotion`, `EvaluationState` type | react, react-dom, @base-ui/react, framer-motion, sonner |
| `@syntax/ui/math` | host | `Graph` and its layers (moved `BrilliantGraph`), `MathText`, `Frac`, `Sqrt`, `MathInput` (the field, not the graded block), `GeoScene` and related types | `@syntax/ui`, `@syntax/ui/math/logic`, katex |
| `@syntax/ui/math/logic` | bundled | `parseMath`, `formatMathPreview`, `gradeAnswer` and `StepAnswerSpec` (moved `mathParser.ts`), geometry helpers (moved `graph/math.ts`), `GeoScene` types | nothing |
| `@syntax/sema` | host | `Sema`, `SEMA_EXPRESSIONS`, `SEMA_SHAPES`, `SEMA_TAILS`, the bloub engine and `semaEngine` | react, `@syntax/ui` (tokens) |
| `@syntax/draw` | host, lazy | `DrawToggle` (top-right button), `DrawSplit` (split layout, splitter, flip, fullscreen, portrait stacking), `useDrawSplit` (the state moved out of the player), `DrawCanvas` (tldraw), `DrawHud`, `DrawRadialMenu`, `DrawWorksheet` and templates | `@syntax/ui`, `@syntax/ui/math`, tldraw |
| `@syntax/walkthrough` | host, lazy | `WalkthroughPlayer` (Video.js 10), `FloatingWindow` (WinBox), `SemaStage` (moved `SemaStageRuntime`), track and manifest types, `loadWalkthroughManifest` | `@syntax/ui`, `@syntax/ui/math`, `@syntax/sema`, @videojs/react, winbox |
| `@syntax/lesson` | host | Per 04: course model, `defineCourse`, `defineUnit`, `defineLesson`, `defineBlock`, `defineBlockLogic`, `useLessonRuntime`, `LessonPlayer` and its parts (`LessonFooter`, `LessonNav`, `CheckGate`, `ExplanationModal`, `HintsPanel`, `StepLedger`, `LessonComplete`, `CoursePath`), the player driver | `@syntax/api`, `@syntax/ui`, `@syntax/sema`; lazy `@syntax/draw`, `@syntax/walkthrough` |
| `@syntax/lesson/content` | bundled | `page`, `problem`, `lesson`, `custom` factories and types (04 section 2) | nothing |
| `@syntax/lesson/testing` | bundled (Node) | Tier 1 runner core (04 section 8) | `/content`, `@syntax/blocks/logic` |
| `@syntax/blocks` | host | Basic family: `text`, `image`, `concept-box`, `table`, `worked`, `plan`, `steps-figure`, `slider` (views and registration) | `@syntax/lesson`, `@syntax/ui`, `@syntax/blocks/logic` |
| `@syntax/blocks/choice` | host | `choice`, `multi-choice`; the `ChoiceList` component | same as above |
| `@syntax/blocks/arrange` | host | `order`, `match`, `categorize`, `tile-slots`; one shared drag engine (moved from `BrilliantPlanBuilder`); the `OrderBuilder` component | same |
| `@syntax/blocks/input` | host | `text-input`, `fill-blanks`, `table-input`, `free-response` | same |
| `@syntax/blocks/math` | host, lazy | `math-input`, `graph`, `explore-graph`, `plot`, `number-line`, `expression-builder` | same plus `@syntax/ui/math` |
| `@syntax/blocks/media` | host, lazy | `video` | same plus `@syntax/walkthrough` |
| `@syntax/blocks/content` | bundled | One factory per official block: `choice()`, `order()`, `graph()`, `mathInput()`... stamping `{ block, v }` (04 section 5.6) | `@syntax/lesson/content` |
| `@syntax/blocks/logic` | bundled | Pure logic half of every official block (schemas, reducers, grading, solutions, scene descriptions) | `@syntax/ui/math/logic`, zod |
| `@syntax/cli` | tool | The `syntax` binary (05) | |
| `create-syntax` | tool | `npm create syntax@latest` and the templates (05) | |
| `@syntax/app` | tool | The built app in local mode, served by the CLI (05) | |

Block ids and namespaces (`syntax:choice`, `math:graph`...) are owned by 04 and do not depend on these paths.

What an author or a small model writes in a lesson file:

```ts
import { defineLesson } from '@syntax/lesson'
import { page, problem } from '@syntax/lesson/content'
import { text, choice, graph } from '@syntax/blocks/content'
```

The first import is host-provided; the other two are bundled. They never import block views unless they compose them in custom code, for example `import { Graph } from '@syntax/ui/math'` inside a custom block.

### 2.3 Why these splits

- **`@syntax/ui/math` stays a subpath of `@syntax/ui`.** The owner's latest naming (owner message 230: "syntax/UI and then syntax/UI/math"). It is still a separate host module chunk, so courses without math never load KaTeX or the graph (the owner's earlier answer: non-math courses stay fast). The graded math blocks are not in `@syntax/ui/math`, because a graded block depends on `@syntax/lesson`, and the generic UI layer must not. 04 proposed a combined math package holding both components and blocks; that creates a dependency from a UI kit onto the lesson model. Splitting components (`@syntax/ui/math`) from blocks (`@syntax/blocks/math`) keeps one direction.
- **`@syntax/blocks`, not `@syntax/blocks`.** Every sibling design calls the unit a block (`syntax:block` registry, `defineBlock`, `syntax add block`), and the family includes non-interactive content (text, image, table). Matching the package name to the concept removes a translation step for authors and models. Rejected: `@syntax/blocks` (inaccurate for text and image), `@syntax/widgets` (Perseus's word, collides with nothing but adds a third term).
- **Sub-libraries follow common interaction kinds** (04 section 7): multiple choice maps to `/choice`; ordering, matching and tiles map to `/arrange`, which shares one drag engine; math input, diagrams, function graphs and expression builders map to `/math`; video maps to `/media`; short answers and blanks map to `/input`. Each sub-library is one lazy chunk, so the host loads only the families a page uses.
- **`@syntax/sema` is its own package**, not a part of `@syntax/ui`. Sema is core to Syntax (owner message 222), is used by the player, the walkthrough and the app header, and carries its own license file (`LICENSE.bloub` in the current `@syntax/ui` package). `TopBarSema.tsx` stays in the app because it is header chrome.
- **`@syntax/walkthrough`, not `@syntax/video`.** The package is a narrated worked-example player with a synchronized Sema track and graph beats, not a generic video element.
- **`@syntax/api`, not `@syntax/api`.** Types only, implemented by the host, like `obsidian`. 01 and 05 already use `@syntax/api`; 02 uses `@syntax/api` and should rename. Rejected: keeping `@syntax/api` ("SDK" suggests the whole toolkit and suggests it contains runtime code, which was the v3 bridge mistake).
- **No `@syntax/ui/code`, no Formula Playbook** (brief section 2). The formula sheet code (`FormulaSheetModal.tsx`, `fm-*` CSS) stays in the MPM2D course.

### 2.4 Package rules

- **Public names never say Brilliant.** Exports are renamed when a file moves (`BrilliantGraph` to `Graph`, `BrilliantChoice` to `ChoiceList`, `BrilliantMathInput` to `MathInput`, `BrilliantPlanBuilder` to `OrderBuilder`, `BrilliantWorkedCard` to `WorkedCard`, `GeoExplanationModal` to `ExplanationModal`, `GeoCompletion` to `LessonComplete`, `DivergingLevelPath` to `CoursePath`, `PenCanvasWorkspace` to `DrawCanvas`, `WorkspaceSplitter` to `DrawSplit`, `PenCornerHud` to `DrawHud`, `PenRadialMenu` to `DrawRadialMenu`, `WinBoxWindow` to `FloatingWindow`). Brilliant is a trademark and the owner wants our own components.
- **CSS class names do not change during the move.** `br-*`, `bg-*`, `lesson-*` stay until parity is proven; renaming to a package prefix (`sx-`) is a later, separate, screenshot-gated change.
- **Each package ships one stylesheet**, imported by its entry, so the host shim loads it once with the module (01 section 5.1). Theme comes from the app's existing theme attribute on the document root; packages read tokens, never hard-coded colors (new code) and keep their original rules (moved code).
- **Public API changes are visible.** API Extractor writes `packages/<name>/api/<entry>.api.md`; CI fails when the exported surface changes without the file being updated, so every change to what extensions can import shows up in the pull request diff.
- **No artificial size budgets.** Heavy dependencies (tldraw, Video.js, KaTeX) are acceptable and kept behind lazy host modules.

---

## 3. Move, don't rewrite

### 3.1 How a move is done

Every library file goes through the same four commits, each its own pull request when large:

1. **Move.** `git checkout eb8d860 -- src/mpm2d/graph` then `git mv` into the package. File renames to the naming convention happen here, with content untouched, so `git diff -M --stat` reports `R100`. History and blame survive because `eb8d860` is in this repository's history (a strong reason for the monorepo).
2. **Decouple.** Replace course imports with props or package imports, the minimum needed to compile. Gate: `git diff -M50% --stat eb8d860 -- <files>` shows each moved file at similarity 90% or higher, except files listed in the table below as decomposed.
3. **Prove.** Parity tests from section 3.4 pass.
4. **Improve.** Only now: renames of CSS classes, bug fixes, generalization. Each improvement is its own pull request whose screenshot changes are reviewed and accepted as the new baseline.

A pull request either moves or changes behavior, never both. The PR template has a checkbox for it and `scripts/check-move.mjs` fails a PR labeled `move` whose similarity drops below the gate.

### 3.2 Inventory

Coupling column lists what must be cut for the code to be generic. Verification column: "Shots" means parity screenshots in light, dark, desktop 1440x900 and mobile 390x844 (section 3.4); "C" is the component harness, "P" is page parity in the real app.

| Original module (`eb8d860:src/mpm2d/...`) | Destination | Course coupling to remove | What the rewrite broke | Verification |
|---|---|---|---|---|
| `graph/` (`BrilliantGraph.tsx`, `layers/*`, `labelLayout.ts`, `telophase.ts`, `tokens.ts`, `useHandlePhysics.ts`, `index.ts`) | `packages/ui/src/math/graph/` (`@syntax/ui/math`) | `GeoScene` imported from `../types` (moves with it); nothing else | Rewritten: 1,000+ changed lines; telophase damping made opt-in; new surface modes; v3 course kept a second copy | C shots for every `GeoScene` in `data/*.ts` in display and interactive mode; golden test: `labelLayout` output identical to the original for every scene; physics trace: the same scripted drag yields identical handle positions per frame (fixed clock); port `eb8d860:scripts/verify-graphs.mjs` |
| `graph/math.ts`, `types.ts` (scene types) | `packages/ui/src/math/logic/` (`@syntax/ui/math/logic`) | `types.ts` also holds `PlanBlock`, `ValidPlan`: those move to `@syntax/blocks/logic` | `math.ts` 204 changed lines | Golden test over every scene: computed intersections, slopes, distances identical |
| `mathParser.ts` | `@syntax/ui/math/logic` (`math-parser.ts`) | none | 741 changed lines | Differential test: for each of the 37 `math-input` pages, the correct answer, every `commonMistakes` entry, 20 format errors and 1,000 generated strings grade identically with the original and the moved parser |
| `components/MathText.tsx` | `@syntax/ui/math` | none | 125 to 209 lines | C shots of every prompt containing fractions or roots |
| `components/BrilliantMathInput.tsx` | Field: `@syntax/ui/math` `MathInput`. Block: `@syntax/blocks/math` `math-input` | `ChoiceEvaluation` type from `BrilliantChoice` becomes `EvaluationState` in `@syntax/ui` | 166 to 295 lines | C shots per state (empty, typing with ghost preview, correct, incorrect, format error); keyboard test |
| `components/BrilliantChoice.tsx` | `@syntax/blocks/choice` (`ChoiceList`, blocks `choice`, `multi-choice`) | none (already controlled) | Replaced by a Base UI radio group | C shots per state (idle, selected, correct, incorrect, retry, revealed); number keys 1 to 9 select; multi-select keeps selection on retry |
| `components/BrilliantPlanBuilder.tsx` | `@syntax/blocks/arrange` (drag engine, `OrderBuilder`, block `order`) | `PlanBlock`, `ValidPlan` types; `evaluatePlanOrder` (`GeoLessonPlayer.tsx:150-196`) moves into the block logic | Replaced by `SequenceBuilder` (967 lines) | C shots; pointer-script test with mouse and touch emulation produces the same drop order and the same feedback text as the original |
| `components/BrilliantWorkedCard.tsx` | `@syntax/blocks` (`WorkedCard`, block `worked`) | none | Replaced by `WorkedSteps` | C shots of all 16 worked pages, each step |
| `components/GeoExplanationModal.tsx` | `@syntax/lesson` (`ExplanationModal`) | Renders `BrilliantGraph` directly; after 04 the steps are block nodes rendered through the registry | Replaced by a Base UI dialog | P shots of the modal for 5 explanations, each step |
| `components/GeoCompletion.tsx`, plus `src/lessons/LessonCompletion.tsx`, `CompletionFrame.tsx`, `useCompletionAnimation.ts`, `LessonXp*.tsx`, `completion.css`, `lesson-xp.css` | `@syntax/lesson` (`LessonComplete`) | Rive color field (`completionRiveColor`) becomes a course theme field | Not carried into the SDK | P shots of completion; animation trace with fixed clock |
| `components/DivergingLevelPath.tsx`, `divergingPath.css` (2,290 lines) | `@syntax/lesson` (`CoursePath`) | `GeoLesson`, `CatchupLesson` types become the 04 course outline | Replaced by `core/CoursePath.tsx` (11 KB, without the original stylesheet) | P shots of the course home against `designs/07-shots/base-course_mpm2d-analytic-geometry-{d,m}.png` and fresh captures in light |
| `checkmark/` (`CheckmarkGate.tsx`, `checkmarkGesture.ts`, `checkmark.css`) | `@syntax/lesson` (`CheckGate`), off by default as in the original | none | Not carried | C shots; gesture trace test |
| `GeoLessonPlayer.tsx` (1,901 lines) | Decomposed (04 section 6): runtime and parts into `@syntax/lesson`; page-kind handlers into block logic; split-view state (`:25-29, 329-372, 1790-1850`) into `@syntax/draw` (`useDrawSplit`, `DrawSplit`) | `usePluginActive(...)` flags, `getWalkthroughForPage`, `CATCHUP_*`, `loadBoolPref` keys `mpm2d-pen-*`, the page-kind `switch` in every handler | v3 course kept a copy plus a 433-line `LessonPlayer.tsx`; SDK `LessonShell.tsx` is a new generic shell | The only decomposed module, so the strongest gate: P shots of every page of every MPM2D lesson in every phase (unanswered, retry, final incorrect, correct, explanation open), plus scripted flows comparing attempt counts, "Why?" availability after 2 attempts, resume by page id, and the completion report `(lessonId, correctChecks, totalChecks, missedCheckIds)` |
| `pageTypes.ts` | Replaced by the 04 course model in `@syntax/lesson`; the MPM2D course converts its data with a script | `isPenEnabledForPage` regex deleted; pages declare drawing explicitly (04) | v3 kept it | Converter gate: every original page has exactly one converted page; counts per kind match (37, 18, 16, 12, 9, 8, 7, 1) |
| `pen/` (`PenCanvasWorkspace.tsx`, `PenCornerHud.tsx`, `PenRadialMenu.tsx`, `WorkspaceSplitter.tsx`, `MathPackageWorksheet.tsx`, `worksheetModel.ts`, `penTemplates.ts`, `penStudio.css`) | `@syntax/draw` | `LessonSound` type becomes an `onSound(name)` prop with draw's own sound names; `MathText` from `@syntax/ui/math`; `buildWorksheetSpec(lesson, page, ...)` becomes a generic `worksheet` prop the player fills; storage keys become a `storageKey` prop (default `syntax-draw`, the course player passes its own) | Replaced by a custom engine to hit 15 KiB; tldraw removed; split behavior changed; owner: broken and worse looking | C and P shots: closed with toggle, open split, flipped, fullscreen, portrait under 860 px; behavior: toggle state persists across reloads, splitter tension snaps to close and fullscreen, strokes survive page changes, undo and redo, PNG export, radial menu opens on long press |
| `walkthrough/` (`WalkthroughPlayer.tsx`, `SemaStageRuntime.tsx`, `semaTrackTypes.ts`, `videoTypes.ts`, `videoManifest.ts`, `walkthrough.css`) and `components/WinBoxWindow.tsx`, `winboxTheme.css` | `@syntax/walkthrough` | `CATCHUP_BY_ID` rescue lookup becomes a `rescue?: { title: string; onOpen(): void }` prop; `assetUrl` becomes a `resolveUrl` prop; `loadPrefs` becomes props; `walkthroughData.ts` stays in the course | Video.js and WinBox removed; 1,440 changed lines | C shots (window open, transcript, text fallback); behavior: play to 5 s, set 1.5x, switch theme: time within 0.25 s, rate 1.5, still playing; text fallback and back resumes; window drag, resize, minimize |
| `mascot/` (`Sema.tsx`, `semaEngine.ts`, `bloub/*`, `sema.css`) | `@syntax/sema`; `TopBarSema.tsx` to `app/src/mascot/` | none | Copied into `@syntax/ui` with 134 changed lines; core re-exports it | C frame shots for every expression, shape and tail at fixed times (fixed clock and seed); engine trace: identical path data per frame |
| `explorations/CompactExploration.tsx` | Generic draggable-point scaffolding to `@syntax/blocks/math` (`explore-graph`); the eight explorations stay in the course as custom blocks (04 section 7) | `ExplorationKind` switch | Not carried | P shots of the 12 explore pages; drag trace |
| `components/FormulaSheetModal.tsx`, `fm-*` CSS | Stays in the MPM2D course (Formula Playbook is deferred) | none | | P shots unchanged |
| `components/SyntaxSettingsModal.tsx`, `SyntaxHistoryModal.tsx`, `historyStore.ts` | Not moved: the app's Settings page owns settings; history is not in V1 scope | | | none |
| `components/OnboardingModal.tsx`, `onboarding.css` | Stays in the course (course welcome) | | | P shots |
| `CourseShell.tsx` (re-export), `GeoCanvas.tsx` (alias), `assetUrl.ts`, `storage.ts` | Deleted; replaced by `@syntax/api` assets and storage | | | Compile |
| `data/*.ts` | MPM2D course in `syntax-official-extensions`, converted by `scripts/convert-mpm2d.ts` | | | Converter gate above |
| `mpm2dBrilliant.css` (3,578 lines) | Split by selector family: `br-choice`, `br-radio` to `/choice`; `br-plan` to `/arrange`; `br-worked`, `br-read`, `br-stepper` to `@syntax/blocks`; `br-math`, `br-inline` to `/math`; `bg-*` to `@syntax/ui/math`; `br-ms`, `lesson-*` to `@syntax/lesson`; `workspace-*`, `pen-*` to `@syntax/draw`; `winbox` to `@syntax/walkthrough`; `geo-*`, `fm-*`, `mpm2d-*` to the course | Rules that select across families (for example `.lesson-workspace .br-choice`) stay with the outer family | Dropped by v3 | `scripts/css-coverage.mjs`: every original rule appears exactly once across the destinations (normalized text match); then P shots |
| `src/services/lessonSounds.ts`, `public/assets/sounds/*` (19 files) | `app/src/core/sound.ts` and app assets; the vocabulary type in `@syntax/api` | | 16 sounds removed in `ab3c3a7` | Restore all 19; unit test that every vocabulary name has a file |
| `src/lessons/LessonControls.tsx` (`LessonFooter`, `LessonNavigation`) | `@syntax/lesson` | Thinking in Code types | | C shots |
| Other `src/lessons/*`, `src/interactives/*` (Thinking in Code) | `thinking-in-code` extension in `syntax-official-extensions`, not a library | | | That extension's own tests |
| `src/courses/*` (Home and Library Brilliant look) | `app/` (restored, section 5.2), not a library | Hardcoded catalog becomes installed courses | Replaced by generic dashboard cards | P shots against `designs/07-shots/base-home-{d,m}.png` |
| `src/settings/Controls.tsx` and the control rules in the app stylesheet | Sources for `@syntax/ui` generic components, together with the current app's tuned controls (`src/ui/Controls.tsx`, `syntaxPlatform.css`) | | SDK `Primitives.tsx` is a new design | App P shots unchanged after the app switches to `@syntax/ui` |

### 3.3 What the libraries must not contain

- Any course name, lesson id, catch-up mapping, preference key or asset path from MPM2D.
- Imports of `@syntax/api` below L3.
- A second copy of any moved module. `scripts/check-duplicates.mjs` hashes every function body over 30 lines across `packages/*` and the official extensions and fails on a match.

### 3.4 The parity harness (`tests/parity/`)

Four tiers, cheapest first. All run in CI against a checkout of `eb8d860` made with `git worktree add .baseline eb8d860` (git-ignored).

1. **Golden outputs** (Vitest, Node). Import the original module from `.baseline/src/mpm2d/...` and the moved one from the package, run both over the same inputs, and require deep equality. Covers `mathParser`, `graph/math.ts`, `labelLayout`, `evaluatePlanOrder`, `worksheetModel` and the bloub engine.
2. **Behavior traces** (Playwright, fixed clock with `page.clock.install()`). Drive the same pointer script on the original and the moved component and record per-frame values (handle positions, splitter ratio, Sema path data). Require identical arrays. This protects tuning, which screenshots cannot see.
3. **Component harness.** A small Vite app in `tests/parity/harness/` with two pages: `original.html` imports components and CSS only from `.baseline`, `moved.html` only from `packages/*`. Both render the same fixture chosen by query string (`?fixture=graph/l1-p3`). Two pages, so the two stylesheets never mix. Pass: at most 0.01% differing pixels (pixelmatch threshold 0.1), per theme and viewport.
4. **Page parity.** The baseline app (`npx vite --port 5190` in `.baseline`) against the new app with the converted MPM2D course installed, at the same lesson, page and phase. Pass: at most 0.1% differing pixels outside declared masks. Masks and accepted differences live in `tests/parity/accepted.json`, each with a reason and the PR that accepted it (for example the header, which was redesigned after `eb8d860`).

Fixtures are generated from the course data (`scripts/parity-fixtures.mjs` walks `data/*.ts`), so coverage grows with the course, not by hand. Reports are structured: one JSON line per comparison (`{ event: "parity.compare", tier, fixture, theme, viewport, diffPixels, diffRatio, result, diffImage }`), plus an HTML report with original, moved and difference images side by side.

The harness is proven stable before use (step M0): two consecutive runs of the baseline against itself must report zero differences.

---

## 4. Repository architecture

### 4.1 The options

| Option | Functionality | Reliability | Simplicity | Extensibility |
|---|---|---|---|---|
| A. Separate `syntax-sdks`, GitHub release tarballs (today) | A library change reaches the app only after a release and a URL bump; the app's own UI does not use the libraries | Skew between the library a course was built with and the one the host serves; two repos change together without one CI run (today: uncommitted work in both, a `vendor/` folder of tarballs, a duplicated graph); moved code loses `eb8d860` history | 2 PRs, 1 release, 1 URL bump per change | Good for outside consumers, which we do not have |
| B. Separate `syntax-sdks` published to npm | Same as A, with nicer install | Same skew; still two CI runs | Same, plus npm bumps in the app | Same as A |
| **C. Monorepo: app, libraries, CLI, templates, docs, Storybook; official extensions separate** | A fix to a button changes the app, every course, the Storybook and the docs in one PR, and Dev shows it the same day | One version for host and libraries by construction; one CI run tests them together; `git mv` keeps history and blame; compat job runs official courses against every PR | 1 PR per change; one install; one lockfile | Packages still publish to npm for authors; any package can be split out later if it gains outside consumers |
| D. Everything in one repo including official extensions and the community catalog | Atomic changes to courses too | Hides problems in the external author path (official courses would not use npm types or the published CLI) | One repo, but mixes product code with content | Blurs the boundary AGENTS.md sets |

**Recommendation: C.** Functionality and reliability both favor it, and it is the simplest option that is not D. D is rejected because official courses must prove the path community authors use.

### 4.2 In plain English

Syntax gives its libraries to every course while the course runs. So the button a course shows is the same button the Syntax app shows, served by the Syntax website. That makes the libraries part of the app, with a public front door for authors.

Keeping them in another repository means every button fix needs two pull requests, a release, a download-link update in the app, and a moment where the app and the libraries disagree. That is exactly what happened in v3: tarball links, a vendor folder, and a course with its own copy of the graph.

In one repository, a fix to the button, the app screen that uses it, the course test that checks it and the screenshots that prove it land together in one pull request. Authors still get normal npm packages for their editor; those are published from the same repository. Perseus, Khan Academy's exercise system, works the same way: one pnpm repository with packages split by job and one shared Storybook.

The owner earlier asked for a separate library repository ("These syntax libraries will be in a separate new repo", and preferred the name Syntax-SDKs). This design recommends against it for the reasons above and asks the owner to confirm (section 9, question 1). The organization the owner wanted still exists, as `packages/` with one folder per library.

### 4.3 Repositories after migration

| Repository | Holds | Status |
|---|---|---|
| `syntax-platform/syntax` | The monorepo | Main source, public |
| `syntax-platform/syntax-official-extensions` | Official courses and tools, each a normal Syntax project; `tools/manim/` (the Manim walkthrough pipeline) | Kept |
| `syntax-platform/syntax-community` | Community Hub catalog and site | Kept |
| `syntax-platform/syntax-dev`, `syntax-beta`, `syntax-infra` | Deploy targets for the release channels | Kept, untouched |
| `syntax-platform/syntax-sdks` | Nothing new; README points to the monorepo | Archived after step M11 |

### 4.4 Folder tree of the monorepo

```
syntax/
├─ package.json                  private root: scripts only, "packageManager": "pnpm@10.x"
├─ pnpm-workspace.yaml           packages: app, packages/*, storybook, docs; catalog: react,
│                                react-dom, typescript, vite, zod, @base-ui/react, framer-motion
├─ pnpm-lock.yaml
├─ tsconfig.base.json            shared compiler options; each package has tsconfig.json
├─ AGENTS.md                     repository map, layer rules, move rules, commands
├─ README.md
├─ .github/
│  ├─ workflows/                 ci.yml, dev-deploy.yml, beta-release.yml, release.yml,
│  │                             pr-preview.yml (kept), publish-packages.yml (new)
│  └─ scripts/                   verify-static-artifact.mjs (kept)
├─ app/                          the Syntax website (today's src/, public/, index.html)
│  ├─ package.json               "name": "@syntax/app"
│  ├─ index.html
│  ├─ vite.config.ts
│  ├─ vite/
│  │  └─ syntax-host-modules.ts  host module chunks (01 section 5)
│  ├─ public/
│  │  └─ assets/                 sounds, fonts, brand art
│  └─ src/
│     ├─ main.tsx
│     ├─ shell/                  AppShell.tsx, AppHeader.tsx
│     ├─ core/                   clerk-auth.tsx, clerk-sync.ts, cloud-schema.ts, account.ts,
│     │                          prefs.ts, logger.ts, sound.ts, ErrorBoundary.tsx
│     ├─ extensions/             runtime/, storage/, api/ (01), index.ts
│     ├─ mascot/                 TopBarSema.tsx
│     ├─ pages/                  HomePage.tsx, LibraryPage.tsx, ExtensionsPage.tsx,
│     │                          ProfilePage.tsx, SettingsPage.tsx, RecoveryPage.tsx
│     └─ components/             CommandPalette.tsx, ProfilePopover.tsx, AccountModal.tsx,
│                                OnboardingModal.tsx, CourseCard.tsx, CourseCarousel.tsx
├─ packages/
│  ├─ api/                       @syntax/api: types generated from app/src/extensions/api
│  ├─ ui/                        @syntax/ui and @syntax/ui/math
│  ├─ sema/                      @syntax/sema
│  ├─ draw/                      @syntax/draw
│  ├─ walkthrough/               @syntax/walkthrough
│  ├─ lesson/                    @syntax/lesson
│  ├─ blocks/                    @syntax/blocks
│  ├─ cli/                       @syntax/cli (05)
│  └─ create-syntax/             create-syntax and templates/ (05)
├─ storybook/                    one Storybook for every package (stories live beside components)
│  ├─ package.json
│  └─ .storybook/
├─ docs/                         Fumadocs site (today's docs-site/), docs beside the API
│  ├─ package.json
│  ├─ content/                   published pages
│  └─ internal/                  design notes and plans, never published
├─ tests/
│  ├─ e2e/                       Playwright flows against the built app
│  └─ parity/                    harness/, fixtures, accepted.json (section 3.4)
└─ scripts/                      check-layers.mjs, check-move.mjs, check-duplicates.mjs,
                                 css-coverage.mjs, parity-fixtures.mjs, release-version.mjs,
                                 generate-release-notes.mjs (kept)
```

Inside one package (example `packages/ui/`):

```
packages/ui/
├─ package.json                  "name": "@syntax/ui", exports map below
├─ tsconfig.json
├─ README.md                     what it is, install, one example per export
├─ AGENTS.md                     what this package may import, how to verify a change
├─ api/                          API Extractor reports: ui.api.md, ui-math.api.md
├─ src/
│  ├─ index.ts                   re-exports only
│  ├─ styles.css                 imports tokens.css and every component stylesheet
│  ├─ tokens.css
│  ├─ components/
│  │  └─ button/
│  │     ├─ Button.tsx
│  │     ├─ Button.stories.tsx
│  │     ├─ Button.test.tsx
│  │     └─ button.css
│  └─ math/
│     ├─ index.ts                @syntax/ui/math
│     ├─ logic/
│     │  ├─ index.ts             @syntax/ui/math/logic
│     │  ├─ math-parser.ts
│     │  └─ geometry.ts          (moved graph/math.ts)
│     ├─ graph/                  Graph.tsx, layers/, label-layout.ts, telophase.ts, useHandlePhysics.ts
│     ├─ math-text/MathText.tsx
│     ├─ math-input/MathInput.tsx
│     └─ math.css
└─ tests/
```

`package.json` exports, using the workspace-source pattern: inside the repository the app and Storybook import TypeScript source directly (no build step during development); `publishConfig` swaps in built files when publishing.

```json
{
  "name": "@syntax/ui",
  "version": "0.5.0",
  "type": "module",
  "sideEffects": ["**/*.css"],
  "exports": {
    ".": "./src/index.ts",
    "./math": "./src/math/index.ts",
    "./math/logic": "./src/math/logic/index.ts"
  },
  "publishConfig": {
    "exports": {
      ".": { "types": "./dist/index.d.ts", "import": "./dist/index.js" },
      "./math": { "types": "./dist/math/index.d.ts", "import": "./dist/math/index.js" },
      "./math/logic": { "types": "./dist/math/logic/index.d.ts", "import": "./dist/math/logic/index.js" }
    }
  },
  "dependencies": { "@base-ui/react": "catalog:", "katex": "^0.16.0" },
  "peerDependencies": { "react": "catalog:", "react-dom": "catalog:", "framer-motion": "catalog:", "sonner": "catalog:" }
}
```

### 4.5 Package manager and tooling

| Need | Choice | Why, and what was rejected |
|---|---|---|
| Package manager | **pnpm 10** with workspaces and catalogs | Strict `node_modules` makes an undeclared import fail, which enforces the layer rules for free; `workspace:*` is rewritten on publish; catalogs keep one React version everywhere. Perseus uses the same. Rejected: npm workspaces (today; hoisting hides undeclared imports), Yarn (no gain over pnpm). |
| Task running | `pnpm -r` and `pnpm --filter` | Runs in dependency order already. Rejected: Turborepo and Nx (caching for a repo this size is not worth a second tool). |
| Types | TypeScript 5.9 project references (`tsc -b`) | Already used by the app's build. |
| Builds | The app builds packages from source with Vite 7. For npm, each package builds with Vite library mode (JS and CSS) plus `tsc -b` (declarations) | Tools already in the stack. Rejected: tsup (in `syntax-sdks` today; a second bundler with its own CSS handling). |
| Unit tests | Vitest | Shares Vite config; imports TSX and CSS without extra loaders. Rejected: `node --test` (cannot import TSX without a loader). |
| Browser tests | `@playwright/test` (Chromium, Firefox, WebKit) | `toHaveScreenshot`, traces, retries; 01 needs Firefox coverage. Replaces the `node --test` plus `playwright-core` harness. |
| Component workbench | Storybook 10 (already a dependency), one instance in `storybook/` | Brief section 2. Stories live next to components. |
| Docs | Fumadocs, `docs/` | Owner answer to Q18: docs beside the API. |
| Public API reports | API Extractor | Makes every export change visible in review. |
| Layer rules | `scripts/check-layers.mjs` (about 60 lines, uses `es-module-lexer`, already a dependency) | Reads the allowed table from section 2.2 and scans imports. Rejected: dependency-cruiser and eslint-plugin-boundaries (a config language to learn for one rule). |

`check-layers` output, as structured as every other log:

```
error LAYER001 packages/ui/src/math/graph/Graph.tsx:3 imports "@syntax/lesson".
  @syntax/ui/math may import: @syntax/ui, @syntax/ui/math/logic, react, react-dom, katex.
  hint: move the code that needs the lesson model into @syntax/blocks/math.
```

With `--json`: `{ "code": "LAYER001", "file": "...", "line": 3, "from": "@syntax/ui/math", "to": "@syntax/lesson", "allowed": [...], "hint": "..." }`.

Root scripts (the whole command surface a contributor or agent needs):

| Command | Does |
|---|---|
| `pnpm install` | Installs everything |
| `pnpm dev` | App on port 5189 using package source (live edits in any package) |
| `pnpm storybook` | Storybook on port 6006 |
| `pnpm docs` | Docs site |
| `pnpm check` | `tsc -b`, `check-layers`, `check-duplicates`, API Extractor |
| `pnpm test` | Vitest in every package |
| `pnpm test:e2e` | Playwright flows |
| `pnpm test:parity` | Parity tiers 1 to 4 (creates `.baseline` if missing) |
| `pnpm build` | Production app build (same output folder the deploy workflows expect, path updated) |

### 4.6 Naming conventions

| Item | Rule | Example |
|---|---|---|
| Package folder | Package name without scope | `packages/walkthrough` for `@syntax/walkthrough` |
| Folders | lowercase kebab-case | `math-input/`, `create-syntax/` |
| React components | PascalCase file equal to the export | `Graph.tsx`, `DrawSplit.tsx` |
| Hooks | `useThing.ts` | `useHandlePhysics.ts` |
| Other modules | lowercase kebab-case | `math-parser.ts`, `label-layout.ts` |
| Stories, tests | `<Component>.stories.tsx`, `<name>.test.ts(x)` beside the file | `Graph.stories.tsx` |
| Stylesheets | lowercase kebab-case, one per component folder | `button.css` |
| Entry files | `index.ts` that only re-exports | |
| Subpaths | A noun for a family (`/math`, `/choice`), or exactly `/content`, `/logic`, `/testing` for bundled code | |

These match 05's author-project rules, so official code and author code look the same. Moved files are renamed in the move commit only (content unchanged, `R100`).

### 4.7 Versions and publishing

- **One version for everything.** `scripts/release-version.mjs <version>` writes the same version into the app and every package. During alpha it stays `0.x`; a breaking change bumps the minor (caret ranges on `0.x` pin the minor, matching 02 section 7 and 05's single `syntax` range).
- **Channels map to npm tags.** Stable release: `pnpm publish -r --tag latest`. Beta release: `--tag beta` with version `0.6.0-beta.<n>`. Dev and Infra do not publish to npm; people who need unreleased libraries work in the monorepo or link it (section 4.8).
- Rejected: Changesets with independent versions. The host serves exactly one version of each library, so independent numbers would describe something that cannot happen. Release notes keep coming from pull requests through `scripts/generate-release-notes.mjs`, as today.
- Prerequisite: the `@syntax` npm scope (05 owner question 1).

### 4.8 How official courses and tools are developed and released

`syntax-official-extensions` after migration:

```
syntax-official-extensions/
├─ package.json                pnpm workspace root, "packageManager": "pnpm@10.x"
├─ pnpm-workspace.yaml         packages: extensions/*
├─ AGENTS.md
├─ extensions/
│  ├─ analytic-geometry/       id syntax.analytic-geometry; created by create-syntax, then filled
│  ├─ thinking-in-code/        id syntax.thinking-in-code
│  └─ ...                      tools use the same shape (05 section 5.2)
├─ tools/
│  └─ manim/                   the Manim pipeline for walkthrough videos (from eb8d860:manim-pipeline)
└─ .github/workflows/
   ├─ ci.yml                   per changed extension: syntax check, syntax test, syntax build,
   │                           against @syntax/app@latest and @syntax/app@beta
   └─ release.yml              on tag <name>@<version>: build .syntax, attach to a GitHub
                               release, syntax publish (opens the catalog PR in syntax-community)
```

The old `plugins/` folder and the V1-era copies are deleted after the course converts (step M10).

Daily loop for an official course:

1. `pnpm install`, then `pnpm --filter analytic-geometry exec syntax dev`. The course runs in local Syntax from `@syntax/app` (05 section 6.4).
2. When the course needs an unreleased library change: start `pnpm dev` in the monorepo, run `node scripts/link-syntax.mjs ../syntax` in official-extensions (links every `@syntax/*` package to the monorepo source for types), and run `syntax dev --host http://localhost:5189` so the course loads into the monorepo's live app. (Request to 05: a `--host <url>` flag.)
3. Release the course with a tag. The Hub update reaches students through the normal update path (05 section 4.4).

Compatibility guard in the monorepo CI (`ci.yml`, job `official-extensions`): checks out `syntax-official-extensions@main`, links the pull request's packages, and runs `syntax check` and `syntax test` for every official extension, plus a page parity subset for MPM2D. A failure blocks the merge. A pull request that breaks an official course on purpose (allowed in alpha) carries the label `breaks-official` and links the companion pull request, which merges right after. This is the Fabric habit of testing the big mods against every loader change, applied to our own courses.

---

## 5. Delete list and keep list

### 5.1 Delete

Deletion happens in step M11, after the new runtime (01) and the converted course pass their gates, never before.

| What | Where | Lines or size | Notes |
|---|---|---|---|
| Three runtimes | `src/extensions/plugos/`, `native/`, `mods/` | 4,129 | Ideas listed in 01 section 2.3 are carried into `runtime/` first |
| Old runtime glue | `src/extensions/{manager,store,contributions,services,documents,diagnostics,catalog,manifest}.ts`, `ExtensionViewFrame.tsx`, `ExtensionPage.tsx` | about 4,000 | 01 section 2.3; `diagnostics.ts` mined by 08 first |
| Service worker file system | `public/mod-sw.js` | | Replaced by a self-unregistering stub for two releases (01 section 10.2) |
| View SDK | `public/sdk/syntax-view-v1.*` | | |
| Dev and duplicate UI | `src/ui/NativeDevExtensions.tsx`, `ModsPanel.tsx`, `ModsPanel.css`, `ModLibrary.tsx`, `ModScreenPage.tsx`, the second Install-from-URL form and the local-development form in `ExtensionsPage.tsx` | about 850 | One Add dialog replaces them (05 section 4.1) |
| Approval lists | `native/devPolicy.ts` (`approvedNativeDevPins`, `PACKAGE_UNAPPROVED`), the tests and doc sections that use them | | Brief: no security theater |
| Old SDK showcase | `src/ui/sdk/` (`SyntaxUI.tsx`, `syntaxUi.css`, `stories/`), `storybook-static/` | | Replaced by `@syntax/ui` and the root Storybook |
| Host module plugin at the root | `syntax-host-modules.ts` | | Moves to `app/vite/syntax-host-modules.ts` (01) |
| Old scaffolding | `templates/native-course`, `templates/native-extension`, `scripts/init-native-extension.mjs`, `scripts/check-native-extension.mjs`, npm scripts `extension:init`, `extension:check` | | `create-syntax` replaces them |
| Old tests | `tests/e2e/{extensions,mods-v3,mpm2d-v3,native-*}.test.mjs`, `tests/unit/{manifest,native-*,runtime-stores}.test.mjs`, `tests/fixtures/extensions/` | | Replaced by the 01, 04, 05 acceptance tests |
| Tarball dependencies | The three `https://github.com/.../syntax-sdks/...tgz` entries in `package.json`, `vendor/syntax-sdks/` | | Workspace packages replace them |
| Old plans | `docs/extensions/{NATIVE-AUTHORING,V2-GOAL,V3-*,BUILD-A-*}.md` | | Git history keeps them |
| Degraded rewrites | In `syntax-sdks`: `packages/ui/src/core/*`, `packages/ui/src/math/*`, `packages/ui/src/walkthrough/*`, `packages/ui/src/sema/*`, `packages/draw/*`, `packages/sdk/src/hostBridge.tsx`, `scripts/measure-draw.mjs` | about 450 KB | Archived with the repository, never copied. `packages/cli` and `packages/vite-plugin` are mined by 05 first |
| V1-era copies | `syntax-official-extensions/plugins/` and `extensions/{binary-basics,quick-notes,warm-paper-theme,formula-playbook}` unless 05 keeps them as examples | | After M10 |

Gate for the delete step: `rg -n "plugos|nativeDev|devPolicy|mod-sw|ModsPanel|NativeDevExtensions|@syntax/api|syntax-sdks/releases" app packages tests` returns nothing; all suites green; the Stable build still renders Home, Library, Settings, Profile and Recovery with no extension installed.

### 5.2 Keep

| What | Where (after the move to `app/`) | Notes |
|---|---|---|
| Clerk sign-in and cloud sync | `core/clerk-auth.tsx`, `clerk-sync.ts`, `cloud-schema.ts`, `account.ts` | Syncs installed extensions and preferences (brief section 2) |
| Preferences, logger, error boundary, channel state, dev environment, Eruda dev tools, activity | `core/prefs.ts`, `logger.ts` (until 08 replaces it), `ErrorBoundary.tsx`, `channel-state.ts`, `dev-env.ts`, `dev-tools.tsx`, `activity.ts` | |
| Release channels and workflows | `.github/workflows/{ci,dev-deploy,beta-release,release,pr-preview}.yml`, `.github/scripts/verify-static-artifact.mjs`, `scripts/generate-release-notes.mjs` | Only paths and the package manager change (`pnpm install --frozen-lockfile`, `app/dist`) |
| Navigation the owner asked for | Top tab bar with the Home and Library morph and the Back to Library bubble (commits `7d45774`, `2a0828f`), navigation bar style toggle in Settings (`9d1902f`), cmdk command palette (`CommandPalette.tsx`, `3841ae1`), mobile bottom tabs and floating dock (`dba0619`, `039e76c`), profile dropdown and pancake menu (`ProfilePopover.tsx`, `dba0619`), Sema Studio in Settings | Inferred from the owner's requests and commit history, to be confirmed (section 9). The owner reported the morph animation as buggy; it is kept and fixed, not replaced. The top-bar Sema and idle wandering stay in code, switched off (owner message 780). |
| Library progress and per-course data delete | `LibraryPage.tsx`, `ProfilePage.tsx` (commit `d6ffbed`) | Settled product decisions |
| Original Home and Library look | Restored from `eb8d860:src/courses/` into `app/src/pages` and `app/src/components` | Brief section 3: the illustrated cards and level path were lost |
| Sounds | 19 files from `eb8d860:public/assets/sounds/` | Restore the 16 removed in `ab3c3a7` |
| Fumadocs site | `docs-site/` moves to `docs/` | "Docs are all right" |
| Sonner toasts | top-right on desktop | Used by recovery (brief section 2) |

---

## 6. Migration sequence

Each step is one or a few pull requests, ends with its gate green in CI, and is deployed to Dev before the next starts. Steps M2 to M8 do not need the new runtime: libraries are plain React and are proven in the parity harness and Storybook. The runtime track from 01 runs in parallel and joins at M9.

| Step | Work | Objective gate |
|---|---|---|
| **M0. Baseline and harness** | Tag `eb8d860` as `baseline-original`. Build `tests/parity/` (tiers 1 to 4), fixture generator, `.baseline` worktree script. Capture baseline page shots. | Baseline against itself: zero differing pixels in two consecutive runs on CI (Linux, Chromium, Firefox, WebKit); fixture count printed and stored (one per scene, choice page, plan page, worked page, explore page) |
| **M1. Monorepo skeleton** | pnpm, `pnpm-workspace.yaml`, catalogs; `git mv` app files into `app/`, `docs-site/` into `docs/`; workflows switched to pnpm; no code changes | `pnpm build` output byte-identical in file list to the npm build; all current unit and e2e tests green; Dev deploy works; P shots of Home, Library, Settings, Profile, Extensions identical to before the move |
| **M2. `@syntax/ui`** | Extract tokens and generic controls from the app's own controls and the `eb8d860` controls; the app switches to them; `check-layers` and API Extractor in CI | App P shots identical (zero accepted differences); every component has a story with light, dark and mobile; `check-layers` passes |
| **M3. `@syntax/sema`** | Move `mascot/` from `eb8d860`; app header and Settings use it; core stops importing Sema from the tarball | Tier 2 Sema traces identical; tier 3 frame shots identical; similarity 90% or higher per file |
| **M4. `@syntax/ui/math`** | Move graph, math helpers, `MathText`, `MathInput` field, parser | Tier 1 goldens (parser corpus, label layout, geometry) identical; tier 2 drag traces identical; tier 3 shots of every scene identical; `verify-graphs` port passes |
| **M5. `@syntax/blocks` views and logic, first families** | Move choice, order (drag engine), worked, plan, text; implement 04's logic halves around them; generate `/content` factories | Tier 3 shots per state identical; number-key and pointer-script tests; 04's tier 1 runner passes for every original choice, multi-choice and plan-order page converted as fixtures |
| **M6. `@syntax/draw`** | Move `pen/` with tldraw; extract `useDrawSplit` and `DrawSplit` from the player; `DrawToggle` default top-right | Tier 3 shots of every split state identical; behavior tests from section 3.2; tldraw license question answered |
| **M7. `@syntax/walkthrough`** | Move walkthrough with Video.js 10 and WinBox; decouple rescue, assets, prefs. Then, separately, fix the known bugs | Parity first (tier 3 shots identical). Then the bug-fix PR adds the theme-switch and text-fallback tests, which fail before and pass after |
| **M8. `@syntax/lesson`** | Decompose the player per 04; move footer, nav, explanation modal, completion, course path, check gate | A fixture course built from three original MPM2D lessons passes page parity for every page and phase, with only `accepted.json` entries for the header |
| **M9. Host modules** | Wire every package as a host module (01 section 5); generate `@syntax/api` types from `app/src/extensions/api`; the app registers official blocks with lazy loaders | A test extension importing every host specifier activates; importing a missing export fails with `EXT_MISSING_HOST_EXPORT`; one React instance (`react` identity check) |
| **M10. MPM2D course** | In `syntax-official-extensions`: `scripts/convert-mpm2d.ts`, explorations as custom blocks, formula sheet, course CSS (`geo-*`, `fm-*`, `mpm2d-*` from the CSS split) | Converter gate (page counts per kind); `css-coverage` passes; 04 tier 1 passes for every problem; page parity for every page of every lesson in light, dark, desktop and mobile; compat job green |
| **M11. Delete** | Section 5.1; archive `syntax-sdks` | The `rg` gate in 5.1 is empty; bundle size of `app/` drops; all suites green; Stable renders with zero extensions |
| **M12. Generic starter** | `create-syntax` templates from the converted course with MPM2D content stripped (04 section 10, 05 section 5.4) | In CI on Linux and Windows: `npm create syntax@latest` (local registry), `syntax check`, `syntax test`, `syntax build` all pass with zero warnings; the starter's lessons pass page shots against approved baselines |
| **M13. Publish** | `publish-packages.yml`; first Beta publish to npm; official-extensions CI on published packages | `npm view @syntax/ui@beta version` equals the app version; a fresh project outside the monorepo type-checks against the published packages; compat job green |

Improvement work (class renames, generalization, new blocks from 04 sections 7.1 and 7.2) starts per package after its parity step, never inside it.

---

## 7. Alternatives rejected

| Alternative | Why rejected |
|---|---|
| Keep `syntax-sdks` as the library repository (with npm instead of tarballs) | Same version skew and double pull requests; loses `eb8d860` history for moved files; the app's own UI would not dogfood the libraries (section 4.1) |
| Start from the `syntax-sdks` rewrites and "fix them up" | They diverge by hundreds of lines from tuned code the owner spent days on; restoring tuning by hand is guesswork. Moving the original and proving parity is cheaper and verifiable |
| A combined math package with components and graded blocks (04's proposal) | Makes a UI kit depend on the lesson model; splits the owner's `@syntax/ui/math` naming |
| One giant `@syntax/ui` with lessons, blocks, draw and video | One chunk, so every course loads tldraw and Video.js; no dependency direction |
| Independent package versions with Changesets | The host serves one version of each library; independent numbers add bookkeeping with no meaning |
| Turborepo or Nx | `pnpm -r` already orders builds; caching is not needed at this size |
| Keeping the drawing rewrite and adding a "classic mode" | Two engines to maintain; the original is the one the owner tuned |
| Official extensions inside the monorepo | Hides breakage in the external author path; the compat job gives the same safety |
| Screenshot comparison only | Misses tuning (springs, damping, drag feel) and grading differences; hence golden outputs and behavior traces |

---

## 8. Risks

| Risk | Mitigation |
|---|---|
| tldraw licensing for production use may require a key or show a watermark (not verified for 3.15) | Owner question 2; pin `tldraw` to the version in `eb8d860`; the `DrawCanvas` boundary keeps a later engine swap contained |
| Page parity is noisy (fonts, subpixel rendering) | Run on one pinned CI image; tier 3 catches most issues at component level where noise is lowest; thresholds above |
| The player decomposition (M8) changes behavior | It is the only decomposed module; it gets the strongest gate (every page and phase) and lands after all leaf modules are proven |
| The monorepo move (M1) breaks deploy workflows | M1 has no code changes and its gate includes a Dev deploy |
| Global CSS from moved packages collides with course CSS | Class names are unchanged and already distinct; the runtime scopes course CSS (01 section 10.7); collisions surface in page parity |
| Linking local packages into official-extensions confuses authors | Only official maintainers use `link-syntax.mjs`; community authors use npm |

---

## 9. Owner questions

1. **One repository.** May the libraries move into the main `syntax` repository (as `packages/`), with `syntax-sdks` archived? You earlier asked for a separate library repository; section 4.2 explains why one repository is safer now that Syntax serves the libraries to courses live.
2. **tldraw.** The original drawing workspace is built on tldraw 3.15. Its production license terms need checking (possibly a watermark or a paid key). Is a paid license acceptable if required, to keep the original drawing exactly?
3. **Package name.** `@syntax/blocks` for the interactivity family (matching "blocks" everywhere else) instead of `@syntax/blocks`?
4. **Navigation.** Section 5.2 lists the navigation pieces I believe you like (tab morph with Back to Library bubble, nav style toggle, command palette, mobile bottom tabs and dock, profile dropdown). Anything to add or drop?

---

## 10. Interfaces with sibling designs

| Sibling | Change requested |
|---|---|
| 01 Runtime | Host module list (section 5.2) becomes: `react`, `react-dom`, `framer-motion`, `@syntax/api`, `@syntax/ui`, `@syntax/ui/math`, `@syntax/sema`, `@syntax/draw`, `@syntax/walkthrough`, `@syntax/lesson`, `@syntax/blocks` and its host subpaths. `vite/syntaxHostModules.ts` lives at `app/vite/syntax-host-modules.ts`. |
| 02 API surface | Rename `@syntax/api` to `@syntax/api`; `@syntax/blocks` to `@syntax/blocks`. Libraries below L3 never receive `ModContext`; the player passes them props. |
| 04 Content and blocks | Use `@syntax/ui/math` for components and `/logic`, `@syntax/blocks/math` for blocks, `@syntax/blocks/content` for factories, and `@syntax/blocks/logic` for the runner. Block ids unchanged. |
| 05 Packaging and tooling | Externalize every `@syntax/*` specifier except those ending in `/content`, `/logic`, `/testing`; `@syntax/cli`, `create-syntax` and `@syntax/app` live in `packages/` of the monorepo; add `syntax dev --host <url>`. |
| 08 Experience and logging | `check-layers`, `check-move`, parity reports use the shared structured log shape (`event`, `code`, `hint`). |

---

## 11. Sources actually read

- `git ls-tree -r -l eb8d860 src` and file imports via `git show eb8d860:<path>` in `syntax`; `eb8d860:package.json`; `GeoLessonPlayer.tsx:25-29, 329-372, 1804-1834` at commit `eb8d860`; selector counts in `mpm2dBrilliant.css`.
- `syntax-sdks`: `package.json`, `packages/{sdk,ui,draw}/package.json`, entry files, line counts, `diff` of graph, parser, MathText, MathInput, Sema and walkthrough against `eb8d860`; `git status`.
- `the v3 course release branch:/plugins/analytic-geometry-mpm2d`: file list, `package.json`.
- `syntax`: `package.json`, `src/` tree and sizes, `.github/workflows/*.yml`, `git log eb8d860..HEAD`, `devPolicy.ts` approval code.
- `the planning notes`: `BRIEF.md`, the prior authoring sessions (messages 222, 229 to 234, 247 to 249, 780), the prior authoring sessions (library organization, Q18), designs 01, 02, 04, 05 (headings and the sections cited).
- `github.com/Khan/perseus` via the GitHub API: `packages/` listing, root listing, `pnpm-workspace.yaml`, `.changeset/config.json`, `package.json` scripts and `packageManager`.
- `github.com/obsidianmd/obsidian-api` via the GitHub API: root listing and `package.json`.
- Not verified: tldraw 3.x production license terms; Storybook per-story CSS isolation (avoided by the two-page harness).
