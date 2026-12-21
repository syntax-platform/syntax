# Automated Release Notes and What's New

GitHub Releases and Syntax's in-app What's New feed share one automated pipeline so new features from merged pull requests show up in both places without manual copying.

## How it works

1. **Pull requests to GitHub Releases (`scripts/generate-release-notes.mjs`).** When a release runs in `.github/workflows/release.yml`, the generator reads commits and pull request metadata (including contributor GitHub logins), summarizes user-facing outcomes using Syntax's current product names (`Home`, `Library`, `Community`, `Create`, `Canvas Workspace`, `Lesson Player`, `Sema`, `Extensions`, `MCP Connect`), credits `@author` handles on each highlight, and appends the full changelog.
2. **GitHub Releases to What's New (`scripts/sync-whats-new.mjs`).** Before CI builds Beta or Stable, `scripts/sync-whats-new.mjs` fetches published GitHub Releases from `syntax-platform/syntax` (skipping legacy `v*-nightly.*` pre-rebuild tags), converts each release's highlights and `@author` credits into `Change` entries, and writes `src/site/whatsNew/generatedReleases.json`. If offline or no matching releases exist yet, it keeps `[]` so builds never fail.
3. **Version 0 and version badges (`src/site/whatsNew/`).** `changes.ts` prepends `generatedReleases.json` ahead of the curated foundation updates (including Version 0, `v0.0`). Both the What's New sheet and `/whats-new` page display each update's version pill beside its date and show `@author` badges when present.

## Other ways rejected

- **Fetching the GitHub API live in the learner's browser.** Adds unauthenticated rate-limit failures, network latency, and third-party dependency inside the app. Syncing at build time keeps the app fast, offline-safe, and free of runtime API failures.
