---
title: Hosting Syntax on Railway
description: Run Syntax's course server and Postgres database together on Railway.
---

Syntax's backend (`server/`) runs as one always-on Node container beside Railway's managed Postgres database, using the root `Dockerfile` and `railway.toml`.

## 1. Create the Railway project

1. Create a new Railway project and add a **PostgreSQL** database service.
2. Add a service from the `syntax` GitHub repository. Railway automatically reads `railway.toml` and builds `Dockerfile`.
3. Turn on Railway's automatic Postgres backups in the database service settings.

## 2. Set environment variables on the server service

| Variable | Value |
|---|---|
| `DATABASE_URL` | Reference the Postgres service (`${{Postgres.DATABASE_URL}}`) |
| `CLERK_JWT_KEY` | Clerk instance JWKS public key in PEM format (newlines escaped as `\n`) |
| `SYNTAX_SERVER_URL` | Public Railway domain, for example `https://api.syntax.yourdomain.com` |
| `SYNTAX_SITE_URL` | Public website app URL, for example `https://syntax.yourdomain.com/app` |
| `SYNTAX_ORIGINS` | Comma-separated allowed browser origins (no trailing slash) |
| `SYNTAX_ADMIN_USER_IDS` | Optional comma-separated Clerk user ids allowed to grant Official maker checks |
| `SYNTAX_RATE_LIMIT_MAX` | Optional requests per IP per minute (default `240`, `0` disables) |

`PORT` is injected automatically by Railway. Migrations in `server/drizzle/` run automatically when the container starts.

## 3. Verify the deployment

1. Generate a public domain in Railway's Networking settings.
2. Open `https://<your-domain>/health` and confirm `{ "ok": true, "db": "ok" }`.
3. Open `https://<your-domain>/api/community` and confirm `{ "courses": [], "subjects": [], "total": 0 }` (or your published courses).
4. Point the frontend build's `VITE_SYNTAX_SERVER_URL` at `https://<your-domain>`.
