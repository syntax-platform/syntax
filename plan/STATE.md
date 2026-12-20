# State

Last updated 2026-12-19. Where things stand now. The history is in `git log -p plan/STATE.md` and in the planning folder (`../syntax-next-planning/plan-archive-2026-12-19/`); the reasons are in [DECISIONS.md](DECISIONS.md).

## Now: a complete refresh of the core app (2026-12-19)

The work is on `feat/core-app`, served on the owner's home network as a real build (the dev server runs beside it). Merged so far: the Board as Home (N88, N95), Community as its own website (N99), lessons as raised buttons (N100), Profile's head (N96), swipe-down pop-ups (N93), loading and smoothness (N109), the data layer's second pass (N116), Sema to the touch (N119), Agentation removed (N120), the phone's tabs (N121, its pill made one quick shape with no stretch and no seams by N152), still pages (N117), and the website, docs and one address setting (N115: `website/`, `docs/`, `ADDRESS` in `address.ts`; the docs are not published for now).

The owner then asked for a complete refresh, run by several agents at once:

- **Simpler code:** sample and demo data, the forty-samples preview, School and the old canvas removed; Sema shown nowhere for now; Dev skips sign-in with a dev account and a light server; signing out stays signed out.
- **Community and the website's screens**, with osu! as the bar for smoothness: courses split by subject, a course is the whole thing and lessons are what is inside it, the official check belongs to an account (`plan/blueprints/community.md`; courses by other people are not listed yet, because nothing in the app publishes to the server), Edit Profile shows changes live and puts them back when you leave without saving, sign-in with a way back to the landing page and three pixel pictures that fade from one to the next, drawn from the first moment while it loads, never the inside of the app (`plan/design/sign-in.md`), one plain menu with each group on a rounded plate, tabs that answer the press on a desk too, pop-ups that keep Tab inside and fade out, and every page's name on a soft coloured plate with its icon (`plan/blueprints/page-layout.md`).
- **The landing page:** human words, larger, the space picture and the tilt, Continue Learning when signed in, docs hidden for now.
- **The top bar as a sky** on Dev and Beta (N127, N1xx): redrawn 2026-12-20 with a day sky in light mode, space in dark mode, clouds that slowly change colour and no lines on its buttons. Not yet judged by the owner.
- **The repositories and Beta:** Syntax's courses now come from the official course repository (N128, pinned to the official repository's `main`); Beta is ready to switch on by pushing to the branch `beta` (N129); old repositories are archived only with the owner's yes; the command line tool is made for an AI first and is on npm as `@syntax-platform/course` (N131, N133); the MCP's tool list is 6 KB (N130).
- **The Library to the Profile's standard** (N150, `plan/design/library.md`): the hover glitch fixed, a few courses on one row with no tools, tools out of sight on a desk until wanted. Built, not yet judged by the owner.
- **With the owner:** pictures of the MCP's work, drawn as HTML.

## After the core app

The lesson rebuilt to the best (the product study's bar), then the extension system as one whole, then the kit offered to any AI through the MCP ([arch/MCP.md](arch/MCP.md)), which waits until the owner says the website is right ([VISION.md](VISION.md), "What comes first").

## Agents

The owner sets how many agents run at once. Today: one orchestrator and the agents it starts, a handful at a time.

## Waiting on the owner

Nothing blocks work.

- A licence for the public repositories, and what to do with another product's material in the public history (N10).
- Whether "stuff WILL be copied" reaches further than our own rebuilt code after an origin check (N32).
- Buying a domain; until then the GitHub address is used (N115).
- The course tool is on npm as `@syntax-platform/course` 0.1.0 (2026-12-20, account tjninja, organisation syntax-platform). Left: the owner confirms `npm trust github` when the first pull request that raises its version is ready (`plan/blueprints/publish-course.md`).
- Which old repositories to archive: syntax-mcp (replaced by the MCP planned inside the course server), syntax-community and the extensions folders of syntax-official-extensions (the original app's catalogue), syntax-sdks (already archived).

## Where things live

- The planning folder beside the checkout, `../syntax-next-planning/`: briefs, research, private material, the live queue, and the archive of the old `plan/`.
- Previews: one per pull request at `pr-<number>/` (N82), and private previews whose addresses are in `LINKS.md` in the planning folder.
- The product study is private and stays out of this repository (N11, N32).

## What went where (2026-12-19)

`plan/` was cut from 199 files to the few that bind. Everything removed is in `../syntax-next-planning/plan-archive-2026-12-19/` and in git history.

- `DECISIONS.md`: each binding decision in a few lines; the full text is archived.
- `PROCESS.md`, `STATE.md`, `VISION.md`: rewritten short. PROCESS keeps its section numbers, because skills, REVIEW.md and the review service cite them.
- Kept because code, tests, skills or docs point at them: `design/` (in-course, sema, sema-touch, profile, profile-menu, course-core-and-canvas), `blueprints/` (performance, review-service, loading, tabs, test-speed, pr-preview, page-layout, data-second-pass), `arch/MCP.md` and `research/editor/doop-server.md`.
- Archived only: `ALL-WORK.md`, `GOAL.md`, `README.md`, `ROADMAP.md`, `UI-FINAL.md`, the rest of `arch/`, and the other design, blueprint and research files.
