# Blueprint: the landing page and the changelog, redesigned

## Purpose

The owner, 2026-12-12, on the first landing page (#324): it "is terrible", "the changelog wasn't a separate page like how I wanted it to", it "didn't look at references", "wasn't really creative, it wasn't interactive", "didn't look like syntax", and "those planets still haven't been fixed". The references the owner named: Duolingo and Brilliant as the bar for quality ("you have to actually scroll to really appreciate", "designed by humans"), Linear for product design and its sign in, to be bettered rather than copied.

The owner's second round, the same day, after seeing it: "I love the site", and then GitHub should be "just an icon" where references put it; the headline should do "something cool"; the planets should spin better, "especially mobile support"; the pop-ins and the scrolling could be better; the changelog link belongs on the right; the text is "a bit generic" and "sounds AI-generated" and wants "a little hierarchy"; Make a Course and Built in the Open should each be "a separate page"; and the course scene should play "on its own" instead of making you scroll through it.

This replaces the plan in `plan/design/landing.md` (parked on `feat/landing-page`) where they differ, and replaces #324's page.

## Where it lives

Four more pages in Syntax's own Vite build, beside the app, as the parked plan said: `about/` (the landing page), `make/` (Make a Course), `open/` (Built in the Open) and `changelog/`, each an `index.html` with its code in `src/landing/`. They import Syntax's real parts (the pixel Sema, the planets, the lesson player and its question kinds, the tokens, the font), so they never drift from the app. The app stays at the site's root. Links into the app are relative (`../`), so the pages work under any base. The app's offline copy (`sw.js`) skips the four pages' scripts.

Which page a visitor meets first is decided when `next` replaces `main`.

## The bar, on every page

The name with Sema's face, then the places to read: Courses, Make a Course, Built in the Open. On the right, with the tools, the quieter links the way Linear and most product sites keep them: Changelog, and GitHub as its mark alone (its name and live star count are its label for screen readers and its tooltip). Then the color mode, a thin rule, Sign In and Start Learning. On a phone everything but Start Learning folds into a menu.

## The landing page, top to bottom

1. **The hero.** "Learn ___ by doing it." The middle word is the subject of the planet at the front of the orbit (math, physics, data, logic, code), in that planet's colour with an underline that draws in, and it rises into place as the planet changes. Screen readers hear one sentence naming every subject. Under it one line of what Syntax is, Start Learning (filled, with a deeper bottom edge that presses down like a key) and Make a Course. On the right, Sema in the middle of a tilted orbit of five subject planets.
   - It turns slowly by itself. A drag spins it, its speed smoothed over the last moves; let go and it coasts, then settles with the next planet exactly at the front, holds it there a couple of seconds, and starts turning again. The settle is a critically damped spring, so it never overshoots.
   - Pointing at a planet brings it forward even from behind Sema, names it, and Sema looks at it. A mouse press opens its question in the next section.
   - On a touch screen the first tap brings the planet to the front and shows "Try a physics question" under the orbit; that, or a second tap, opens it. A drag or a tap on the empty sky lets go. Phones get bigger planets for the size of the screen.
   - The orbit is sized from its stage so no planet, lifted or not, is ever cut off, and the planets at the sides clear Sema.
2. **Try one.** A real question from the course core's own examples, played by the lesson player itself, in Syntax's thick tab. Subject chips switch the question. Sema sits beside it and reacts, with one short line.
3. **You make the answer.** Three real lesson pages, frozen, that fan out like a hand of cards when the section comes on screen. Pointing at one lifts it.
4. **Two doors.** A card for Make a Course and a card for Built in the Open, each opening its own page.
5. **Pick a planet. Sema is waiting.** Sema, and Start Learning once more.

## Make a Course

1. "Ask your AI for a course." with Make a Course, which opens Syntax Create (`#/create`).
2. **The scene** (N67 item 3), beside four step buttons: type what you want to learn and Syntax writes a message; paste it into your AI; bring the answer back, and three little Semas carry the lessons into the course; play it right away. It plays by itself on a twelve second clock once it is well on screen, pauses when it leaves the screen or the tab is hidden, and stops at the end with Play Again. Pause and Play are beside the steps, and a step button jumps there. Each step shows how far it has got with a thin bar. With reduced motion it shows the finished course, and a step button shows that step finished.
3. **What you need**: a chat AI (ChatGPT, Gemini or Claude, with the marks Syntax Create already shows), something to learn, a minute or two.
4. **Ideas to start from**: Syntax Create's own example asks, and Make Yours.

The words never say API or connect anything, and only claim what Syntax Create does: it writes the message, checks every answer and leaves out what it cannot check, and keeps courses in the library on this device.

## Built in the Open

1. "Watch Syntax get better, one change at a time." with Open on GitHub and Read the Changelog. Beside it, read live: changes in the last 30 days, stars, public projects, and a bar for each of the last twelve weeks of merged changes, which grow when they come on screen. When GitHub's answer may be cut short, weeks older than the oldest change in it are left off rather than shown as quiet.
2. The code on the left (the organisation's public repositories with their stars), and Lately on the right (the newest changes from the changelog).
3. **Help make it better**: tell us what broke (issues), read the plan, see what is being built (open pull requests).

## The changelog

Its own page. Never written by hand (N60 item 5). It is the list of pull requests merged into `next`, read live from GitHub's public API, because their titles are already conventional. Each title becomes a plain line (scope and type removed, first letter capitalised), a kind (New, Fixed, Better, Faster) and an area in plain words (Home, Courses, Sound). Docs, tests, tooling and chores go under a folded "Behind the scenes" for each day.

Look, after Linear's changelog: a date rail on the left with a dot and a line down to the next day, the day's changes in a thick tab on the right, filter chips for each kind, and Show Older Changes for the next hundred.

Why not release-please, as the parked plan said: it needs a new workflow and creates release tags, and this repository's rules keep tags and the release workflow untouched without the owner. Reading merged pull requests needs neither, and the titles are the same ones release-please would read. If the owner wants releases, only `src/landing/shared/github.ts` changes.

GitHub allows about sixty unsigned reads an hour from one address, and a classroom can share one address. Every answer is kept on the device for ten minutes, and when GitHub says no the page shows the older copy and says when it is from. With no copy at all it says GitHub could not be reached and links to the list on GitHub.

## Look

- Syntax's tokens: white or near black ground, ink, cobalt accent, thin borders, 2px thick tabs with no shadow, pill buttons.
- Plus Jakarta Sans only. One large title a screen at 600, names at 500, the rest at 400 (N67 item 6).
- A section's head has three levels, for the owner's "a little hierarchy": a short label in the accent with a dot, the statement, then what it means as its own quieter paragraph.
- Words: short, concrete, in the voice of someone showing a friend. Say what you do on the page (drag, type, tap), never what Syntax "empowers". Only claim what the app does today.
- Left aligned text, one column on phones. No long dashes, Title Case labels.
- Things rise into place the first time they come on screen (`shared/Reveal.tsx`): opacity, 28px of rise and a slight scale, on one soft curve, a little after they are in view so the movement is seen, and one after another in a group. The first frame is drawn in place when scripts do not run.
- Motion moves only transform and opacity. The orbit and the scene stop when they are off screen or the tab is hidden. With reduced motion the orbit does not turn by itself, nothing rises, the scene shows its steps finished, and the fan does not travel.
- The one landing-only touch: the main buttons' deeper bottom edge, which is a darker pill under the face, not a shadow.

## Files added

| File | Why |
|---|---|
| `about/index.html`, `make/index.html`, `open/index.html`, `changelog/index.html` | The pages' entries, with the color mode set before the first frame. |
| `src/landing/shared/boot.tsx` | Font, tokens, saved color mode, then React. |
| `src/landing/shared/SiteHeader.tsx`, `SiteFooter.tsx`, `SemaBoundary.tsx`, `landing.css` | The bar, the foot, Sema's error boundary, shared styles. |
| `src/landing/shared/GitHubMark.tsx`, `Reveal.tsx`, `useMotion.ts` | GitHub's mark, the rise into place, motion helpers. |
| `src/landing/shared/changelogModel.ts` | Titles to lines, kinds and areas; grouping by day; counts by week. Pure. |
| `src/landing/shared/github.ts` | Live reads with the ten minute copy, stars, pulls, repositories. |
| `src/landing/shared/links.ts` | Where the pages point. |
| `src/landing/about/AboutPage.tsx`, `HeroTitle.tsx`, `about.css` | The landing page and its headline. |
| `src/landing/about/OrbitHero.tsx`, `orbitMath.ts` | The orbit and its numbers. |
| `src/landing/about/TryOne.tsx`, `subjects.ts`, `workedQuestions.ts` | The real question, its subjects, and the questions as the course core works them out. |
| `src/landing/about/PageFan.tsx` | The fan. |
| `src/landing/make/MakePage.tsx`, `CourseScene.tsx`, `make.css` | Make a Course and its scene. |
| `src/landing/open/OpenPage.tsx`, `open.css` | Built in the Open. |
| `src/landing/changelog/ChangelogPage.tsx`, `changelog.css` | The changelog. |
| `src/landing/__tests__/landing-model.test.ts`, `landing-pages.test.tsx` | The tests below. |

`vite.config.ts` gains the four inputs, and the offline copy skips them. `vitest.config.ts` also runs the tests under `src/landing/`.

## Failures

- GitHub cannot be reached: the star count is left out; the changelog and the open section say so and link to GitHub; an older copy is used when there is one.
- Sema's drawing throws: the page carries on without Sema.

## Checks

- The questions on the page equal what the course core's checker works out from the same examples.
- No planet is cut off on stages from phone to wide desk, lifted or not; side planets clear Sema; a planet behind Sema comes forward when pointed at; a drag keeps its speed and settles to the idle turn; the front planet is known; a chosen planet comes forward the short way; a flick settles on a planet ahead of it and the spring never overshoots; one jumpy move cannot fling the orbit; phones get bigger planets.
- Titles read as plain lines with the right kind and area; days are newest first; unmerged pull requests are dropped.
- The changelog shows days, filters by kind, says when GitHub cannot be reached, and shows an older copy.
- The landing page leads with its headline and Start Learning, keeps GitHub as its mark and the changelog on the right, opens a planet's question, switches questions from the chips, and has no long dashes.
- Make a Course names the four steps, jumps to a step from its button (finished with reduced motion), sends Make a Course to Syntax Create, and has no long dashes.
- Built in the Open shows the newest changes and the code, says when GitHub cannot be reached, counts changes by week and for the last month, and has no long dashes.
