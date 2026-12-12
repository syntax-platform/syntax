# Blueprint: the landing page and the changelog, redesigned

## Purpose

The owner, 2026-12-12, on the first landing page (#324): it "is terrible", "the changelog wasn't a separate page like how I wanted it to", it "didn't look at references", "wasn't really creative, it wasn't interactive", "didn't look like syntax", and "those planets still haven't been fixed". The references the owner named: Duolingo and Brilliant as the bar for quality ("you have to actually scroll to really appreciate", "designed by humans"), Linear for product design and its sign in, to be bettered rather than copied.

The owner's second round, the same day, after seeing it: "I love the site", and then GitHub should be "just an icon" where references put it; the headline should do "something cool"; the planets should spin better, "especially mobile support"; the pop-ins and the scrolling could be better; the changelog link belongs on the right; the text is "a bit generic" and "sounds AI-generated" and wants "a little hierarchy"; Make a Course and Built in the Open should each be "a separate page"; and the course scene should play "on its own" instead of making you scroll through it.

The owner's third round, the same day: it "looks so AI-generated", the text is "weird", Build Open looks "pretty bad" and "all these are little and small"; "just call it, say, Open Source", "small", beside Changelog; Courses should "show just like something" instead of taking you to the app's home; "you broke the spinning thing", and pulling the planets "should be a little bit smoother and snappier", with each planet "a little nicer"; Start Learning should show "the onboard that we kind of designed", then "the sign-in thing, the Sign Up Later button", designed "end to end"; "instead of About it should be Landing"; and "if you don't have an account for syntax it should auto-route you to Landing", "like a real designed website".

This replaces the plan in `plan/design/landing.md` (parked on `feat/landing-page`) where they differ, and replaces #324's page.

## Where it lives

Five more pages in Syntax's own Vite build, beside the app: `landing/` (the landing page), `courses/`, `make/` (Make a Course), `open-source/` and `changelog/`, each an `index.html` with its code in `src/landing/`. They import Syntax's real parts (the pixel Sema, the planets, the lesson player and its question kinds, the tokens, the font), so they never drift from the app. The app stays at the site's root. Links into the app are relative (`../`), so the pages work under any base. The app's offline copy (`sw.js`) skips the five pages' scripts.

## The way in, end to end

1. **Someone new opens Syntax's address.** A small script in the app's `index.html` (`#sx-landing-gate`) runs before anything draws and sends them to `landing/`. New means all of these: no route after the `#`, no `?app`, no course on this device ever (`syntax.site.had-course.v1`), onboarding never started, no Syntax data on the device, and no Clerk sign-in cookie. Everyone else goes straight into the app as before. `?app` opens the app regardless.
2. **Start Learning** on any page goes to `#/welcome` for someone new, so the gate never sends them back, and to the app's Home for someone who has been through onboarding or has a course (`startLearningUrl` in `shared/links.ts`, reading the app's own keys).
3. **Onboarding** has five steps: meet Sema, pick a subject and a goal, try one question, **keep your progress**, and the route. Step four offers Sign Up, which opens the Sign In window on its Sign Up tab, and Sign Up Later, which goes on without an account. Someone already signed in never sees it.
4. **The route** now leads with one of Syntax's own courses for the subject picked, when the device has none, so nobody new lands on an empty library. Starting it adds the course to the device, the way Add does.
5. **A course card** on the landing page or the Courses page links to `#/start/<id>`, which adds that course and opens it. **Sign In** links to `#/sign-in`, which opens the app with the Sign In window up. Both are read once before the app draws (`src/site/entryLinks.ts`) and replaced in the address, so Back does not repeat them.

## The bar, on every page

The name with Sema's face, then the places to read: Courses and Make a Course. On the right, quieter and smaller, the way Linear and most product sites keep them: Changelog, then GitHub as its mark alone (its name and live star count are its label for screen readers and its tooltip). Then the color mode, a thin rule, Sign In and Start Learning. Open Source is in the footer only (N72 item 21). On a phone everything but Start Learning folds into a full-screen menu: large rows for the places and Changelog, GitHub and dark mode as chips, and Start Learning and Sign In at the bottom.

## The landing page, top to bottom

1. **The hero.** "Learn ___ by doing it." The middle word is the subject of the planet at the front of the orbit, in that planet's colour. The leaving word fades as it slides out, so two words never sit on top of each other. Under it one line, Start Learning and See the Courses. On the right, Sema in a tilted orbit of five subject planets, each with a soft glow in its own colour and a shadow under it.
   - It turns slowly by itself. A drag grabs the orbit where you hold it: the planet under the pointer stays under the pointer, at the front and at the back (`dragTurn` in `orbitMath.ts`). Close to Sema, where that angle jumps about, it follows the sideways move instead. A throw is capped and fades faster than before, then settles a planet at the front with a stiffer spring, so it feels snappy without flying off.
   - Pointing, pressing and tapping work as before.
   - The hero is Syntax blue from edge to edge, as the owner asked, and the bar above it is blue too while it sits over the hero (`blueOver` on `SiteHeader`, measured on resize, never while scrolling). Words are white, the headline's last line, "by doing it.", is a pale blue, and the subject word is a pale wash of its planet's colour. Start Learning is white with blue words; See the Courses is outlined in white.
   - On the blue, white line drawings brought back from the first landing page, which the owner liked: a ringed planet with hatched shading, sparkles, small rings, and a paper plane under the buttons that flies in on a dotted trail with one loop in it. Pointing at the plane, or tapping it, sends it round a loop the loop (`home/HeroSky.tsx`, `shared/SkyArt.tsx`). Each orbit planet sits in a soft white light so the blue planets stand apart from the ground.
