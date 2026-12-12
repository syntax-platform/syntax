# Seeing problems on Dev

The question is what moved between a click and the next screen. A stack trace alone cannot answer it.
Use native performance entries plus a bounded recording of visible rectangles. Keep the existing Hono
and Drizzle service. No new runtime dependency, vendor endpoint or replay service.

## Options

Weight below is incremental browser work. SDK sizes depend on imports, integrations and compression.

| Option | Signal | Weight | Privacy and operations |
| --- | --- | --- | --- |
| [rrweb](https://github.com/rrweb-io/rrweb) | DOM snapshots and mutations, interactions | Recorder plus separate replay bundle | Strong fidelity, but text masking alone leaves attributes, styles and resource URLs to filter. Host storage and isolate replay. |
| [Sentry SDK and GlitchTip](https://glitchtip.com/sdkdocs/javascript/) | Exceptions, breadcrumbs and traces | SDK plus optional integrations | Scrub payloads and URLs. Operate another service. Errors alone miss collisions. |
| [OpenReplay](https://docs.openreplay.com/deployment/) | Session replay and network context | Tracker and replay infrastructure | Configure redaction, run and upgrade a separate stack. |
| [web-vitals](https://github.com/GoogleChrome/web-vitals) | CLS, INP and LCP | Small metrics library | Low upkeep, still needs transport. Aggregates can hide an individual bad transition. |
| [OpenTelemetry](https://opentelemetry.io/docs/languages/js/getting-started/browser/) | Distributed traces | SDK, instrumentation and exporter | Filter attributes and configure collection. No visual replay by itself. |
| Browser APIs | [Long frames](https://developer.mozilla.org/en-US/docs/Web/API/PerformanceLongAnimationFrameTiming), [shift sources](https://developer.mozilla.org/en-US/docs/Web/API/LayoutShift), [slow interactions](https://developer.mozilla.org/en-US/docs/Web/API/PerformanceEventTiming) | Zero SDK bytes | Feature detect each entry type. Sample frame gaps and stable element positions where unavailable. |

## Contract

Only an explicit dev build includes the collector. Copy known event kinds from the app log, never its
message, data, stack, extension, raw route or request. Keep viewport, coarse browser, theme, session,
page and opaque course and lesson references on each event. Use tag and ordinal to locate elements.
Keep no DOM strings, screenshots, input values, attributes or network bodies. A manual note uses a
small vocabulary of problem descriptions. Show the masked version before sending.

Sample after changes during idle time, with a cap on visible elements and a separate frame clock.
Measure overlaps between unrelated controls and text, clipping, and obstruction at scroll origin.
Treat these as leads. Transitions, decorative layers and deliberate clipping can trigger them.
Playback shows geometry and timing. It cannot reproduce colours, glyphs, canvas contents or every
frame of a compositor animation. A diagnostic timeline is separate from the course change log.

Batch nearby failures, bound the offline queue and expire old entries. Enable collection explicitly
on the server for one Dev origin. Limit bytes, rate and lifetime. Read access needs a server-only
review credential supplied at read time. Never embed it in a build. Render only checked geometry
and plain text, never replay executable content. Check browser and server tests before rollout.

## Operation

- Build the website with VITE_SYNTAX_CHANNEL=dev. Set VITE_SYNTAX_SERVER_URL to the HTTPS
  Syntax server origin or proxy /api/reports on the same origin. Use a separate Dev origin.
- Run the server from the checkout with Node 26 and the course package built. The new Drizzle
  migration runs on startup. Include src/site/core/dev/reports/reportFormat.ts and
  reportVocabulary.ts if packaging only the server files. They use no browser or npm APIs.
- Set SYNTAX_REPORT_ORIGIN to the exact Dev origin, also in SYNTAX_ORIGINS. Give the server
  and trusted reviewers a random SYNTAX_REPORT_READ_KEY of at least 32 characters via a secret
  manager. Never use a VITE_ variable for it. Missing configuration disables both endpoints.
- The read key grants access to all reports. Use only HTTPS outside loopback. Writes are anonymous.
  An origin check prevents cross-site browser writes. A non-browser client can forge Origin.
  Enforce a request limit at the proxy as well. Set a 256 KiB body ceiling and avoid logging
  request bodies, query strings and authorization headers. Monitor database size.
- Hono limits submissions to 60 per minute per process. Reports expire after seven days.
  Startup and hourly sweeps delete old rows. Keep backup retention consistent with that policy.
  A browser retries on reload, reconnect and every minute while open. Up to eight reports wait
  on device, discarded on retry after 24 hours. With storage disabled they last only in memory.
- Open Logs then Reports in Dev, or load #/dev/reports directly. Enter the read key and list
  reports. Select a log line to seek and highlight a box. The list shows the latest 100 reports.
  The command uses SYNTAX_SERVER_URL and SYNTAX_REPORT_READ_KEY from the environment.
  Run `npm run reports -- list` and `npm run reports -- show <id>`.

## Repeat the checks

From the root install both lockfiles, run `npm --prefix server run course` and install the
Playwright Chromium and Firefox binaries. Leave the website server URL and Clerk key empty.
With VITE_SYNTAX_CHANNEL=dev, run `npx vite build --outDir .devbuild` and
`node server/test/verify-reports.mjs`. The harness starts a temporary loopback server on port 18149
with an in-memory database and an ephemeral read key. It reads the five failures per browser
through the command and checks offline delivery and playback. Run
`node server/test/verify-reports.mjs .devbuild` for the screen survey. A pre-change Dev build in
.baseline can be measured with `node server/test/verify-reports.mjs .baseline perf`.
