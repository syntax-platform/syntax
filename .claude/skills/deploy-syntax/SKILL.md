---
name: deploy-syntax
description: Safe deployment and release protocol for Syntax across Dev (local), Beta (beta.syntax1.one + Railway beta), and Stable (app.syntax1.one + syntax1.one + Railway production). Always load before deploying, releasing, or promoting a build.
---

# Deploy Syntax

Syntax uses a strict three-channel release discipline modeled on T3 Code:

| Channel | Frontend | API + Postgres (Railway) | Who deploys & when |
| :--- | :--- | :--- | :--- |
| **Dev** | Local (`npm run dev`) | Local embedded Postgres (`.syntax-dev/`) | Automatic locally per worktree. Never hosted publicly. |
| **Beta** | `https://beta.syntax1.one/` (Cloudflare Pages `syntax-beta`) | `https://api.syntax1.one` (shared account + MCP server; Railway `beta` at `api-beta.syntax1.one` is for staging server/DB migrations) | Daily iteration, new features, and fixes. Safe to deploy after tests pass. |
| **Stable** | `https://app.syntax1.one/` (`syntax-app`) + `https://syntax1.one/` (`syntax-web`) | `https://api.syntax1.one` (Railway `production`) | **Owner-gated promotion only.** Never deploy casually alongside Beta. |

## Non-negotiable rules

1. **Default deploy target is ALWAYS Beta, never Stable.**
   - When asked to "ship this", "get this live", or "deploy", deploy to **Beta** (`beta.syntax1.one` + Railway `beta`) unless the owner explicitly asked for a **Stable release**.
   - Never deploy both Beta and Stable in the same routine turn.
2. **Stable promotion requires explicit owner approval.**
   - Before touching `syntax-app`, `syntax-web`, Railway `production`, or creating a `v*.*.*` release tag:
     1. Confirm the exact commit is already live and verified on **Beta**.
     2. Ask the owner explicitly in plain words: name the commit, summarize what learners will see, and ask *"Ready to promote this to Stable (`app.syntax1.one` + `api.syntax1.one`) as `vX.Y.Z`?"*
     3. Wait for their confirmation before running any Stable deploy or release command.
3. **Never ship Dev markers to Beta or Stable.**
   - Every build must pass `node scripts/check-build.mjs --public` (runs inside `npm run build` when `VITE_SYNTAX_CHANNEL=beta` or `stable`).
4. **Never deploy untested code.**
   - Run `npx tsc -b`, `npm test`, and (when `server/` or `packages/course/` changed) `cd server && npm run typecheck && npm test` before deploying.

## Deploying to Beta (routine)

### 1. Pre-flight verification

```bash
npx tsc -b
npm test
# When server/ or packages/course/ changed:
cd server && npm run typecheck && npm test && cd ..
```

### 2. Deploy backend changes (only if `server/` or `packages/course/` changed)

Stage and verify server/DB changes on Railway `beta` first:

```bash
railway up --detach -e beta -s syntax-server
```

Wait for `railway deployment list -e beta -s syntax-server --limit 2` to report `SUCCESS` and verify:

```bash
curl -fsS https://api-beta.syntax1.one/health
```

Promoting server code to `production` (`https://api.syntax1.one`) requires explicit owner approval because both Stable and Beta learners share it.

### 3. Build and deploy frontend to Cloudflare Pages `syntax-beta`

```bash
COMMIT="$(git rev-parse --short HEAD)"
SYNTAX_ADDRESS="https://syntax1.one/" \
VITE_SYNTAX_CHANNEL="beta" \
VITE_SYNTAX_COMMIT="$COMMIT" \
VITE_CLERK_PUBLISHABLE_KEY="<publishable-key>" \
VITE_SYNTAX_SERVER_URL="https://api.syntax1.one" \
VITE_SYNTAX_CONNECT_URL="https://api.syntax1.one/mcp" \
npm run build

wrangler pages deploy dist/app --project-name=syntax-beta --branch=main
```

### 4. Verify live Beta

Confirm `https://beta.syntax1.one/` returns HTTP 200 and `<meta name="syntax-build" content="<COMMIT>">`.

## Promoting to Stable (owner-approved release only)

Only run after explicit owner approval on a commit already verified on Beta:

1. **Preferred path (GitHub Release workflow):**
   - Cut a clean release on `main` (merge verified PR, bump `package.json` version if needed, push tag `vX.Y.Z` or run `.github/workflows/release.yml` with `channel=stable`).
   - This automatically runs `scripts/generate-release-notes.mjs`, publishes the GitHub Release (so **What's New** syncs automatically via `scripts/sync-whats-new.mjs`), and deploys `syntax-web` (`syntax1.one`) + `syntax-app` (`app.syntax1.one`).
2. **Backend promotion (if `server/` or `packages/course/` changed since last Stable):**
   - Deploy Railway `production`: `railway up --detach -e production -s syntax-server`.
   - Verify `https://api.syntax1.one/health` returns `{"ok":true,"db":"ok"}`.
3. **Direct Cloudflare fallback (only if GitHub Actions is unavailable and owner confirmed):**
   - Build with `VITE_SYNTAX_CHANNEL=stable`, `VITE_SYNTAX_SERVER_URL=https://api.syntax1.one`, `VITE_SYNTAX_CONNECT_URL=https://api.syntax1.one/mcp`.
   - Deploy `syntax-app` (`dist/app`) and `syntax-web` (staged `dist/` without `app/` and `mcp-app/`).
   - Verify `https://syntax1.one/`, `https://app.syntax1.one/`, and `https://api.syntax1.one/health`.

## Labs gating discipline

Unfinished or experimental UI/features belong behind `src/site/core/labs.ts` (`defaultEnabled: false`) so Beta and Stable code stay cleanly separated and reversible without long-lived feature branches:
- Register the flag once in `LABS` (`src/site/core/labs.ts`) with plain-English `title` and `description`.
- Gate call sites through `useLab('<flagId>')` or `isLabEnabled('<flagId>')`.
- Never ship an unfinished visual experiment enabled by default; let learners opt in via **Settings -> Labs**.