2. **Try a question from a real lesson.** A light wash of the same blue, with a wide dotted orbit, a planet and sparkles drawn in blue. The question sits in a card with a soft blue edge under it. A real question played by the lesson player itself. Subject chips, white on blue, switch it. Sema reacts in one short line on a white bubble.
3. **Every page asks you to do something.** Three real lesson pages that fan out like a hand of cards. On a phone they sit in a row you swipe, one at a time.
4. **Start with one of these.** Three real course cards and a link to all of them.
5. **Make a course about anything.** A band with the idea in one line and a picture of a request turning into a four lesson course.
6. **Ready for your first lesson?** Sema, and Start Learning once more.

## Courses

Every course in `courses/*.syntax`, read at build time by a small Vite plugin (`virtual:syntax-course-list`), so the page is never out of step with the courses the app ships. Each card shows its planet, subject, size (lessons and questions), name, description and numbered lessons, and the whole card starts it. The last cell is Make a Course, for a course on something else.

## Make a Course

Built on N71: there is no prompt. The lead says to connect ChatGPT, Gemini or Claude to Syntax once and then ask it for a course; the button is Connect Your AI (Syntax Create). Until the connect link is switched on (`VITE_SYNTAX_CONNECT_URL`), a note says connecting opens soon and points to Syntax's own courses. The scene's steps: Connect your AI, Ask for a course, Syntax checks it, Play your course; it shows Syntax's link going into the AI, "@Syntax" and the ask typed in a chat, the AI's reply handing the lessons over, and the course card filling in with every answer checked. What you need: ChatGPT, Gemini or Claude, with who each lets connect; a computer, one time; a Syntax account. On a phone the scene sits under its heading and above the steps.

## Open Source

1. "Open Source", with View on GitHub and Read the Changelog.
2. One wide card, read live: changes in the last 30 days, stars (or, while there are none, the number of free courses), public projects, and a bar for each of the last fourteen days. Three pages of changes are read, and when the last one is nearly full, days older than the oldest change are left off and the count shows a plus.
3. Projects on the left, Recent changes on the right.
4. **Found a problem?** Report a problem, read the plan, see work in progress.

## The changelog

Its own page. Never written by hand (N60 item 5). It is the list of pull requests merged into `next`, read live from GitHub's public API, because their titles are already conventional. Each title becomes a plain line (scope and type removed, first letter capitalised), a kind (New, Fixed, Better, Faster) and an area in plain words (Home, Courses, Sound). Docs, tests, tooling and chores go under a folded "Behind the scenes" for each day.

Look, after Linear's changelog: a date rail on the left with a dot and a line down to the next day, the day's changes in a thick tab on the right, filter chips for each kind, and Show Older Changes for the next hundred.

Why not release-please, as the parked plan said: it needs a new workflow and creates release tags, and this repository's rules keep tags and the release workflow untouched without the owner. Reading merged pull requests needs neither, and the titles are the same ones release-please would read. If the owner wants releases, only `src/landing/shared/github.ts` changes.

GitHub allows about sixty unsigned reads an hour from one address, and a classroom can share one address. Every answer is kept on the device for ten minutes, and when GitHub says no the page shows the older copy and says when it is from. With no copy at all it says GitHub could not be reached and links to the list on GitHub.

## Look

- Syntax's tokens: white or near black ground, ink, cobalt accent, thin borders, 2px thick tabs with no shadow, pill buttons.
- Plus Jakarta Sans only. One large title a screen at 600, names at 500, the rest at 400 (N67 item 6).
- A section's head has two levels: a large statement, then what it means as its own quieter paragraph. No small labels above headings; the owner read them as "little and small" and as AI-made.
- Words: plain enough for a grade 9 student. Say what you do on the page (drag, type, tap), never what Syntax "empowers". Only claim what the app does today. No "X, not Y" contrasts, no setups like "Here's the thing", no three-word fragments for drama; written against the public stop-slop and unslop checklists, read as references only.
- Left aligned text, one column on phones. No long dashes, Title Case labels.
- Things rise into place the first time they come on screen (`shared/Reveal.tsx`): opacity, 28px of rise and a slight scale, on one soft curve, a little after they are in view so the movement is seen, and one after another in a group. The first frame is drawn in place when scripts do not run.
- Motion moves only transform and opacity. The orbit and the scene stop when they are off screen or the tab is hidden. With reduced motion the orbit turns slowly instead of stopping, a drag still coasts, reveals fade without rising, the scene still plays with the helpers hidden, and the fan does not travel (N72 item 19).
- The one landing-only touch: the main buttons' deeper bottom edge, which is a darker pill under the face, not a shadow.
- Line drawings: one ink, white on the blue hero and Syntax blue elsewhere, 3px strokes, hatching for shade, filled with the ground so dotted lines pass behind them. Sparkles twinkle and planets drift only while their section is on screen (`useOnScreen`); with reduced motion the sparkles only glint and the plane and its trail fade in place.
- The blue hero is #1d55ee in light mode and #1a49d2 in dark mode, with white words (5.9:1 and higher). The question band and Make a course's panel are light tints of the same blue instead of grey.

