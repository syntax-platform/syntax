# Where Syntax's server and database should live

Researched 2026-12-19 for decision N101's next step (moving progress onto the course server needs the server hosted). One question: if Syntax's server and database move beyond GitHub Pages, what is the best cheap and reliable place for them? The website itself stays on GitHub Pages, which is free.

Prices were read on 2026-12-19. The Fly.io and Cloudflare figures come from the vendors' own pages. The rest come from comparison sites, marked "third-party", and must be checked on the vendor's page before anyone pays.

## What the server needs

Read from `server/`:

- **Node 26, always on.** The live rooms (`server/src/live.ts`) keep their open connections in memory, and edits to one course wait in a queue that is also in memory (`serialize` in `courses.ts`). So the server must be **one running process**, not many short-lived ones. This rules out pay-per-request platforms unless the server is rewritten.
- **Websockets**, for the live rooms (an AI's edits showing up in an open editor).
- **Postgres**, with Drizzle migrations. PGlite is used locally and in tests only.
- **Small today**: one owner, early learners, under 1 GB of data, a few thousand requests a day.

## The options

| Option | What it is | Monthly cost now | At 1,000 daily learners | Websockets | Postgres | Work to run it | Lock-in |
|---|---|---|---|---|---|---|---|
| **Fly.io + Neon** | One small always-on machine near Toronto, with the database at Neon | about **$3.70** (512 MB machine) + $0 (Neon Free) | about $7 (1 GB machine) + $5 to $15 (Neon Launch, usage) | Yes | Yes, managed | Low: one config file, deploy with one command | Low: a standard container and standard Postgres |
| Fly.io alone | Machine plus Fly's own Postgres | machine as above, plus Fly's managed Postgres (not priced here; reported as much dearer than Neon at this size) | | Yes | Yes | Low | Low |
| Railway | Platform with built-in Postgres | $5 plan with $5 of usage included; small app with Postgres reported at $9 to $18 (third-party) | $20 to $40 (estimate) | Yes, billed as normal compute | Yes | Lowest | Low to medium |
| Render | Platform with managed Postgres | $7 server + $6 database = **$13** (third-party) | $25 to $50 (estimate) | Yes | Yes; free databases expire after 30 to 90 days (sources differ) | Low | Low to medium |
| Supabase | Postgres with extras | $0, but free projects **pause after 7 days without use**; Pro is $25 (third-party) | $25 and up | Its own realtime, not our server | Yes | We would still need a host for the server itself | Medium |
| Cloudflare Workers + D1 | Pay-per-request code at the edge, with its own database | $5 minimum | $5 to $10 | Only through Durable Objects | **No**: D1 is SQLite. Keeping Postgres means Hyperdrive plus an outside database | **High**: live rooms and the edit queue rewritten for Durable Objects, every query moved off Postgres | High |
| Hetzner CX23 | A whole small server (2 CPUs, 4 GB) | about **€5.50 to €6** (third-party; sources differ) | same box until it is full | Yes | Run it ourselves on the box | **High**: updates, security, certificates and backups are ours | None |

How the Fly.io figures were worked out: Fly's page lists the smallest machine (shared CPU, 256 MB) at $2.19 a month, and memory is reported at $6 per GB a month since 1 October 2026, so 512 MB comes to about $3.70 and 1 GB to about $6.70. These are worked from the published rates, not quoted.

## Recommendation: Fly.io for the server, Neon for the database

1. **It fits the server as it is.** One always-on machine runs the server, its live rooms and its queue unchanged. Websockets work. No rewrite.
2. **It is cheap now and grows in small steps.** About $3.70 a month to start (Neon's free plan holds a few hundred MB, far more than Syntax has). At 1,000 daily learners, roughly $12 to $22 a month, all of it paid by use.
3. **The database is managed.** Neon does backups and point-in-time restore (6 hours on Free, 7 days on Launch). Nobody has to look after a server's updates or security, which matters because the owner is not a developer.
4. **Nothing ties us down.** The server is a standard container and the database is standard Postgres: moving to Railway, Render or a Hetzner box later is a configuration change and a database copy.
5. **Toronto.** Fly has a Toronto region, and Neon has nearby US East regions, so the owner and early learners get quick answers.

**Why not the others:** Cloudflare would mean rewriting the live rooms, the queue and the database layer, the opposite of simpler. Hetzner is cheapest for raw power, but its upkeep falls on us. Supabase's free plan pauses, and its paid plan costs more than we need. Railway and Render are good and simple, but cost two to four times as much at our size for the same result.

**One thing to watch:** Neon's free database goes to sleep when unused and wakes on the next request, adding a short pause to the first request after a quiet spell (Neon describes this as scale to zero). If that pause is ever noticeable, Neon's Launch plan can keep the database awake for a few dollars a month.

## What it takes (for the step after this one)

A `Dockerfile` and a `fly.toml` for `server/`, a Neon project, and three settings on Fly: `DATABASE_URL`, `CLERK_JWT_KEY` and `SYNTAX_ORIGINS`. Migrations already run when the server starts. Then the website's build gets `VITE_SYNTAX_SERVER_URL`. Opening accounts and paying is the owner's step.

## Sources

Read 2026-12-19.

- Fly.io, resource pricing (vendor): https://fly.io/docs/about/pricing/ and https://fly.io/pricing/
- Fly.io memory price change (third-party): https://www.buildmvpfast.com/blog/fly-io-pricing-2026-ram-increase-vs-hetzner
- Neon pricing summaries (third-party; check https://neon.com/pricing): https://www.jetadmin.io/blog/neon-pricing/, https://getcostiq.com/pricing/neon/, https://vela.run/articles/neon-serverless-postgres-pricing-2026/
- Cloudflare Workers pricing (vendor): https://developers.cloudflare.com/workers/platform/pricing/ ; D1 and Durable Objects figures (third-party): https://startupcredits.fyi/blog/cloudflare-pricing/, https://mecanik.dev/en/posts/cloudflare-workers-pricing/
- Railway (third-party): https://dev.to/abhijais1/railway-pricing-explained-plans-usage-rates-and-real-bills-in-2026-5h4l, https://makerkit.dev/pricing-calculator/railway, https://pethost.dev/blog/railway-vs-render-vs-fly-io-pricing/
- Render (third-party): https://www.budgetforge.dev/tools/render-pricing-2026, https://makerkit.dev/pricing-calculator/render, https://kuberns.com/blogs/render-pricing/
- Supabase (third-party): https://fastero.com/blog/supabase-pricing, https://www.jetadmin.io/blog/supabase-pricing-2026-guide-to-plans-limits-and-real-world-costs/
- Hetzner (third-party): https://www.cloudhim.com/pricing-costs/hetzner-cx22-pricing-2026, https://costgoat.com/pricing/hetzner, https://costsignal.org/providers/hetzner/pricing

Not checked: the vendors' own pages for Neon, Railway, Render, Supabase and Hetzner (a second agent re-opens them before money is spent, PROCESS.md section 1), and Fly's managed Postgres price.
