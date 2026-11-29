# Roadmap

The state of the work lives here. Work on the first stage that is not done; finish it before starting the next. A stage is done only when its gate passes on the exact build deployed to Syntax Dev, with the evidence (commands, output, commit, live link) recorded under the stage.

## Status

| Stage | Status | Evidence |
|---|---|---|
| S0. Ground truth | In progress | [Local verification](#s0-local-verification) |
| S0.5. Vertical slice (first, before widening any layer) | Not started | |
| S1. Diagnostics spine | Not started | |
| S2. Runtime core | Not started | |
| S3. API ladder | Not started | |
| S4. Libraries moved with parity | Not started | |
| S5. Lesson model, player, runner | Not started | |
| S6. Package, install, CLI core | Not started | |
| S7. The original course, as an extension | Not started | |
| S8. Reliability complete | Not started | |
| S9. Product UI | Not started | |
| S10. Delete the old | Not started | |
| S11. Starter, templates, docs, skills | Not started | |
| S12. More blocks | Not started | |
| S13. Publish and ecosystem | Not started | |

## Stages and gates

Each stage is one or a few pull requests, deployed to Dev, and closed only when its gate passes on the exact build. No stage starts improvements inside a move: parity first, then improve.

| Stage | What gets built | Gate (objective) | Designs |
|---|---|---|---|
| **S0. Ground truth** | Tag `eb8d860` as `baseline-original`; parity harness (pure-function goldens, interaction traces, component and page screenshots); monorepo skeleton by `git mv` (pnpm, `app/`, `packages/`, `storybook/`, `docs/`), no code changes | Baseline vs itself: zero differing pixels twice; app build and all current tests unchanged; Dev deploy works | 06 M0 to M1 |
| **S0.5. Vertical slice (first, before widening any layer)** | The thinnest complete path: diagnostics spine (event log, message catalogue, per-session journal); runtime core (blob loader, host modules, one registry, scope cleanup, protected-core render path, Safe Mode, recovery page); minimal `@syntax/api` (`defineExtension`, `courses`, `blocks`, `screens`, `commands`, `log`); `@syntax/lesson` minimal (course model, player, tier 1 runner); one block (`syntax:choice` moved from `eb8d860` with parity); CLI `create`, `dev`, `check`, `test`, `build`; install from file | On clean Windows and Linux CI: `npm create syntax@latest` produces a one-lesson course that passes check and test, builds a `.syntax`, installs in Syntax Dev by file, shows in Library, grades a choice correctly, survives a reload, and a deliberately broken copy is stopped with the catalogued message while core keeps working |
| **S1. Diagnostics spine** | `SyntaxEvent` log, the one message catalogue, boot journal with per-load keys and Web Locks, `window.__syntax.diagnostics()` | Catalogue lint (every code has title, body, action, hint, no em dashes); journal survives a forced tab kill in a browser test | 08, 03 |
| **S2. Runtime core** | Loader (IndexedDB, blob URLs, import rewriting), host modules, registries and scopes, lifecycle, `requires`/`breaks`/`embeds` resolution, attribution, protected-core render path, Safe Mode, static recovery page | Runtime suite: good, throwing, hanging and leaking fixture extensions; 50 enable/disable cycles leave zero leftovers; core renders with every fixture broken | 01, 03 |
| **S3. API ladder** | `@syntax/api` types; rungs 1 to 4 (registries, slots, events, typed hooks, `ctx.ui.wrap`/`replace`); core registers its own Home sections, Library card, player controls through the same API; conflict reports | API acceptance tests from 02 as revised by 10; two fixture mods on one surface produce one deterministic result and a readable report | 02, 10 |
| **S4. Libraries moved with parity** | `@syntax/ui`, `@syntax/sema`, `@syntax/ui/math`, first `@syntax/blocks` families (choice, arrange, input), `@syntax/draw` (the original tldraw workspace, unchanged), `@syntax/walkthrough` | Per package: identical goldens, traces and screenshots against `baseline-original` in light, dark, desktop, mobile | 06 M2 to M7 |
| **S5. Lesson model, player, runner** | `@syntax/lesson`: course model, block contract (logic plus view), player protocol, tier 1 runner (Node), tier 2 driver (browser) | A fixture course built from three original lessons passes page parity for every page and phase; tier 1 passes for every converted problem | 04, 06 M8 |
| **S6. Package, install, CLI core** | `syntax.json`, `.syntax` build, install from file, link and Hub; `npm create syntax@latest`; `syntax dev` (local `@syntax/app`), `check`, `test`, `build` with `--json` | On a clean Windows machine and Linux CI: create, dev, check, test, build, install in Syntax Dev, all green with zero warnings; every failure path prints a catalogued code and hint | 05 |
| **S7. The original course, as an extension** | MPM2D converted and shipped through the public path from `syntax-official-extensions` | Every page of every lesson matches the original in light, dark, desktop, mobile; tier 1 passes every problem | 06 M10 |
| **S8. Reliability complete** | Probation updates, numbered migrations, multi-tab locks, orphan cleanup, contract suite C01 to C12, every edge-case row from 08 automated | `edge-cases.json` suite green; contract suite passes for every official extension | 03, 08 |
| **S9. Product UI** | Unified Extensions page, restored Home, Library, Profile, the player contract, mobile | 07 acceptance checks with screenshots; no regressions against `baseline-original` | 07 |
| **S10. Delete the old** | Remove PlugOS, native and mods runtimes, the service worker file system, approval lists, and every degraded rewrite in `syntax-sdks` (including the `packages/draw` perfect-freehand rewrite and the rewritten graph and UI components); archive `syntax-sdks` | Search gate for removed code is empty; Stable renders with zero extensions; bundle shrinks | 06 M11 |
| **S11. Starter, templates, docs, skills** | Generic starter from the converted course; block template; enforced practices; docs and agent skills; small-model benchmark baseline | Starter passes create, check, test, build with zero warnings on Windows and Linux; benchmark run recorded | 09, 05, 06 M12 |
| **S12. More blocks** | The top interaction kinds from the ranking, as original implementations | Each block: contract complete, runner green, keyboard and screen reader checks, stories in light, dark, mobile | 04, ranking |
| **S13. Publish and ecosystem** | npm beta packages, Hub catalog schema 2, ecosystem compatibility CI (every catalog extension tested on each core change) | Fresh project outside the monorepo type-checks against published packages; compat job green | 06 M13, 10 |

Order of work: S0 (ground truth and parity harness) first, then S0.5 (vertical slice), then widen: S1 to S3 deepen the spine, runtime and API from the slice; S4 (library moves) runs alongside them because it needs no runtime; then S5 onward in order. Each stage widens what the slice already proved rather than building a layer in isolation.

## S0 local verification

Harness pull request: [#51](https://github.com/syntax-platform/syntax/pull/51), branch `feat/v1-s0-ground-truth`. The `baseline-original` tag (`eb8d86022c27327f622eb93d866711a43315e5cb`) is pushed to GitHub.

- **Done: parity harness, tiers 1, 2 and 4.** `npm run test:parity` builds the original, serves the build, and runs each tier twice against it. On commit `f62cddb`, Windows, cold start: goldens over 23 lessons, 335 scenes, 59 answers and 128 pages all matched (mathParser 1,079 cases, geometry 335, labelLayout 335, pageRules 128, worksheet 128, sema 169). Traces `sema-home` (211 frames) and `graph-drag-lesson-1` (132 frames) matched. The 16 screenshot pairs had 0 changed pixels. The same gate passed on Linux CI in the "Parity with the original" job of #51.
- **Mutation checks** show the harness catches real changes. A 1-pixel viewport change failed 335 geometry and 332 label cases. A spline tension change failed all 169 Sema cases, a tolerance change 19 grading cases, a page-rule change 51 page cases, and an emptied snap-samples branch 335 geometry cases. A 1% spring change failed the drag trace at frame 1, and a different blink seed failed the Sema trace at frame 189.
- **Independent review** (Codex, medium) found one false pass (a misspelled `--b-layout` silently tested the original files) and five smaller gaps. All six were fixed in `f62cddb`, and each reproduction now fails with a clear message.
- **Earlier checks:** the original built, and its `npm run verify:graphs` checked 335 scenes across 23 lessons with zero errors. On the harness branch, `npm run build` passed, `npm run test:unit` passed 54 tests, and `npm run test:e2e` passed 20 tests, with the course test skipped and then run separately (all eight cases passed).
- **Harness merged** as #51. **Monorepo move** in [#52](https://github.com/syntax-platform/syntax/pull/52) (branch `feat/v1-s0-monorepo`). Locally, the pnpm build is byte-identical to the npm build (48 files). The 20 app screens (Home, Library, Settings, Profile and Extensions, in light and dark at desktop and mobile widths) had 0 changed pixels against the pre-move build. Unit tests: 54 passed. End-to-end: 20 passed, 1 optional test skipped. The docs site builds, and the parity gate passes.
- **Known flaky test:** `tests/e2e/native-courses.test.mjs` ("picks up an updated host @syntax/ui control") can request a lazy chunk from the first build after switching to the second, and fail with `ENOENT`. It failed once on #50, a docs-only change, and passed on a rerun. It tests the old runtime, which S10 deletes.
- **Remaining:** review and merge #52, then verify the exact merged build on [Syntax Dev](https://syntax-platform.github.io/syntax-dev/), which still serves `7201b462e3a21005a3a6729a233c5464d3ba6c37`. The component harness (tier 3) comes with the first moved package (DECISIONS B4).

## Block catalogue for S12

Ranked by an industry study of which interactions matter most (breadth, frequency, how foundational). Every block is an original Syntax implementation:

1. Multiple choice  2. Build an expression with tiles  3. Multi-select  4. Enter a math answer  5. Fill blanks from option banks  6. Move points on a coordinate graph  7. Fill numeric blanks  8. Place points on a number line  9. Construct a line with control points  10. Build a model from a word problem  11. Build a program with blocks  12. Transform an equation step by step  13. Shade parts of a shape  14. Adjust a graph with sliders  15. Complete a program with dropdowns  16. Graph an inequality on a number line  17. Manipulate algebra tiles  18. Choose a matching diagram  19. Adjust a ratio model  20. Adjust a percentage bar  21. Explore an execution timeline  22. Manipulate a geometry diagram  23. Drag a diagram handle  24. Transform a figure on a coordinate graph  25. Adjust color channels

Several already exist in the original MPM2D code (choice, multi-choice, math input, coordinate graph, plan ordering) and move with parity in S4 and S5; the rest are new in S12.
