---
title: Hosting Syntax on Railway
description: Run Syntax's course server and Postgres database on Railway for Beta and Stable.
---

Syntax's backend (`server/`) runs as one always-on Node container beside Railway's managed Postgres database, using the root `Dockerfile`.

## The environment

Railway hosts one environment in project `syntax` (`ebb160a6-8f56-4c58-b3a7-076bac7f2e05`). Local **Dev** (`npm run dev`) runs its own isolated course server inside each worktree's `.syntax-dev/` directory and never uses Railway.

| Environment | Purpose | Railway domain | Custom domain | Deployed by |
|---|---|---|---|---|
| `production` | Unified account, courses & MCP API (shared by Beta and Stable) | `https://syntax-server-production.up.railway.app` | `https://api.syntax1.one` | Railway, when a Beta or Stable release moves the branch `stable` |

**Beta** and **Stable** both use `production`, so an account, its AI connections, courses and progress are the same on both. A change to the server or the database is tried in the rehearsal of the release first, on a database made for it ([Releasing Syntax](releases.md)).

## 1. Create or duplicate an environment

1. In the Railway project, create or duplicate an environment (for example `railway environment new trial --duplicate production`).
2. Confirm the environment has both a **Postgres** database service and a **syntax-server** service.
3. Decide how it is backed up (section 6). Railway's automatic backups need the Pro plan.

## 2. Set environment variables on `syntax-server`

Set these variables per environment on the `syntax-server` service:

| Variable | Value |
|---|---|
| `PORT` | `8787` |
| `DATABASE_URL` | Reference that environment's Postgres service (`${{Postgres.DATABASE_URL}}`) |
| `CLERK_JWT_KEY` | Clerk instance JWKS public key in PEM format |
| `SYNTAX_SERVER_URL` | Public server URL for this environment (`https://api.syntax1.one`) |
| `SYNTAX_SITE_URL` | Where the app is: `https://beta.syntax1.one`, and `https://app.syntax1.one` once Stable is open. The MCP's links and the sign-in of an AI go there |
| `SYNTAX_ORIGINS` | Comma-separated browser origins the server answers, with no trailing slash, such as `https://app.syntax1.one,https://beta.syntax1.one`. Both stay while `app.syntax1.one` can be turned on |
| `SYNTAX_ADMIN_USER_IDS` | Comma-separated Clerk user ids of Syntax's owners, who see [the portal](admin.md) |
| `SYNTAX_ADMIN_URL` | `production` only: where the admin system is on the private network, `http://syntax-admin.railway.internal:8080`. Left out, nobody can run Syntax from inside it |
| `VOICE_URL` | Where the voice is: `http://syntax-voice.railway.internal:8880`. Left out, no lesson speaks. `npm run running` sets it |
| `SYNTAX_RATE_LIMIT_MAX` | Optional requests per IP per minute (default `240`, `0` disables) |

Migrations in `server/drizzle/` run automatically when the container starts.

## 3. Deploys come from GitHub

`syntax-server` builds from `syntax-platform/syntax` on GitHub, from the branch `stable`, which only a Beta or Stable release and Go Back move. Railway gives the server its commit (`RAILWAY_GIT_COMMIT_SHA`), `/health` reports it as `commit`, and `.github/workflows/release.yml` waits for it. Do not `railway up` by hand: a server uploaded that way reports `"commit": null`. See [Releasing Syntax](releases.md).

The rest is set on the `syntax-server` service itself (Railway stops reading `railway.toml` on 1 January 2027):

| Setting | Value |
|---|---|
| Dockerfile path | `Dockerfile` |
| Watch Paths | `Dockerfile`, `.dockerignore`, `server/**`, `packages/course/**`, `packages/mcp/**`, `courses/**`, and what the chat card is made from: `vite.mcp-app.config.ts`, `src/site/lesson/**`, `src/site/course/**`, `src/site/create/aiWindow/**`. `SERVER_FILES` in `scripts/release.mjs` says the same: change both |
| Healthcheck | `/health`, 30 seconds |
| Overlap, draining | 30 and 15 seconds |
| Restart | On failure, 5 times |

### The voice

`syntax-voice` is what makes the sound of a lesson ([serve.py](../../server/voice/serve.py)). Only `syntax-server` reaches it, on the private network, and it has no domain. Nothing may ask it anything unless somebody needs a sentence: every question keeps it awake about 10 minutes. `npm run running -- voice off` stops its use ([whats-running.md](whats-running.md)).