## Files added

| File | Why |
|---|---|
| `landing/`, `courses/`, `make/`, `open-source/`, `changelog/` `index.html` | The pages' entries, with the color mode set before the first frame. |
| `src/landing/shared/` | The bar, the foot, Sema's error boundary, shared styles, GitHub's mark, the rise into place, motion helpers, the changelog model, live GitHub reads, and where links point. |
| `src/landing/home/` | The landing page: headline, orbit and its numbers, the hero's line drawings and plane, the real question, the fan. |
| `src/landing/courses/` | The Courses page and the course card the landing page also uses. |
| `src/landing/make/`, `src/landing/open-source/`, `src/landing/changelog/` | The other pages. |
| `src/site/entryLinks.ts`, `src/site/courses/subjectPlanet.ts` | `#/start/<id>`, `#/sign-in`, `#/sign-up`, and the course for a subject. |
| `index.html` (`#sx-landing-gate`) | Sends someone new to the landing page. |
| `src/landing/__tests__/`, `src/site/__tests__/entry-links.test.tsx` | The tests below. |

`vite.config.ts` gains the five inputs and the course list plugin, and the offline copy skips the pages. `vitest.config.ts` runs the plugin too. Onboarding (`src/site/onboarding/`) gains its fourth step; `plan/blueprints/web-onboarding.md` says so.

## Failures

- GitHub cannot be reached: the star count is left out; the changelog and the open section say so and link to GitHub; an older copy is used when there is one.
- Sema's drawing throws: the page carries on without Sema.

## Checks

- The questions on the page equal what the course core's checker works out from the same examples.
- No planet is cut off on stages from phone to wide desk, lifted or not; side planets clear Sema; a planet behind Sema comes forward when pointed at; a drag keeps its speed and settles to the idle turn; the front planet is known; a chosen planet comes forward the short way; a flick settles on a planet ahead of it and the spring never overshoots; one jumpy move cannot fling the orbit; phones get bigger planets.
- Titles read as plain lines with the right kind and area; days are newest first; unmerged pull requests are dropped.
- The changelog shows days, filters by kind, says when GitHub cannot be reached, and shows an older copy.
- A drag keeps the planet under the pointer, moves the front planet the way the pointer goes, turns calmly next to Sema, and a throw is capped.
- The landing page leads with its headline and Start Learning (to onboarding for someone new), shows three real courses that each start their own first lesson, keeps GitHub as its mark with the changelog on the right and Open Source in the footer only, opens a planet's question, switches questions from the chips, and has no long dashes.
- The Courses page lists every course with its lessons and a link that starts it.
- Start Learning sends someone new to onboarding and someone who has started into the app.
- Entry links open the Sign In window on the right tab, add and open a course once however often the link is used, go to the library for an unknown course, and leave every other address alone.
- The gate sends someone new at the bare address to the landing page, and lets in anyone who chose a page in the app, used Syntax on the device, or is signed in.
- Onboarding's fourth step offers Sign Up, goes on with Sign Up Later, and is skipped for someone signed in; the route starts one of Syntax's own courses when the device has none.
- Make a Course names the four connect steps, jumps to a step from its button, sends Connect Your AI to Syntax Create, shows no prompt to copy, and has no long dashes.
- Open Source shows the newest changes and the code, says when GitHub cannot be reached, counts changes by week and for the last month, and has no long dashes.

## Round 5 (N72 items 18 to 22)

The owner's fourth round: the planets did not move and were too close to the blue, Open Source was still in the bar, Make a Course still described a prompt that Syntax no longer makes, there were many polish issues, and "the worst thing is the mobile support". Brilliant is the reference. What changed: planets on white discs and Sema on a pale moon; a calm turn and real coasting with reduced motion; Make a Course rebuilt on N71's connect flow; Open Source in the footer only; a full-screen phone menu; the four subjects on `next` with a filter on Courses; and a phone pass on every page (chips on one line, the fan drawn whole, lessons folded on phone, the scene under its title, eight changes a day on the changelog with Show all, no zero star counts).
