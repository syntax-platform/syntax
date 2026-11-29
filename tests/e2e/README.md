# Browser tests

Install the Playwright builds of Chromium and Firefox. On Linux, pass `--with-deps` to each install command if you also need the system libraries.

```sh
pnpm exec playwright-core install --only-shell chromium
pnpm exec playwright-core install firefox
pnpm test:e2e --browser firefox --with-course
pnpm test:e2e --browser chromium --with-course
```

Set `SYNTAX_E2E_PINNED=1` to use the Playwright Chromium build as CI does. By default, local Chromium runs use a system Chrome, Chromium, or Edge installation. `SYNTAX_E2E_BROWSER` can point to a specific Chromium binary. Firefox uses the Playwright build.

Pass filenames to run a subset, or use `--shard INDEX/COUNT` to run one piece of the suite. To list its test files without starting a browser, add `--list`.

```sh
pnpm test:e2e --browser firefox mods-v3.test.mjs
pnpm test:e2e --browser firefox --shard 1/4 --with-course
```

GitHub Actions runs all four shards on each browser. Every file runs on both engines, including the published MPM2D archive. `--with-course` downloads that release and verifies its SHA-256 before use. In CI, the course tests use a production Dev build under `/syntax-dev/`. They install by file and URL and open the real graph, walkthrough video, and scratchpad. Each browser runs all eight combinations of loading path, viewport, and theme.

Set `SYNTAX_E2E_BUILD_COURSE_HOST=1` to run the same production course checks locally.

The scheduler assigns the longest files first to the runner with the least estimated work. Files within a shard run one at a time so their Vite caches and output folders cannot interfere. Its initial weights use the serial CI suite and the measured course test. Update `timings.json` with recent CI timings when one runner consistently finishes last. The scheduling pattern comes from [T3 Code](https://github.com/pingdotgg/t3code/blob/main/apps/server/src/testUtils/weightedShardSequencer.ts).

Type checks, unit tests, application builds, documentation builds, and the original screenshot and behavior parity gate run alongside the browser suite. `CI checks` requires each of them to pass. Failed browser shards attach their logs to the workflow run.