| Setting | Value |
|---|---|
| Branch, Root Directory, Dockerfile path | `stable`, `/server/voice`, `Dockerfile` |
| Watch Paths | `/server/voice/**` |
| Serverless (sleeps when unused) | On |
| Healthcheck | `/`, 120 seconds |
| Limits | 1 GB and 2 processors |
| Variables | `PORT=8880` |

The server writes `voice.slept` with how many minutes it was awake, and stops asking after 6 hours awake in a day (`voice.enough_today`).

## 4. Bind custom domains

The custom domain `api.syntax1.one` is bound to Railway with Cloudflare DNS (`CNAME` + `_railway-verify` `TXT`, DNS-only) and Cloudflare Pages hosting `syntax1.one` (`syntax-web`), `app.syntax1.one` (`syntax-app`) and `beta.syntax1.one` (`syntax-beta`):

```bash
railway domain api.syntax1.one --service syntax-server --environment production --port 8787
```

Add the CNAME record Railway prints at your DNS provider. After TLS becomes active, update `SYNTAX_SERVER_URL` on Railway and the GitHub Actions repository variable `SYNTAX_PROD_SERVER_URL`.

## 5. Verify a deployment

1. Open `https://<domain>/health` and confirm `"ok":true`, `"db":"ok"` and the expected `commit` (`null` means the server was uploaded by hand).
2. Open `https://<domain>/api/community` and confirm HTTP `200` with `{"courses":[...],"subjects":[...],"total":...}`.
3. Confirm the matching frontend workflow builds with `VITE_SYNTAX_SERVER_URL` pointing to `https://<domain>`.

## 6. Back up and restore Postgres

Railway's own backups need its Pro plan. Until the workspace is on Pro there are **none**: no daily copy, no snapshot before a migration. `scripts/backup.mjs` in `server/` makes a copy from anywhere that can reach the database.

### Take a copy

Railway keeps Postgres off the internet. To reach it from a computer, open a TCP proxy on the Postgres service (**Settings, Networking, TCP Proxy**, port `5432`), and remove it as soon as you finish. Adding or removing it restarts that Postgres for a few seconds.

```bash
cd server
DATABASE_URL="postgresql://postgres:<password>@<proxy host>:<proxy port>/railway" node scripts/backup.mjs save ~/syntax-backup.json.gz
```

The file holds every row of every table, read at one moment, with the list of migrations that database had run. It contains private data: keep it off git and out of shared folders.

### Put a copy back

`load` fills an **empty** database and refuses any other, so it can never overwrite one in use:

```bash
DATABASE_URL="<an empty database>" node scripts/backup.mjs load ~/syntax-backup.json.gz
```

It first brings the empty database to the migrations the copy was made at, loads the rows, and compares the count of every table. Point `syntax-server` at it, and the server runs any newer migrations when it starts.

Test this on an empty database of your own after a schema change. A copy nobody has restored is not a backup.

### If the workspace moves to Pro

Turn on daily and weekly backups on the Postgres service (**Backups** tab), and still take a manual one before a release with a migration.

## 7. Release a database migration, and go back

Migrations run when the new server starts, in one transaction: all of it or none. If one fails, the new server does not start and the old one keeps serving.

- **Copy first.** Take a copy of `production` before a Beta that has a migration.
- **The old server fails for up to 30 seconds.** Railway keeps it running beside the new one (`overlapSeconds`), and it cannot use the new tables. Browsers keep progress on the device and send it again.
- **A change only adds.** The server before it must still run on the new database, because [going back](releases.md#go-back-one-release) puts back the code and leaves the database. `server/test/migrations-add.test.ts` holds every migration after 0017 to it.
- **0013 is older than that rule.** The server from before it cannot run on the new tables, so undoing it goes in the order below.
- **Numbers.** Each entry in `drizzle/meta/_journal.json` needs a `when` above every older one. Drizzle skips one that is not, without a word. The server refuses to start if that happened.

To undo `0013_database_v2`:

1. Take a copy.
2. Stop `syntax-server`.
3. Run `server/drizzle/down/0013_database_v2.sql` whole. It returns to the old tables, brings along progress saved since, and forgets that 0013 ran. Undo any later migration first.
4. Deploy the commit from before Database v2.

`server/test/database-v2.test.ts` proves the way there and back keeps every row, on every test run.

The migration also leaves the old progress rows, untouched, in `learner_progress_v1`. Drop that table in a later migration, once Stable has run on v2 for a few weeks.
