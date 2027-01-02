---
name: railway
description: >
  Operate Syntax's Railway infrastructure: manage the syntax project,
  production environment, syntax-server and Postgres services,
  environment variables, custom domain (api.syntax1.one),
  deployments, and logs. Use whenever deploying, debugging, or configuring
  Syntax's course server or Postgres database on Railway.
license: MIT
allowed-tools: Bash(railway:*), Bash(curl:*)
---

# Railway in Syntax

Adapted from the official Railway agent skill (`railwayapp/railway-skills`: `use-railway`, MIT License). Tailored to Syntax's `server/` container and managed Postgres setup (see also `docs/running/railway.md`). For anything not covered here, get Railway's own skill from https://github.com/railwayapp/railway-skills.

## Syntax Railway topology

- **Project:** `syntax` (`ebb160a6-8f56-4c58-b3a7-076bac7f2e05`)
- **Build:** Root `Dockerfile` running `server/` on port `8787`; its settings are on the Railway service ([docs/running/railway.md](../../../docs/running/railway.md), section 3). Migrations in `server/drizzle/` run automatically on container start.
- **Local Dev:** `npm run dev` uses a local course server inside `.syntax-dev/` and never talks to Railway.

| Environment | Channel | Railway domain | Custom domain | Git branch |
|---|---|---|---|---|
| `production` | Beta and Stable | `https://syntax-server-production.up.railway.app` | `https://api.syntax1.one` | `stable` |

It has a **Postgres** service and a **syntax-server** service.

## Common Railway CLI operations

Always pass explicit `--environment` and `--service` flags instead of relying on ambient linked context, or inspect context first with `railway status --json`.

```bash
# Check linked project, environment, and service
railway status --json

# Tail or inspect runtime logs
railway logs --service syntax-server --environment production

# View or set environment variables
railway variables --service syntax-server --environment production
railway variables set KEY=VALUE --service syntax-server --environment production

# Deploys come from GitHub: production follows the branch stable (docs/running/releases.md).
# Never `railway up`: a server uploaded by hand reports "commit": null on /health.

# Bind a custom domain
railway domain api.syntax1.one --service syntax-server --environment production --port 8787
```

## Required environment variables on `syntax-server`

- `PORT`: `8787`
- `DATABASE_URL`: `${{Postgres.DATABASE_URL}}`
- `CLERK_JWT_KEY`: Clerk instance JWKS public key in PEM format
- `SYNTAX_SERVER_URL`: Public server URL for the environment (`https://api.syntax1.one`)
- `SYNTAX_SITE_URL`: Public web app URL for the environment (`https://beta.syntax1.one`)
- `SYNTAX_ORIGINS`: Comma-separated allowed browser origins (no trailing slash)
- `SYNTAX_ADMIN_USER_IDS`: Optional comma-separated Clerk user IDs for Official maker checks
- `SYNTAX_RATE_LIMIT_MAX`: Optional requests per IP per minute (default `240`, `0` disables)

## Safety rules

- Never deploy unreviewed changes to `production` without explicit approval.
- Never point anything but `production` at its `DATABASE_URL`.
- Do not push to `main` or `stable`, or push release tags (`v*`): `stable` is what Railway `production` deploys.

## Verify a deployment

```bash
# 1. Health check (expect {"ok":true,"db":"ok","commit":"<the commit you expect>"})
curl -fsS https://api.syntax1.one/health

# 2. Community endpoint (expect HTTP 200 with courses/subjects/total)
curl -fsS https://api.syntax1.one/api/community | head -c 300
```

Confirm the matching frontend build uses `VITE_SYNTAX_SERVER_URL` pointing to the verified domain.
