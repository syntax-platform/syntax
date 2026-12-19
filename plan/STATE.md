# State

Last updated 2026-12-19. Where things stand now. The history is in `git log -p plan/STATE.md` and in the planning folder (`../syntax-next-planning/plan-archive-2026-12-19/`); the reasons are in [DECISIONS.md](DECISIONS.md).

## Now: the core app, with School put away (N87)

The owner asked for the core app to be refined until it is excellent: Home, the Library, Community, Profile, Settings, Create, sign-in and onboarding. The work is on `feat/core-app`, served on the owner's home network as a real build.

- School and classes are off behind one switch (`VITE_SYNTAX_SCHOOL=1` brings them back); their code is in `src/site/deprecated/`.
- Home is the Board, which the learner can arrange (N88, N95). Community is a website of its own that adds lessons through an arrival screen (N99). Lessons are raised buttons with pixel pictures (N100). Profile has its head and figures (N96). Every pop-up closes with a swipe down on a phone (N93).
- Loading and smoothness work is merged (N109, [blueprints/performance.md](blueprints/performance.md)).
- **Next:** the owner's look at the core app.

## Alongside

- **One data layer, ready for the MCP (N101)**, on `arch/data-layer`: every saved key named in `src/site/core/storage/saved.ts`, the server's actions written once, one door, one client.
- **The website, the docs and one address setting (N115)**, on its own branch: a landing page and changelog (`website/`), the docs (`docs/`), and `ADDRESS` in `address.ts`. Today the website is at `/syntax/`, the docs at `/syntax/docs/` and the app at `/syntax/app/`. How saved progress moves to a domain is written in `docs/running/addresses.md` and is not built yet. Building the website needs Node 22.23.4 or later, for Astro.
- **Sema (N112)**: one look everywhere and eyes that stay a pair; the blush on small faces still needs work ([design/sema.md](design/sema.md)).

## After the core app

The lesson rebuilt to the best (the product study's bar), then the extension system as one whole, then the kit offered to any AI through the MCP, which waits until the owner says the website is right ([VISION.md](VISION.md), "What comes first").

## Agents

The owner sets how many agents run at once. Today: one orchestrator and the agents it starts, a handful at a time.

## Waiting on the owner

Nothing blocks work.

- A licence for the public repositories, and what to do with another product's material in the public history (N10).
- Whether "stuff WILL be copied" reaches further than our own rebuilt code after an origin check (N32).
- Buying a domain; until then the GitHub address is used (N115).

## Where things live

- The planning folder beside the checkout, `../syntax-next-planning/`: briefs, research, private material, the live queue, and the archive of the old `plan/`.
- Previews: one per pull request at `pr-<number>/` (N82), and private previews whose addresses are in `LINKS.md` in the planning folder.
- The product study is private and stays out of this repository (N11, N32).

## What went where (2026-12-19)

`plan/` was cut from 199 files to the few that bind. Everything removed is in `../syntax-next-planning/plan-archive-2026-12-19/` and in git history.

- `DECISIONS.md`: each binding decision in a few lines; the full text is archived.
- `PROCESS.md`, `STATE.md`, `VISION.md`: rewritten short. PROCESS keeps its section numbers, because skills, REVIEW.md and the review service cite them.
- Kept because code, tests, skills or docs point at them: `design/` (in-course, sema, profile, profile-menu, course-core-and-canvas), `blueprints/` (performance, review-service, loading, tabs, test-speed, pr-preview, page-layout) and `research/editor/doop-server.md`.
- Archived only: `ALL-WORK.md`, `GOAL.md`, `README.md`, `ROADMAP.md`, `UI-FINAL.md`, `arch/`, and the other design, blueprint and research files.
