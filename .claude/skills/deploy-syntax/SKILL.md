---
name: deploy-syntax
description: Safe deployment and release protocol for Syntax across Dev (local), Beta (beta.syntax1.one + Railway beta), and Stable (app.syntax1.one + syntax1.one + Railway production). Always load before deploying, releasing, or promoting a build.
---

# Deploy Syntax

Every hosted deploy is a release made by `.github/workflows/release.yml`. Read [docs/running/releases.md](../../../docs/running/releases.md) first: it has the numbers, the channels and the checks.

| Channel | Website | Course server (Railway) | How it ships |
|---|---|---|---|
| **Dev** | `npm run dev` | Local embedded Postgres (`.syntax-dev/`) | Never hosted. |
| **Beta** | `https://beta.syntax1.one/` (`syntax-beta`) | `beta` (`https://api-beta.syntax1.one`), a staging server with its own database | By itself, from every merge to `main`. |
| **Stable** | `https://app.syntax1.one/` (`syntax-app`) and `https://syntax1.one/` (`syntax-web`) | `production` (`https://api.syntax1.one`), following the branch `stable` | Only when the owner says yes. |

Both websites sign in to `https://api.syntax1.one`, so a production server deploy reaches Beta and Stable learners at once.

## Rules

1. **Shipping a change means merging it to `main`.** The merge cuts a Beta that deploys `beta.syntax1.one` and Railway `beta`. Do not deploy Beta by hand.
2. **Stable needs the owner's explicit yes.** Name the Beta (its number and commit) and what learners will see, and ask: "Ready to release this Beta as Stable vX.Y.Z (`app.syntax1.one`, `syntax1.one` and `api.syntax1.one`)?" Then start it: `gh workflow run release.yml --ref main -f channel=stable` (add `-f version=X.Y.Z` to choose the number).
3. **Never by hand:** `railway up`, `wrangler pages deploy`, a push to `stable`, a pushed `v*` tag, or a `channel=stable` run without that yes. A server uploaded by hand answers `"commit": null` on `/health` and nobody can tell what it runs.
4. **Never ship Dev markers.** `npm run build` with `VITE_SYNTAX_CHANNEL=beta` or `stable` runs `scripts/check-build.mjs`, which proves Dev's account and home are not in the bundle.

## Choosing the number

Beta and Stable share one number, as T3 Code's do: `0.2.0-beta.20261221.80` is a try at `0.2.0`, and Stable `0.2.0` ships that Beta's commit. The day and the run come from the workflow. You only ever choose the first three numbers, by raising `version` in `package.json` in the pull request itself (root and `server/`, with their lock files):

| The change | The number | What to do |
|---|---|---|
| Fixes and small improvements | `0.2.0` to `0.2.1` | Nothing: the next patch is chosen by itself after each Stable |
| A new look, a new part of Syntax, or a new database shape | `0.2.x` to `0.3.0` | Raise `version` to `0.3.0` once, in the first such pull request |
| The owner calls Syntax finished | `1.0.0` | Only when the owner says so |

Never raise it again while Betas of that number are still out: every merge makes the next Beta of the same number. Something not ready for everyone goes in Labs with `rollout: 'beta'` (`src/site/core/labs.ts`), which turns it on by default in Beta and leaves Stable as it is. Because Stable ships the same commit, that is what keeps an unfinished design out of it.

## Before merging

```bash
npx tsc -b
npm test
# When server/ or packages/course/ changed:
cd server && npm run typecheck && npm test && cd ..
npm run build
```

## After a release

- Watch the run: `gh run list --workflow release.yml --limit 3`, then `gh run watch <id>`.
- Server: `curl -fsS https://api-beta.syntax1.one/health` (Beta) or `https://api.syntax1.one/health` (Stable) reports the commit in `commit`.
- Website: the page's `<meta name="syntax-build">` is the release's commit, and **Settings, About** shows the release.
- If a release fails, its GitHub release is not published. Fix forward with a new merge, or ask the owner before re-running a Stable.

## Testing the workflow itself

`gh workflow run release.yml --ref <branch> -f channel=preview` runs every check and makes a draft release without deploying anything. Delete the draft afterwards (`gh release delete <tag> --yes`).

## Labs gating discipline

Unfinished or experimental UI belongs behind `src/site/core/labs.ts` (`rollout: 'opt-in'`, then `'beta'` once Beta should run it by default), so a change can merge (and reach Beta) without reaching Stable learners until it is ready:
- Register the flag once in `LABS` with a plain-English `title` and `description`.
- Gate call sites through `useLab('<flagId>')` or `isLabEnabled('<flagId>')`.
- Never ship an unfinished experiment switched on; learners opt in through **Settings, Labs**.
