# Where Syntax's server and database should live

Researched 2026-12-19 for decision N101's next step (moving progress onto the course server needs the server hosted). One question: if Syntax's server and database move beyond GitHub Pages, what is the best cheap and reliable place for them? The website itself stays on GitHub Pages, which is free.

The owner ruled out Fly.io on 2026-12-19, so it is not among the options.

Prices were read on 2026-12-19. The Cloudflare figures come from the vendor's own page. The rest come from comparison sites, marked "third-party", and must be checked on the vendor's page before anyone pays.

## What the server needs

Read from `server/`:

- **Node 26, always on.** The live rooms (`server/src/live.ts`) keep their open connections in memory, and edits to one course wait in a queue that is also in memory (`serialize` in `courses.ts`). So the server must be **one running process**, not many short-lived ones. This rules out pay-per-request platforms unless the server is rewritten.
- **Websockets**, for the live rooms (an AI's edits showing up in an open editor).
- **Postgres**, with Drizzle migrations. PGlite is used locally and in tests only.
- **Tiny**: the owner expects at most about 20 people (2026-12-19). Under 1 GB of data, a few hundred requests a day. The table's 1,000-learner column is kept only to show what growth would cost.

## The options

| Option | What it is | Monthly cost now | At 1,000 daily learners | Websockets | Postgres | Work to run it | Lock-in |
|---|---|---|---|---|---|---|---|
| Railway + Neon | Railway runs the server, always on; the database at Neon | about **$5** (Hobby plan, $5 of usage included, which a small always-on server roughly uses; third-party) + $0 (Neon Free) | $10 to $20 (server) + $5 to $15 (Neon Launch, usage) (estimate) | Yes | Yes, managed | Lowest: connect the repository, it builds and deploys on each push | Low: a standard Node app and standard Postgres |
| **Railway alone** | Railway's own Postgres beside the server, both always on | $5 plan with $5 of usage included; small app with Postgres reported at $9 to $18 (third-party) | $20 to $40 (estimate) | Yes, billed as normal compute | Yes | Lowest | Low to medium |
| Render | Platform with managed Postgres | $7 server + $6 database = **$13**, or $7 with Neon Free (third-party) | $25 to $50 (estimate) | Yes | Yes; free databases expire after 30 to 90 days (sources differ) | Low | Low to medium |
| Supabase | Postgres with extras | $0, but free projects **pause after 7 days without use**; Pro is $25 (third-party) | $25 and up | Its own realtime, not our server | Yes | We would still need a host for the server itself | Medium |
| Cloudflare Workers + D1 | Pay-per-request code at the edge, with its own database | $5 minimum | $5 to $10 | Only through Durable Objects | **No**: D1 is SQLite. Keeping Postgres means Hyperdrive plus an outside database | **High**: live rooms and the edit queue rewritten for Durable Objects, every query moved off Postgres | High |
| Hetzner CX23 | A whole small server (2 CPUs, 4 GB) | about **€5.50 to €6** (third-party; sources differ) | same box until it is full | Yes | Run it ourselves on the box | **High**: updates, security, certificates and backups are ours | None |

## Recommendation: Railway alone, the server and its database together

At about 20 people, the simplest whole answer wins.

1. **One account, one bill.** Railway runs the server and a Postgres database beside it. About $5 a month for both (Hobby plan, $5 of usage included; third-party figure, check https://railway.com/pricing).
2. **No wake-up pause.** Railway's database stays on. With 20 people the site is quiet most of the time, so Neon's free database would be asleep often and the first person after each quiet spell would wait a second or more.
3. **It fits the server as it is.** One always-on process, websockets, no rewrite.
4. **Nothing ties us down.** Standard Postgres: if Railway ever lets us down, the data is copied to Neon or elsewhere with one command.

**What users report** (blogs and review sites; no Reddit threads came up in search): Railway is praised as easy and good for small projects, with complaints about outages of its databases in 2026 and about usage-based bills. Neon is praised for its free plan, with the wake-up pause as the main complaint. At 20 people an occasional short outage matters less than the extra account and the pauses. Turn on Railway's database backups.

**Why not the others:** Railway with Neon for the database adds a second account and the wake-up pause to save nothing at this size. Render does the same job for about $7 with Neon, a little dearer, and its free databases expire. Cloudflare would mean rewriting the live rooms, the queue and the database layer, the opposite of simpler. Hetzner is cheapest for raw power, but its upkeep falls on us. Supabase's free plan pauses, and its paid plan costs more than we need.

**One thing to watch:** Railway's monthly figure is usage, not a fixed price, so the first month's bill is the real number; Railway lets a spending limit be set.

## What it takes (for the step after this one)

A Railway service pointed at `server/` (its start command is the server's `npm start`), a Railway Postgres beside it, and three settings on Railway: `DATABASE_URL`, `CLERK_JWT_KEY` and `SYNTAX_ORIGINS`. Migrations already run when the server starts. Then the website's build gets `VITE_SYNTAX_SERVER_URL`. Opening accounts and paying is the owner's step.

## Sources

Read 2026-12-19.

- Neon pricing summaries (third-party; check https://neon.com/pricing): https://www.jetadmin.io/blog/neon-pricing/, https://getcostiq.com/pricing/neon/, https://vela.run/articles/neon-serverless-postgres-pricing-2026/
- Cloudflare Workers pricing (vendor): https://developers.cloudflare.com/workers/platform/pricing/ ; D1 and Durable Objects figures (third-party): https://startupcredits.fyi/blog/cloudflare-pricing/, https://mecanik.dev/en/posts/cloudflare-workers-pricing/
- User reports (third-party): https://hostingpicker.dev/providers/railway/, https://stackandsails.substack.com/p/railway-reliable-for-nodejs-2026, https://pickuma.com/for-dev/neon-serverless-postgres-review/, https://raselhossain.dev/blog/serverless-postgresql-in-2026-neon-vs-supabase-vs-railway
- Railway (third-party): https://dev.to/abhijais1/railway-pricing-explained-plans-usage-rates-and-real-bills-in-2026-5h4l, https://makerkit.dev/pricing-calculator/railway, https://pethost.dev/blog/railway-vs-render-vs-fly-io-pricing/
- Render (third-party): https://www.budgetforge.dev/tools/render-pricing-2026, https://makerkit.dev/pricing-calculator/render, https://kuberns.com/blogs/render-pricing/
- Supabase (third-party): https://fastero.com/blog/supabase-pricing, https://www.jetadmin.io/blog/supabase-pricing-2026-guide-to-plans-limits-and-real-world-costs/
- Hetzner (third-party): https://www.cloudhim.com/pricing-costs/hetzner-cx22-pricing-2026, https://costgoat.com/pricing/hetzner, https://costsignal.org/providers/hetzner/pricing

Not checked: the vendors' own pages for Neon, Railway, Render, Supabase and Hetzner (a second agent re-opens them before money is spent, PROCESS.md section 1). The Railway figure is the one to check first: a second agent re-opens https://railway.com/pricing before money is spent.
