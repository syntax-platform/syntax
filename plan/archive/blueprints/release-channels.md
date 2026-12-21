# Release Channels

Syntax uses three channels modeled on T3 Code's channel split: local **Dev**, hosted **Beta** (nightly-equivalent), and hosted **Stable** (production). This replaces the earlier `syntax-dev` hosted nightly channel (`plan/blueprints/beta.md`, DECISIONS N170).

## The three channels

1. **Dev (local testing only).** Runs from `npm run dev` on the contributor's machine, with per-worktree isolated state in `.syntax-dev/` and its own local dev account (`plan/blueprints/dev-home.md`). There is no hosted `syntax-dev` repository and no CI job deploying Dev builds to GitHub Pages.
2. **Beta (nightly-equivalent).** Hosted on Cloudflare Pages at `https://beta.syntax1.one/` (project `syntax-beta`, with GitHub Pages fallback at `https://syntax-platform.github.io/syntax-beta/`) with its own Railway `beta` environment (`https://api-beta.syntax1.one` / `https://syntax-server-beta.up.railway.app`, isolated managed Postgres + `syntax-server`). Built by `.github/workflows/beta.yml` on push to `beta`, on a 6-hour schedule, or by manual `workflow_dispatch`. Uses `VITE_SYNTAX_CHANNEL=beta` and `VITE_SYNTAX_SERVER_URL` pointing to Railway's `beta` server.
3. **Stable (production).** Hosted on Cloudflare Pages at `https://syntax1.one/` (`syntax-web`) and `https://app.syntax1.one/` (`syntax-app`, no `/app` path) with Railway's `production` environment (`https://api.syntax1.one` / `https://syntax-server-production.up.railway.app`, isolated managed Postgres + `syntax-server`). Built by `.github/workflows/release.yml` on numbered `v*.*.*` tags or manual `workflow_dispatch` (`channel=stable`). Uses `VITE_SYNTAX_CHANNEL=stable` and `VITE_SYNTAX_SERVER_URL` pointing to Railway's `production` server. A `preview` dispatch option remains for draft dry-run release artifacts that never deploy.

## Isolation and safety

- **Dev never leaks into Beta or Stable.** `scripts/dev-home.mjs` (`holdsDevHome`) includes Dev's account and home only for `dev`/`local` builds, and `scripts/check-build.mjs` runs at the end of every `npm run build` to prove Beta and Stable bundles contain none of Dev's markers.
- **Beta data never touches Stable data.** Railway `beta` and `production` each run their own managed Postgres service and `syntax-server` container (`docs/running/railway.md`).
- **Browser storage compatibility stays intact.** Because Beta and Stable share `syntax-platform.github.io` until custom domains split them, saved progress readers must continue reading older shapes (`src/site/core/storage/saved.ts`).

## Other ways rejected

- **Keeping a hosted `syntax-dev` repo alongside Beta and Stable.** Two pre-release hosted sites duplicated effort and kept a Dev build on a public URL when Dev is meant for local worktree testing.
- **Sharing one Railway Postgres database between Beta and Production.** Schema changes or test courses in Beta would pollute live Stable learners.
