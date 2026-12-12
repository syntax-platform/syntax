# Blueprint: the landing page and the changelog, redesigned

## Purpose

The owner, 2026-12-12, on the first landing page (#324): it "is terrible", "the changelog wasn't a separate page like how I wanted it to", it "didn't look at references", "wasn't really creative, it wasn't interactive", "didn't look like syntax", and "those planets still haven't been fixed". The references the owner named: Duolingo and Brilliant as the bar for quality ("you have to actually scroll to really appreciate", "designed by humans"), Linear for product design and its sign in, to be bettered rather than copied.

This replaces the plan in `plan/design/landing.md` (parked on `feat/landing-page`) where they differ, and replaces #324's page.

## Where it lives

Two more pages in Syntax's own Vite build, beside the app, as the parked plan said: `about/index.html` and `changelog/index.html`, with their code in `src/landing/`. They import Syntax's real parts (the pixel Sema, the planets, the lesson player and its question kinds, the tokens, the font), so they never drift from the app. The app stays at the site's root. Links into the app are relative (`../`), so the pages work under any base. The app's offline copy (`sw.js`) skips the two pages' scripts.

Which page a visitor meets first is decided when `next` replaces `main`.

## What a visitor sees, top to bottom

1. **The bar.** The name with Sema's face, then Courses, Changelog, and GitHub with its live star count; the color mode; Sign In; Start Learning. On a phone the three places fold into a menu.
2. **The hero.** "Learn maths and code by doing it." on the left with Start Learning (filled, with a deeper bottom edge that presses down like a key) and Make a Course. On the right, Sema in the middle of a tilted orbit of five subject planets. It turns slowly by itself; a drag spins it and it keeps its momentum; pointing at a planet brings it forward even from behind Sema, names it, and Sema looks at it; pressing a planet opens its question in the next section. The orbit is sized from its stage so no planet, lifted or not, is ever cut off, and the planets at the sides clear Sema.
3. **Try one.** A real question from the course core's own examples, played by the lesson player itself, in Syntax's thick tab. Subject chips switch the question. Sema sits beside it and reacts: attentive, then celebrating a right answer or nudging after a wrong one, with one line of plain words.
4. **Every page is something you do.** Three real lesson pages, frozen, that fan out like a hand of cards when the section comes on screen. Pointing at one lifts it.
5. **Ask your AI for a course.** How a course gets made (N67 item 3), as one scene pinned while the page scrolls through four steps: say what you want to learn and Syntax writes a message; paste it into the AI you already use; paste the answer back, and three little Semas carry the lessons into the course; the course is ready to share. The words never say API, connect, or any product's name. A line says making courses is being built in the open, with a link to add a course file.
6. **Built in the open.** The newest changes from the live changelog, and the organisation's public repositories read live from GitHub with their stars.
7. **Ready when you are.** Sema, and Start Learning once more.

## The changelog

Its own page. Never written by hand (N60 item 5). It is the list of pull requests merged into `next`, read live from GitHub's public API, because their titles are already conventional. Each title becomes a plain line (scope and type removed, first letter capitalised), a kind (New, Fixed, Better, Faster) and an area in plain words (Home, Courses, Sound). Docs, tests, tooling and chores go under a folded "Behind the scenes" for each day.

Look, after Linear's changelog: a date rail on the left with a dot and a line down to the next day, the day's changes in a thick tab on the right, filter chips for each kind, and Show Older Changes for the next hundred.

Why not release-please, as the parked plan said: it needs a new workflow and creates release tags, and this repository's rules keep tags and the release workflow untouched without the owner. Reading merged pull requests needs neither, and the titles are the same ones release-please would read. If the owner wants releases, only `src/landing/shared/github.ts` changes.

GitHub allows about sixty unsigned reads an hour from one address, and a classroom can share one address. Every answer is kept on the device for ten minutes, and when GitHub says no the page shows the older copy and says when it is from. With no copy at all it says GitHub could not be reached and links to the list on GitHub.

## Look

- Syntax's tokens: white or near black ground, ink, cobalt accent, thin borders, 2px thick tabs with no shadow, pill buttons.
- Plus Jakarta Sans only. One large title a screen at 600, names at 500, the rest at 400 (N67 item 6). Section headings are one statement and then, in the quiet ink, what it means.
- Left aligned text, one column on phones. No eyebrow labels, no card grids, no arrows on links, no long dashes, Title Case labels.
- Motion moves only transform and opacity. The orbit stops when it is off screen or the tab is hidden. With reduced motion the orbit does not turn by itself, the scene shows each step whole, and the fan does not travel.
- The one landing-only touch: the main buttons' deeper bottom edge, which is a darker pill under the face, not a shadow.

## Files added

| File | Why |
|---|---|
| `about/index.html`, `changelog/index.html` | The two pages' entries, with the color mode set before the first frame. |
| `src/landing/shared/boot.tsx` | Font, tokens, saved color mode, then React. |
| `src/landing/shared/SiteHeader.tsx`, `SiteFooter.tsx`, `SemaBoundary.tsx`, `landing.css` | The bar, the foot, Sema's error boundary, shared styles. |
| `src/landing/shared/changelogModel.ts` | Titles to lines, kinds and areas; grouping by day. Pure. |
| `src/landing/shared/github.ts` | Live reads with the ten minute copy, stars, pulls, repositories. |
| `src/landing/shared/links.ts` | Where both pages point. |
| `src/landing/about/AboutPage.tsx`, `about.css` | The landing page. |
| `src/landing/about/OrbitHero.tsx`, `orbitMath.ts` | The orbit and its numbers. |
| `src/landing/about/TryOne.tsx`, `subjects.ts`, `workedQuestions.ts` | The real question, its subjects, and the questions as the course core works them out. |
| `src/landing/about/PageFan.tsx`, `MakeCourse.tsx`, `OpenSection.tsx`, `useMotion.ts` | The fan, the scene, the open section, motion helpers. |
| `src/landing/changelog/ChangelogPage.tsx`, `changelog.css` | The changelog. |
| `src/landing/__tests__/landing-model.test.ts`, `landing-pages.test.tsx` | The tests below. |

`vite.config.ts` gains the two inputs, and the offline copy skips them. `vitest.config.ts` also runs the tests under `src/landing/`.

## Failures

- GitHub cannot be reached: the star count is left out; the changelog and the open section say so and link to GitHub; an older copy is used when there is one.
- Sema's drawing throws: the page carries on without Sema.

## Checks

- The questions on the page equal what the course core's checker works out from the same examples.
- No planet is cut off on stages from phone to wide desk, lifted or not; side planets clear Sema; a planet behind Sema comes forward when pointed at; a drag keeps its speed and settles to the idle turn.
- Titles read as plain lines with the right kind and area; days are newest first; unmerged pull requests are dropped.
- The changelog shows days, filters by kind, says when GitHub cannot be reached, and shows an older copy.
- The landing page leads with its headline and Start Learning, opens a planet's question, switches questions from the chips, names the four steps, and has no long dashes.
