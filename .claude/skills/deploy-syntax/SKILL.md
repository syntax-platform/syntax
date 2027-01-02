---
name: deploy-syntax
description: Safe deployment and release protocol for Syntax across Dev (local), Beta (beta.syntax1.one + syntax1.one + Railway production) and Stable (closed until 1.0). Always load before deploying, releasing, or promoting a build.
---

# Deploy Syntax

Every hosted deploy is a release made by `.github/workflows/release.yml`. Read [docs/running/releases.md](../../../docs/running/releases.md) first: it has the numbers, the channels and the checks.

| Channel | Website | Course server (Railway) | How it ships |
|---|---|---|---|
| **Dev** | `npm run dev` | Local embedded Postgres (`.syntax-dev/`) | Never hosted. |
| **Beta** | `https://beta.syntax1.one/` (`syntax-beta`), `https://syntax1.one/` (`syntax-web`) and, unless it is turned off, `https://app.syntax1.one/` (`syntax-app`) | `production` (`https://api.syntax1.one`), following the branch `stable` | By itself once a day, from the newest commit on `main`, after its tests and a rehearsal. |
| **Stable** | Takes over `app` and `syntax1.one` when it opens | The same as Beta | Closed until 1.0. |

## Rules

1. **Shipping a change means merging it to `main`.** The merge releases nothing; it is on Beta the next morning.
2. **Beta is what people use.** Push one sooner with `gh workflow run release.yml --ref main -f channel=beta` when the owner asks, or for a fix that cannot wait. If a Beta is bad, go back first and mend after: `gh workflow run back.yml --ref main`.
3. **Never by hand:** `railway up`, `wrangler pages deploy`, a push to `stable`, a pushed `v*` tag, or opening Stable without the owner's yes. A server uploaded by hand answers `"commit": null` on `/health` and nobody can tell what it runs.
4. **Never ship Dev markers.** `npm run build` with `VITE_SYNTAX_CHANNEL=beta` or `stable` runs `scripts/check-build.mjs`, which proves Dev's account and home are not in the bundle.

5. **Never release without saying what is new.** Write it with the skill [write-an-update](../write-an-update/SKILL.md), in the same pull request as the change. A Beta whose run warns that nobody did is told to everybody in the titles of its commits.
6. **`app.syntax1.one` is turned off and on** with `npm run running -- app beta --go` (or `app shows`), when the owner asks. What is on, what it costs and every other switch is there too: [whats-running.md](../../../docs/running/whats-running.md). While off, its links lead to `beta.syntax1.one` and saved work comes along: [addresses.md](../../../docs/running/addresses.md).

## The number

Every release until 1.0 aims at `1.0.0` and is counted: `1.0.0-beta.4`. The workflow chooses it. Nobody raises `version` in `package.json` before Stable opens.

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
- Server: `curl -fsS https://api.syntax1.one/health` reports the commit in `commit`.
- Website: the page's `<meta name="syntax-build">` is the release's commit, and **Settings, About** shows the release.
- If a release fails, its GitHub release is not published. A failure in the tests or the rehearsal leaves Beta as it was: mend it with a new merge. A Beta that cannot be opened goes back by itself.

## Testing the workflow itself

`gh workflow run release.yml --ref <branch> -f channel=preview` runs every check and makes a draft release without deploying anything. Delete the draft afterwards (`gh release delete <tag> --yes`).

## Labs gating discipline

Unfinished or experimental UI belongs behind `src/site/core/choices.ts` (`rollout: 'opt-in'`, then `'beta'` once Beta should run it by default), so a change can merge without everybody seeing it before it is ready:
- Register the flag once in `LABS` with a plain-English `title` and `description`.
- Gate call sites through `useLab('<flagId>')` or `isLabEnabled('<flagId>')`.
- Never ship an unfinished experiment switched on; learners opt in through **Settings, Labs**.
