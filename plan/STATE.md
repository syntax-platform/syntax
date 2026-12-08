# State

Last updated 2026-12-08, late evening. This file says where things stand now. The history is in `git log -p plan/STATE.md`, the reasons in `DECISIONS.md`, the milestones and their checks in `ROADMAP.md`.

## Milestones

| Milestone | Where it stands |
|---|---|
| M0, M0b. Fresh start, the original running as the reference | Done |
| 1. The map of every screen | Done 2026-12-08 (#187) |
| 2. The rules of the look, and the library | In progress. Superseded in practice by `plan/UI-FINAL.md` for the website. |
| 3. Every main screen | In progress. Home, Library and Profile are built on `next`. |
| 4. The website, in code we keep | Built on `next`. Waits only on the owner's walk of `web-next`. |
| 5. Every kind of component, counted | Done 2026-12-07 (PR #98) |
| 6. The lesson player and the first three components | In progress in the product study. No origin check yet. |
| 7, 8. One real lesson; every kind of component rebuilt | Not started |
| 9. Sema | In progress. Back to the PR #103 version the owner liked (PR #174); fixes go in small steps from there. |
| 10 to 14. Extensions, author's kit, skills, MCP | Wait (N36). The MCP waits until the owner says the website is right. |
| A, B. Organisation page and repositories | Banners done and with the owner. README, issue forms, templates done. Owed: the reorganisation (proposal R2 shown, nothing moved), other READMEs. |

## The website on `next`

Preview: http://100.94.229.17:5312/web-next/?homePreview=forty-samples (rebuilt after #190; the Dev mark's tooltip and `<meta name="syntax-build">` now name the commit).

What landed, in short:
- Frame, Library, Home, Search, Welcome, Settings (#84 to #93); old app removed (#95); old-site look restored (#99); Home dashboard (#101).
- `plan/UI-FINAL.md` (#118) and its slices: Clerk sign-in and sync (#119, styled in #157), Sema sizes (#120), Thick tab UI kit (#121), phone search (#122), kept-alive tabs (#123), planets (#124), Home to spec (#125), Profile (#132, #151), the 73-finding audit in eight batches (#135 to #151).
- Motion and speed: scroll lag (#130), page entrance (#159), every tab switch fades and slides (#167), rainbow Dev mark flows (#167). Rule N45: speed never removes visible motion.
- Profile: the notch wraps the whole set of rings (#169); planet highlight clears on leave, rings turn on their own (#170, #172).
- Lag after load (#173): deferred work waits until the person stops scrolling (`src/site/whenCalm.ts`), Sema's eye table is built lazily. At 4x CPU, pauses over 50 ms while scrolling fell from 17 to 6. Still open: Home's first render (about 0.7 s at 4x) and Clerk's script. No loading page needed.
- Onboarding with Sema (#162). Sema back to #103 (#174), keeping the lazy eye table, the 24px minimum, the face avatar and the off-screen pause. #176 made pixels finer; the owner preferred the #103 pixel size, so #178 restored it, keeping the centred Profile face and eyes that no longer shear when stretched.

- Judge J2 (2026-12-08, private `scratch/J2/REPORT.md`): every page at 1440 and 390, light and dark, keyboard, the five journeys. Top findings fixed in #188 (Add shows covers and opens Course pages, one search, Course page lead is one control, lesson state marks, Sema off the course cover, Close on the lesson page), #189 (Profile's numbers from one list of finished lessons, the orbit centre back to f980f19 as the owner asked, 120 px avatar on phones, progress title instead of "Guest learner", one left edge, a highlighted planet slows the orbit to a quarter speed instead of stopping it) and #190 (five text sizes on Home and Library, neutral "days in a row" tile, Library strip with subjects and glass arrows, Profile marked in the Settings area on phones, Logs in the Menu, build commit shown). Still open from J2: the lesson page is the "being remade" page until milestones 6 and 7.

## Running now

- P2, Profile overhaul (owner, 2026-12-08 evening): a prominent Sign in beside the progress line, calm compact Lessons over time and Sessions a day, short desk windows, Learning activity using the Library's filter and order control, a full layout walk, five text sizes.
- SB2, the top bar profile button: the whole pixel Sema fitting the round button with a smooth outline and rounded corners (not zoomed in).

 Builders since the evening of 2026-12-08 are Opus on the laptop (low for small jobs, medium for important ones; Profile counts as important), at most three at once.

Merged that evening: #180 (Sema keeps #176's eyes, only the pixel size back to #103), #181 (Sema in the top bar profile button, not on the Resume tile), #182 (rings tip and roll, even ring lines, planets that visibly spin, Profile Sema glances around while the cursor rests), #183 (Sema's face stays inside the body while stretched), #184 (Profile: top tab with the upper half of a round cutout, round avatar, ring perspective, lit 3D planets, the planet's own ring in 3D, 11 layout fixes), #185 (shorter tasks after load: at 4x CPU with wheel scrolling, long-task time 919 to 642 ms at 1440 and 858 to 693 ms at 390, worst pause 542 to 283 ms and 454 to 300 ms, orchestrator's own runs).

## Next

1. Merge P2 and SB2; the owner's verdict on Profile and on small stretched Sema.
2. The rest of the lag after load: first-frame text layout (170 to 190 ms), Clerk's core script (up to 220 ms, one task), Sema's pixel drawing (about 23% of the main thread on Home).
3. The owner's walk of `web-next` closes milestone 4.
4. The reorganisation of the repositories once the owner has read R2.
5. Milestone 6 in the product study; then 7 and 8.

## Waiting on the owner

Nothing blocks work.
- The walk of `web-next` (milestone 4).
- A licence for the public repositories, and what to do with another product's material in the public history (`ROADMAP.md`, "For the owner").
- Whether "stuff WILL be copied" reaches further than our own rebuilt code after an origin check (N32, N35).
- Syntax's screens inside an AI chat (N37, item 7): the owner wants to think about it.

## How work is checked

- Every pull request into `next` is reviewed against `REVIEW.md` (N19). The review service on the review machine reviews ready PRs by itself (`.review-service/HOW-IT-RUNS.md`).
- The orchestrator merges `next` into each branch, runs `tsc -b` and the whole `vitest` suite, looks at screenshots of a real build, then squash-merges.
- Speed work is proven on real screens, never only in jsdom (#165 was reverted for that).

## Where things live

- Planning folder beside the repository: `../syntax-next-planning/` (briefs in `scratch/orchestrator/briefs-1208/`, research in `research/`, private material in `private/`).
- Previews: `http://100.94.229.17:5312/<name>/`, milestone previews `ms1` to `ms6`.
- The product study is private and stays out of this repository (N11, N32).
