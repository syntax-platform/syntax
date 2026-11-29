# Original Syntax screenshot check

Run from the repository root with Node and Chromium. If Chromium is installed in a custom location, set `SYNTAX_E2E_BROWSER` to its executable path.

```sh
npm ci
node tests/parity/baseline-gate.mjs
```

The gate checks out the original commit in a separate worktree and captures Home, Library, the Analytic Geometry outline, and the first lesson page in light and dark at desktop and mobile widths. Each screen starts with fresh browser storage. The capture uses the app's reduced-motion Home artwork and pauses the browser clock for a repeatable frame. It checks the route, screen, and theme before saving a screenshot.

The comparison counts changed pixels from the decoded PNGs. A passing comparison requires zero. Reports are saved under `.parity/`, and `--port` selects another port if the default is busy.
