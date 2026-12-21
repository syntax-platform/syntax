# Automated Release Notes and What's New

GitHub Releases and Syntax's in-app What's New feed share one automated pipeline so new features from merged pull requests show up in both places without manual copying.

## How it works

1. **Pull requests to GitHub Releases (`scripts/generate-release-notes.mjs`).** When a release runs in `.github/workflows/release.yml`, the generator reads commits and pull request metadata (including contributor GitHub logins), summarizes user-facing outcomes using Syntax's current product names (`Home`, `Library`, `Community`, `Create`, `Canvas Workspace`, `Lesson Player`, `Sema`, `Extensions`, `MCP Connect`), credits `@author` handles on each highlight, and appends the full changelog.
2. **GitHub Releases to What's New (`scripts/sync-whats-new.mjs`).** Before CI builds Beta or Stable, `scripts/sync-whats-new.mjs` fetches published GitHub Releases from `syntax-platform/syntax` (skipping legacy `v*-nightly.*` pre-rebuild tags), converts each release's highlights and `@author` credits into `Change` entries, and writes `src/site/whatsNew/generatedReleases.json`. If offline or no matching releases exist yet, it keeps `[]` so builds never fail.
3. **Version 0 and versions (`src/site/whatsNew/`).** `changes.ts` puts `generatedReleases.json` ahead of the curated foundation updates (including Version 0, `v0.0`), skipping any id already listed. Each update with a version shows it as a quiet word after its day ("21 December 2026 · v0.1"), and a point with `authors` ends with a plain credit ("by @name", each name linking to that person's GitHub page).

## How it looks

What's New reads like a short letter, not a dashboard. The pop-up and the page share the same parts and keep to type, space and one hairline.

- **The page.** Each update is a row: on a desk its day (in ink) and version (subtle, smaller) sit in a narrow left column that stays in view while the update's parts scroll past; on a phone they share one line above the parts. Updates are split by a single hairline. There is no timeline, no dots, no card frames and no Latest badge: the newest is simply first.
- **The pop-up.** The latest update only: its day and version on one muted line, then its parts, with See All Updates opening the page.
- **No motion.** Nothing on either animates, so reduced motion needs nothing extra.
- **Wording.** Every point follows the curated voice: a lead of a few words, then one plain sentence about what the learner can do now. Release names and generated summaries are rewritten to that voice before they ship, never pasted as they come.

## Other ways rejected

- **Fetching the GitHub API live in the learner's browser.** Adds unauthenticated rate-limit failures, network latency, and third-party dependency inside the app. Syncing at build time keeps the app fast, offline-safe, and free of runtime API failures.
- **Pills for the version, Latest and each author.** Tried in the first release (`71a7c1eb3`). Three kinds of badge beside every day and line made the page busy and read as generated; plain text says the same with less.
- **A timeline with dots and framed cards.** The page's first look. The rail, dots and frames repeated what the order and the hairline already say.
