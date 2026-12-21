---
title: Hosting Syntax on Railway
description: Run Syntax's course server and Postgres database on Railway for Beta and Production.
---

Syntax's backend (`server/`) runs as one always-on Node container beside Railway's managed Postgres database, using the root `Dockerfile` and `railway.toml`.

## Release environments

Railway hosts the two shared environments in project `syntax` (`ebb160a6-8f56-4c58-b3a7-076bac7f2e05`). Local **Dev** (`npm run dev`) runs its own isolated course server inside each worktree's `.syntax-dev/` directory and never uses Railway.

| Environment | Purpose | Railway domain | Custom domain | Git branch |
|---|---|---|---|---|
| `beta` | Server & DB staging sandbox | `https://syntax-server-beta.up.railway.app` | `https://api-beta.syntax1.one` | `beta` |
| `production` | Unified account, courses & MCP API (shared by Stable & Beta web apps) | `https://syntax-server-production.up.railway.app` | `https://api.syntax1.one` | `main` |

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

## 3. Connect GitHub autodeploys

Once the Railway GitHub App is installed on `syntax-platform/syntax`, connect each environment's `syntax-server` service to its branch so pushes deploy automatically:

```bash
railway service source connect --repo syntax-platform/syntax --branch beta --service syntax-server --environment beta
railway service source connect --repo syntax-platform/syntax --branch main --service syntax-server --environment production
```

Connect `production` to `main` only after the rebuild ships on `main` (while `main` still holds `baseline-original`, deploy with `railway up --service syntax-server --environment <env> --ci`). You can also connect the repo in the Railway dashboard under **syntax-server -> Settings -> Source -> Connect Repo**.

## 4. Bind custom domains

Custom domains are bound to Railway (`api-beta.syntax1.one` for Beta, `api.syntax1.one` for Production) with Cloudflare DNS (`CNAME` + `_railway-verify` `TXT`, DNS-only) and Cloudflare Pages hosting `syntax1.one` (`syntax-web`), `app.syntax1.one` (`syntax-app`), and `beta.syntax1.one` (`syntax-beta`):

```bash
railway domain api-beta.syntax1.one --service syntax-server --environment beta --port 8787
railway domain api.syntax1.one --service syntax-server --environment production --port 8787
```

Add the CNAME record Railway prints at your DNS provider. After TLS becomes active, update `SYNTAX_SERVER_URL` in each Railway environment and update the matching GitHub Actions repository variables (`SYNTAX_BETA_SERVER_URL` and `SYNTAX_PROD_SERVER_URL`).

## 5. Verify a deployment

1. Open `https://<domain>/health` and confirm `{"ok":true,"db":"ok"}`.
2. Open `https://<domain>/api/community` and confirm HTTP `200` with `{"courses":[...],"subjects":[...],"total":...}`.
3. Confirm the matching frontend workflow builds with `VITE_SYNTAX_SERVER_URL` pointing to `https://<domain>`.

## 6. Postgres backups and restore runbook

Syntax's production Postgres database holds every authored course, release history, AI connection, and normalized learner progress row. Keep automated backups enabled and test restores regularly in the `beta` environment before you ever need them in an incident.

### Automated backups on Railway

1. Open the Railway dashboard for project `syntax`, select the `production` environment, and open the **Postgres** service.
2. Open the **Backups** tab and enable scheduled backups:
   - **Daily backups**: keep at least 7 daily snapshots for quick rollback after a bad migration or accidental data corruption.
   - **Weekly backups**: keep at least 4 weekly snapshots for longer recovery windows.
   - **Monthly backups** (recommended when available on your plan): keep 3 monthly snapshots for archival safety.
3. Repeat with a shorter schedule (daily, 3 snapshots) on the `beta` Postgres service so staging data can be reset cleanly.
4. Always trigger a **manual on-demand backup** right before promoting any destructive or schema-changing Drizzle migration to `production`.

### Verifying a backup (restore drill in `beta`)

A backup you have never restored is not a backup. Run this check in `beta` (never `production`) after major schema changes and at least once a quarter:

1. In the Railway dashboard, select a recent backup from `production` (or export a logical dump via `pg_dump` below) and restore it into a scratch Postgres service or the `beta` environment's Postgres service.
2. Connect with `psql` using that staging database's connection string and verify table counts and integrity:
   ```bash
   psql "$STAGING_DATABASE_URL" -c "
     SELECT
       (SELECT count(*) FROM users) AS users,
       (SELECT count(*) FROM courses) AS courses,
       (SELECT count(*) FROM releases) AS releases,
       (SELECT count(*) FROM course_progress) AS course_progress,
       (SELECT count(*) FROM lesson_progress) AS lesson_progress,
       (SELECT count(*) FROM lesson_activity) AS lesson_activity,
       (SELECT count(*) FROM user_library) AS user_library,
       (SELECT count(*) FROM user_preferences) AS user_preferences;
   "
   ```
3. Point `beta` `syntax-server` at the restored staging database, check `/health` returns `{"ok":true,"db":"ok"}`, and verify `/api/community` and a signed-in `/api/progress` read return expected records.

### Restoring `production` during an incident

1. Pause incoming writes or scale `syntax-server` down during restore if a runaway job is mutating data.
2. Take a snapshot of the current broken state first so you can inspect or recover records written after the last scheduled backup.
3. In Railway **Postgres -> Backups**, restore the chosen backup (or restore from an off-site dump with `pg_restore`).
4. Redeploy or restart `syntax-server`, confirm `/health` reports `{"ok":true,"db":"ok"}`, and verify recent courses and learner progress loaded cleanly.

### Optional off-site logical backups

To keep an independent copy outside Railway (for example in Cloudflare R2, S3, or an encrypted local archive), run a scheduled `pg_dump` job against the read-only or public Railway Postgres URL using PostgreSQL's custom compressed format:

```bash
# Create a compressed, self-contained logical backup:
pg_dump "$PROD_DATABASE_URL" \
  --format=custom \
  --no-owner \
  --no-privileges \
  --file="syntax-prod-$(date -u +%Y%m%dT%H%M%SZ).dump"

# Verify the archive header without touching any database:
pg_restore --list syntax-prod-*.dump | head -n 30

# Restore into a fresh empty staging database:
pg_restore \
  --dbname="$STAGING_DATABASE_URL" \
  --clean \
  --if-exists \
  --no-owner \
  --no-privileges \
  --single-transaction \
  syntax-prod-*.dump
```

Store off-site dumps in an encrypted bucket with lifecycle expiration (for example 30 days daily, 12 months monthly) and never commit `.dump` or `.sql` backup files to git.
