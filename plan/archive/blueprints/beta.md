# Syntax Beta

> Superseded by [release-channels.md](release-channels.md) (DECISIONS N170): Dev is now local-only (no hosted `syntax-dev` repo), and Beta is Syntax's nightly-equivalent channel with its own Railway `beta` environment (`https://syntax-server-beta.up.railway.app`).

The owner wants a Beta channel they can open, "the way T3 Code has nightly and stable". T3 Code builds a nightly from every new commit and promotes a stable only from a build nightly users already ran. Syntax originally had Dev (nightly, `release.yml`, at `/syntax-dev/`) and Stable (numbered tags, `/syntax/`). Beta now serves as that nightly-equivalent pre-release channel at `https://syntax-platform.github.io/syntax-beta/`. A leaf part.

## How it works

`.github/workflows/beta.yml`. Pushing a commit to the branch `beta` builds it and replaces what Beta shows:

```sh
git push origin <commit>:refs/heads/beta
```

1. **build**: install (which brings Syntax's courses), run every test, build with `VITE_BASE=/syntax-beta/`, `VITE_SYNTAX_CHANNEL=beta`, the public Clerk key, and `vars.SYNTAX_BETA_SERVER_URL` as the course server when it is set. The commit goes in `beta-commit.txt`.
2. **publish**, in the `syntax-beta` environment that holds `SYNTAX_BETA_DEPLOY_KEY` (made 2026-11-28, with write access to syntax-platform/syntax-beta): clone its `gh-pages`, replace everything but its README, commit, push. GitHub Pages serves it within a minute or two.

A newer push cancels a build still running. Nothing else starts it: no schedule, no tag, and a manual run would need the file on `main`, which only `release.yml`'s work touches.

## What already exists, checked 2026-12-19

The repository syntax-platform/syntax-beta with Pages on `gh-pages` (today a placeholder page), the variable `SYNTAX_BETA_ORIGIN`, the environment `syntax-beta` with the deploy key secret, and the app's channel code, which already reads `beta` (`src/site/core/channel.ts`). No branch `beta` exists, so nothing runs until one is pushed.

## The course server

At most about twenty people, so one Railway service is enough for Dev, Beta and Stable, as the server already allows a list of origins. Beta's builds and Stable's are on the same address (`syntax-platform.github.io`), so `SYNTAX_ORIGINS` needs nothing new. Set `SYNTAX_BETA_SERVER_URL` to that service's address to switch the server on for Beta. A second Railway service only for Beta would need its own database and Clerk settings for no gain at this size.

## A trap that comes with the address

Stable, Dev and Beta share one browser storage, because they share one address. A Beta build that saves a new shape of progress is read by Stable in the same browser. The rule that every reader keeps every older shape (AGENTS.md, "Losing saved progress") already covers Stable reading what Dev wrote; it covers Beta the same way. A newer shape written by Beta and read by an older Stable is the case to test before pushing a Beta whose saved data changed.

## Other ways

- **Beta in `release.yml` as a third channel.** The same file builds all three, but that file must not be edited.
- **Beta as every merge into `next`.** No choice of commit; Dev already follows the newest work.
- **Railway hosting the Beta site.** A second host for static files GitHub Pages already serves.
