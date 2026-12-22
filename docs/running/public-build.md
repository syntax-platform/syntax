---
title: The Public Build
description: Syntax running on the owner's iMac at a public address, so a real AI app can connect to it.
---

The public build runs on the owner's iMac and is reached through Tailscale Funnel at `https://tjninjas-imac.javanese-mercat.ts.net`: the website at `/`, the app at `/app/`, and the course server at `/api`, `/mcp`, `/oauth` and `/.well-known`. An AI app connects to `https://tjninjas-imac.javanese-mercat.ts.net/mcp`.

Everything it keeps lives in `~/syntax-public`, outside any checkout: `releases/` (the code that runs, `current` is the live one), `data/pg` (the database), `backups/` (a copy at every start and every day, the newest 14 kept), `logs/syntax.log` (the one log) and `server.env` (the server's settings).

## Putting a Change Live

From the checkout to put live, build a public `dist/`, then deploy it:

```sh
VITE_SYNTAX_CHANNEL=beta VITE_BASE=/ \
  VITE_CLERK_PUBLISHABLE_KEY=<the key in .env.local> \
  VITE_SYNTAX_SERVER_URL=https://tjninjas-imac.javanese-mercat.ts.net \
  npm run build
scripts/public/deploy.sh
```

The deploy refuses a `dist/` that holds Dev's account. It waits to restart until no AI has called `/mcp` for 10 minutes; `SYNTAX_DEPLOY_NOW=1` skips the wait, which only fails a call made during the restart itself. It runs the server and the site as two launchd jobs (`net.syntax.public.server` and `net.syntax.public.site`), which start at login and again whenever they stop. A deploy keeps the last 5 releases; to go back, point `current` at an older one and run `launchctl kickstart -k gui/$(id -u)/net.syntax.public.server`.

## Settings Written Once

`server.env` holds `PORT=8790`, `HOST=127.0.0.1`, `DATABASE_URL`, `SYNTAX_BACKUP_DIR`, the public address as `SYNTAX_SERVER_URL` and `SYNTAX_ORIGINS`, `SYNTAX_SITE_URL` (the address plus `/app`), and `CLERK_JWT_KEY`, the public keys from the Clerk instance's `/.well-known/jwks.json` written as PEM.

Funnel sends `/` to the site on port 5310 and the four server paths to port 8790, each with `tailscale funnel --bg --https=443 --set-path=<path> http://127.0.0.1:<port><path>`. Other Tailscale serves on the machine are left alone.

To restore a backup, stop the server job, move `data/pg` aside, unpack the copy into a new `data/pg` and start the job.
