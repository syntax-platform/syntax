# Production Railway Server, Community API, and Hardening

Blueprint for turning `server/` into a real production Railway service alongside managed Postgres (DECISIONS N101, `plan/arch/HOSTING.md`).

## What this part is for, and not for

- **For:** Exposing published, listed courses from Postgres at `GET /api/community`, proving Postgres connectivity in `GET /health`, adding sliding-window rate limiting and standard security headers, tuning the Postgres pool for Railway, and shipping a clean multi-stage `Dockerfile`, `.dockerignore`, `railway.toml`, and `docs/running/railway.md`.
- **Not for:** Changing `packages/course` or MCP tool schemas, or replacing Hono, Drizzle, or Postgres.

## Files and exports

1. `server/src/community.ts`
   - `listCommunityCourses(db, query)`: queries listed, non-removed `courses` joined with their newest `releases` row and `makers` row, supports optional `subject`, `q` (case-insensitive substring over title, subject, description, maker name), `limit` (1 to 100, default 48), and `offset`, and returns `{ courses, subjects, total }`.
2. `server/src/rateLimit.ts`
   - `securityHeaders()`: Hono middleware setting `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `X-Frame-Options: DENY`.
   - `rateLimit(options)`: sliding-window per-IP limiter (`max`, `windowMs`, respects `x-forwarded-for`, skips `/health`, returns HTTP 429 `{ code: 'too_many', error, retryAfterSec }` with `Retry-After` header).
3. `server/src/app.ts`
   - Mounts `securityHeaders()`, optional `rateLimit(...)` (enabled in `main.ts` unless `SYNTAX_RATE_LIMIT_MAX=0`), `GET /api/community`, and upgrades `GET /health` to run `SELECT 1` against Postgres (`200 { ok: true, db: 'ok', uptimeSec }` or `503 { ok: false, db: 'error' }`).
4. `server/src/db/index.ts`
   - Configures `pg.Pool` with `max: 10`, `idleTimeoutMillis: 30_000`, `connectionTimeoutMillis: 10_000`, and SSL handling for managed Postgres hosts.
5. `Dockerfile`, `.dockerignore`, `railway.toml`, `docs/running/railway.md`
   - Builds `packages/course`, installs `server` production dependencies, runs as non-root `node` user on `PORT`, and configures Railway healthcheck on `/health` with restart-on-failure.
6. `server/test/community.test.ts`
   - Proves `GET /api/community` (only listed courses appear, unpublishing hides them, subject and search filters work, official maker flag carries through), `GET /health` DB check, security headers, and `429 too_many` rate limiting.

## Two alternatives considered

1. **Keep Community static in the browser bundle:** Newly published courses by learners or AI connections would never appear in Community without rebuilding the whole site.
2. **Use Redis for rate limiting at 20 users:** Adds a second hosted service and bill for a single always-on Railway container. An in-process sliding window with periodic sweep is zero-dependency and sufficient until horizontal scaling is needed.
