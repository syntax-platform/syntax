# Original Syntax parity checks

These checks compare code against the original app (tag `baseline-original`, commit `eb8d860`). They cover outputs, behavior, and pixels. Code moved out of the original must match it here before it is changed.

Run from the repository root with Node and Chromium. If Chromium is installed in a custom location, set `SYNTAX_E2E_BROWSER` to its executable path.

```sh
pnpm install
pnpm test:parity
```

`pnpm test:parity` runs `baseline-gate.mjs`. It checks out the original commit in a separate worktree, builds it, serves the production build, and runs every check below twice against the original itself. The dev server is not used: on a cold start it can reload the page while it prepares dependencies, which makes timing unrepeatable. Any difference fails the gate. That proves the checks are repeatable before they are used to compare anything. Reports are saved under `.parity/`, and `--port` selects another port if the default is busy.

CI passes `--parallel` to evaluate golden outputs and record both fixed-clock traces concurrently. Screenshot capture runs one browser at a time and still requires zero changed pixels.

## The checks

| Check | Script | What it compares |
|---|---|---|
| Golden outputs | `goldens.mjs` | Runs the original pure modules on inputs built from every lesson in the course: answer grading and parsing (the right answer, each common mistake, 20 malformed inputs, and 1,000 generated strings per answer), graph bounds, viewports, clipping and snapping, label placement, page rules, worksheet layout, and Sema's animation frames. Each side runs in its own process. Results must be identical, including `-0` and `NaN`. |
| Behavior traces | `trace.mjs`, `fixed-clock.js` | Opens the app on a clock that starts at zero and only moves when the test says so, drives a fixed pointer script, and after each scripted step records the drawn markup and the page text being traced. Playwright's built-in clock is not used, because it starts each page at a slightly different time. It covers Sema on Home (idle, cursor follow, poke) and a drag of the lesson 1 graph handle (fast flick, slow crawl, reversal, release). This catches tuning changes that screenshots miss. |
| Page screenshots | `capture.mjs`, `compare.mjs` | Home, Library, the Analytic Geometry outline, and the first lesson page in light and dark, at desktop and mobile widths. Each screen starts with fresh storage, the reduced-motion Home artwork, and a paused clock. The route, screen, and theme are checked before saving. A pass requires zero changed pixels. |

`sources.json` lists the modules the golden check loads. When a module moves, add its new path as `moved` and compare the moved copy against the original. In the moved layout, modules that have not moved yet load from the original checkout, so only moved modules come from this repository. Every module's source is logged as a `parity.goldens.module` line:

```sh
node tests/parity/goldens.mjs --a ../syntax-baseline --b . --b-layout moved
```

Traces and screenshots compare two captures the same way. Pass `--url` for each app and compare the folders:

```sh
node tests/parity/trace.mjs --url http://127.0.0.1:5190/ --out .parity/trace-original
node tests/parity/trace.mjs --url http://127.0.0.1:5189/ --out .parity/trace-candidate
node tests/parity/trace.mjs --a .parity/trace-original --b .parity/trace-candidate
```

Every script prints one JSON line per event. A golden or trace failure names the case or frame where results first differ, and a screenshot failure names the image and writes a difference image. Comparisons refuse folders from unfinished captures, and captures refuse to write into a folder that is not empty. The gate builds the original with its own dependencies, so Vite may write a temporary file inside the original's `node_modules`; tracked files are never changed.

## Checking that a change leaves the current app untouched

`targets-app.json` lists the current app's own screens: Home, Library, Settings, Profile, and Extensions. Use it for changes that must not alter what people see, such as moving files. Capture the build from before the change and the build from after it, then compare:

```sh
node tests/parity/capture.mjs --url http://127.0.0.1:5198/ --out .parity/app-before --targets tests/parity/targets-app.json
node tests/parity/capture.mjs --url http://127.0.0.1:5199/ --out .parity/app-after --targets tests/parity/targets-app.json
node tests/parity/compare.mjs --a .parity/app-before --b .parity/app-after --max-pixels 0
```
