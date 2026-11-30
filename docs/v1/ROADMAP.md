# Roadmap

The state of the work lives here. Work on the first stage that is not done; finish it before starting the next. A stage is done only when its gate passes on the exact build deployed to Syntax Dev, with the evidence (commands, output, commit, live link) recorded under the stage.

## Status

| Stage | Status | Evidence |
|---|---|---|
| S0. Ground truth | Done | [S0 evidence](#s0-evidence): Dev serves [`a9332ef`](https://syntax-platform.github.io/syntax-dev/) |
| S0.5. Vertical slice (first, before widening any layer) | In progress | [Plan](plans/S0.5.md) and [progress](#s05-progress): pull requests 1 and 2 of 7 merged (#55, #58) |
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

## S0 evidence

**Gate:** baseline against itself shows zero differing pixels twice; the app build and all current tests are unchanged; the Dev deploy works.

**Exact build:** `a9332efec55381cd70c3303f31120b6d60e5cabf` (merge of [#52](https://github.com/syntax-platform/syntax/pull/52)), live on [Syntax Dev](https://syntax-platform.github.io/syntax-dev/). Pull requests: [#50](https://github.com/syntax-platform/syntax/pull/50) (plan), [#51](https://github.com/syntax-platform/syntax/pull/51) (parity harness), [#52](https://github.com/syntax-platform/syntax/pull/52) (monorepo move). The `baseline-original` tag points at `eb8d86022c27327f622eb93d866711a43315e5cb` and is on GitHub.

- **Baseline against itself, twice:** `pnpm test:parity` builds the original, serves the build, and runs every tier twice. On `a9332ef`, the CI job "Parity with the original" (run [46287456498](https://github.com/syntax-platform/syntax/actions/runs/46287456498)) passed on Linux. Locally on Windows the gate also passed. Goldens over 23 lessons, 335 scenes, 59 answers and 128 pages matched: mathParser 1,079 cases, geometry 335, labelLayout 335, pageRules 128, worksheet 128, sema 169. The traces matched: `sema-home` 211 frames and `graph-drag-lesson-1` 132 frames. The 16 screenshot pairs had 0 changed pixels.
- **The harness catches real changes:** a 1-pixel viewport change failed 335 geometry and 332 label cases. A spline tension change failed all 169 Sema cases, a tolerance change 19 grading cases, a page-rule change 51 page cases, and an emptied snap-samples branch 335 geometry cases. A 1% spring change failed the drag trace at frame 1, and a different blink seed failed the Sema trace at frame 189.
- **App build unchanged:** the pnpm build of the moved app is byte-identical to the npm build from before the move: 48 files with the same names, and `diff -rq` found no differences. Home, Library, Settings, Profile and Extensions, in light and dark at desktop and mobile widths, compared to the pre-move build: 20 screens, 0 changed pixels.
- **Current tests unchanged:** CI on `a9332ef` ("Typecheck, unit tests & build", run 46287456498) passed unit tests, build, docs build and end-to-end tests. Locally, unit tests passed 54 of 54. End-to-end passed 20, with 1 optional test skipped, as before the move.
- **Dev deploy works:** "Deploy Dev on demand" run [46287483455](https://github.com/syntax-platform/syntax/actions/runs/46287483455) built with pnpm from `app/dist` and published. `curl https://syntax-platform.github.io/syntax-dev/release-commit.txt` returns `a9332efec55381cd70c3303f31120b6d60e5cabf`. All 20 app screens loaded on live Dev in Chromium with 0 page errors. The PR preview of #52 also deployed from the new layout.
- **Independent reviews:** Codex reviewed the harness and found one false pass plus five gaps, all fixed in `f62cddb`. Codex reviewed the move and found four issues: three were fixed in `1c582dd`, and the docs-site lockfile drift was accepted and documented in #52. A Codex recheck on `a9332ef` confirmed seven findings fixed, the accepted docs lockfile drift documented, and two partly fixed. Comparing two deliberately shortened screenshot captures now needs an explicit `--partial` (this pull request). A Ctrl+C during a running capture still waits for that child process; it reaches the child directly, so this is accepted. Old-format traces do not match new ones; that has no effect, because the gate always captures both sides fresh.
- **Browser CI follow-up:** [PR #56](https://github.com/syntax-platform/syntax/pull/56) runs the full browser suite in four shards each on Firefox and Chromium, with the published MPM2D archive tested against a production Dev build in every loading path, theme, and viewport. The [first complete run](https://github.com/syntax-platform/syntax/actions/runs/46292124629) passed in 1 minute 52 seconds, compared with [2 minutes 58 seconds before the change](https://github.com/syntax-platform/syntax/actions/runs/46289227453). The parity gate still matched both traces and all 16 screenshot pairs exactly. The host update fixture now keeps the first build's hashed assets available during the swap, which addresses the intermittent `ENOENT` seen on #50.
- **Carried forward:** the component harness (tier 3) comes with the first moved package (DECISIONS B4). Dev's docs still come from the last Nightly, because the on-demand Dev deploy keeps the deployed docs; the next Nightly rebuilds them from the new layout.

## S0.5 progress

**1. Contracts** (#55, merged). The first pull request adds the extension and lesson contracts. On Windows, `pnpm typecheck` checked both packages, `pnpm test:unit` passed 67 tests including the message catalogue check, and `pnpm build` built the app. The manifest parser reports invalid required and optional fields in one pass.

The first Linux CI run stopped before typechecking because Bash expanded the pnpm workspace filter. The script now quotes the filter so pnpm receives it as one argument.

**2. Diagnostics spine.** `app/src/core/diagnostics/` adds the `SyntaxEvent` log (in-memory ring of 5,000, folding of repeats within 60 seconds, 100 lines per 10 seconds for each extension), info-and-above persistence in IndexedDB (7 days or 50,000 events), and the boot journal: one record per page load, a Web Lock held for the page's life, and the pure start decision from spec 03 section 5.3. `window.__syntax.diagnostics()` returns one copyable snapshot. Every key is scoped to the channel, because Stable and Dev share an origin. Checks: 11 unit tests on the log, the journal and every start-decision rule. The browser test `tests/e2e/diagnostics-journal.test.mjs` passed in Chromium and Firefox: a page that dies (closed with no clean close and no visibility change, as a kill would leave it) is found by the next start, two deaths in a row enter Safe Mode, Safe Mode lasts until the person leaves it, and a page open in another tab is not counted as dead. Nothing reacts to Safe Mode yet; the runtime (pull request 3) obeys the decision and adds Leave Safe Mode.

**3. Runtime core.** `app/src/extensions/v1/` installs, runs and stops `.syntax` extensions. If one fails, the rest of Syntax keeps working. Safe Mode pauses every extension system, and `#/recovery` works without the app. `tests/e2e/runtime-v1.test.mjs` passes its 8 checks on a production build in Chromium and Firefox. The engine has no install button yet (pull request 5). It does not resolve dependencies or limit extension styles to their own screens yet (S2).

Two runtime follow-ups remain. S2 will keep source maps and stack ownership after an extension stops. S6 will hash large files in pieces.

The stage remains in progress. Its end-to-end gate requires the install and recovery paths, the original choice control, and the authoring tools on Windows, Linux, and the exact Syntax Dev build.

## Block catalogue for S12

Ranked by an industry study of which interactions matter most (breadth, frequency, how foundational). Every block is an original Syntax implementation:

1. Multiple choice  2. Build an expression with tiles  3. Multi-select  4. Enter a math answer  5. Fill blanks from option banks  6. Move points on a coordinate graph  7. Fill numeric blanks  8. Place points on a number line  9. Construct a line with control points  10. Build a model from a word problem  11. Build a program with blocks  12. Transform an equation step by step  13. Shade parts of a shape  14. Adjust a graph with sliders  15. Complete a program with dropdowns  16. Graph an inequality on a number line  17. Manipulate algebra tiles  18. Choose a matching diagram  19. Adjust a ratio model  20. Adjust a percentage bar  21. Explore an execution timeline  22. Manipulate a geometry diagram  23. Drag a diagram handle  24. Transform a figure on a coordinate graph  25. Adjust color channels

Several already exist in the original MPM2D code (choice, multi-choice, math input, coordinate graph, plan ordering) and move with parity in S4 and S5; the rest are new in S12.
