---
title: Hosting Syntax on Railway
description: Run Syntax's course server and Postgres database on Railway for Beta and Production.
---

Syntax's backend (`server/`) runs as one always-on Node container beside Railway's managed Postgres database, using the root `Dockerfile` and `railway.toml`.

## Release environments

Railway hosts the two shared environments in project `syntax` (`ebb160a6-8f56-4c58-b3a7-076bac7f2e05`). Local **Dev** (`npm run dev`) runs its own isolated course server inside each worktree's `.syntax-dev/` directory and never uses Railway.

| Environment | Purpose | Railway domain | Custom domain | Deployed by |
|---|---|---|---|---|
| `beta` | Staging server with its own database | `https://syntax-server-beta.up.railway.app` | `https://api-beta.syntax1.one` | Railway, on every push to `main` |
| `production` | Unified account, courses & MCP API (shared by Stable & Beta web apps) | `https://syntax-server-production.up.railway.app` | `https://api.syntax1.one` | Railway, when a Stable release moves the branch `stable` |

Both **Stable** (`https://app.syntax1.one`) and **Beta** (`https://beta.syntax1.one`) web apps connect to `production` (`https://api.syntax1.one`), so learners keep the exact same account, AI connections, courses, and progress when switching between Stable and Beta. The `beta` Railway environment (`api-beta.syntax1.one`) has its own isolated Postgres database for staging server and migration changes before promoting them to `production`.

## 1. Create or duplicate an environment

1. In the Railway project, create or duplicate an environment (for example `railway environment new beta --duplicate production`).
2. Confirm the environment has both a **Postgres** database service and a **syntax-server** service.
3. Turn on Railway's automatic Postgres backups in the database service settings.

## 2. Set environment variables on `syntax-server`

Set these variables per environment on the `syntax-server` service:

| Variable | Value |
|---|---|
| `PORT` | `8787` |
| `DATABASE_URL` | Reference that environment's Postgres service (`${{Postgres.DATABASE_URL}}`) |
| `CLERK_JWT_KEY` | Clerk instance JWKS public key in PEM format |
| `SYNTAX_SERVER_URL` | Public server URL for this environment (`https://syntax-server-beta.up.railway.app` or `https://syntax-server-production.up.railway.app`, or the custom domain once bound) |
| `SYNTAX_SITE_URL` | Public web app URL for this environment (for example `https://syntax-platform.github.io/syntax-beta` for `beta`, or `https://syntax-platform.github.io/syntax` for `production`) |
| `SYNTAX_ORIGINS` | Comma-separated allowed browser origins (no trailing slash), such as `https://tjninjas-imac.javanese-mercat.ts.net,https://syntax-platform.github.io,https://i-am-drunk.github.io,http://localhost:5189` |
| `SYNTAX_ADMIN_USER_IDS` | Optional comma-separated Clerk user ids allowed to grant Official maker checks |
| `SYNTAX_RATE_LIMIT_MAX` | Optional requests per IP per minute (default `240`, `0` disables) |

Migrations in `server/drizzle/` run automatically when the container starts.

## 3. Deploys come from GitHub

Each environment's `syntax-server` builds from `syntax-platform/syntax` on GitHub: `beta` from `main`, `production` from the branch `stable`, which only the Stable release moves. Railway gives the server its commit (`RAILWAY_GIT_COMMIT_SHA`), `/health` reports it as `commit`, and `.github/workflows/release.yml` waits for it. Do not `railway up` by hand: a server uploaded that way reports `"commit": null`. See [Releasing Syntax](releases.md).

## 4. Bind custom domains

Custom domains are bound to Railway (`api-beta.syntax1.one` for Beta, `api.syntax1.one` for Production) with Cloudflare DNS (`CNAME` + `_railway-verify` `TXT`, DNS-only) and Cloudflare Pages hosting `syntax1.one` (`syntax-web`), `app.syntax1.one` (`syntax-app`), and `beta.syntax1.one` (`syntax-beta`):

```bash
railway domain api-beta.syntax1.one --service syntax-server --environment beta --port 8787
railway domain api.syntax1.one --service syntax-server --environment production --port 8787
```

Add the CNAME record Railway prints at your DNS provider. After TLS becomes active, update `SYNTAX_SERVER_URL` in each Railway environment and update the matching GitHub Actions repository variables (`SYNTAX_BETA_SERVER_URL` and `SYNTAX_PROD_SERVER_URL`).

## 5. Verify a deployment

1. Open `https://<domain>/health` and confirm `"ok":true`, `"db":"ok"` and the expected `commit` (`null` means the server was uploaded by hand).
2. Open `https://<domain>/api/community` and confirm HTTP `200` with `{"courses":[...],"subjects":[...],"total":...}`.
3. Confirm the matching frontend workflow builds with `VITE_SYNTAX_SERVER_URL` pointing to `https://<domain>`.
