# The landing page and the changelog

The owner (2026-12-11): "a REALLY GOOD AND THOROUGH landing page for Syntax that loads with Sema flying in, super creative", "the best libraries and templates base for like changelog page", "link to my GitHub, but really cool". N60 records it.

## Where it lives

Two more pages in Syntax's own Vite build, beside the app: `about/index.html` (the landing page) and `changelog/index.html`. They import Syntax's real parts (the pixel Sema, the lesson graph, the tokens, the font), so they never drift from the app, and they deploy with it. The app stays at the site's root; which page a visitor meets first is decided when `next` replaces `main`.

## What a visitor sees

The subject is Syntax: interactive lessons in maths and code, a mascot that is a semicolon, courses that are files anyone (or any AI) can write, built in the open.

1. **The hero.** A faint lesson grid. Sema flies in from the lower left along a parabola that draws itself on the grid as Sema goes, leans into the flight, squashes on landing beside the headline, blinks, bobs once, then watches the cursor. A tap on Sema pokes it. This is the one orchestrated moment on the page; nothing else moves by itself. Headline: "Learn maths by moving it." Two actions: Open Syntax, and the GitHub repository with its live star count.
2. **A real question.** The lesson graph from the app with one draggable point: "Drag the point so the line climbs 2 for every 1 across." Check says right or what to change, with the rise and run drawn. Keyboard works (the graph's own handles).
3. **A course is a file.** A short `.syntax` file beside the lesson list it becomes. Three ways to make one: by hand, in Syntax Canvas, or by asking an AI. Links to `syntax-course`.
4. **Built in the open.** The repositories as rows (name, one plain line, link), not a card grid.
5. **Lately.** The three newest changelog entries and a link to the changelog.
6. **Footer.** GitHub, the changelog, the app.

The changelog is never written by hand (the owner, 2026-12-11: "I TOLD YOU TO USE A LIBARY, it should get live"). release-please, the library Doop and Syntax Canvas already use, opens a release pull request from the conventional-commit titles merged into `next` and, when it is merged, publishes a GitHub release with generated notes and a `CHANGELOG.md`. The changelog page reads the GitHub releases live from GitHub's API and renders their notes with react-markdown, newest first; the landing page shows the newest three. If GitHub cannot be reached the page says so and links to the releases on GitHub.

Parked on 2026-12-11 behind the foundation (the owner: Canvas, the CLI and the course data primitives first). Branch `feat/landing-page` holds the start.

## Look

- Syntax's tokens (white or near-black ground, ink, cobalt accent, 1px borders, 2px outlined windows, pill buttons), light and dark from the person's saved Syntax setting or the system.
- Plus Jakarta Sans only; the hero headline at display size, weight 700, tight tracking. Monospace only inside the `.syntax` file.
- Left-aligned text, one column on phones.
- No eyebrow labels, no numbered markers, no card grid, no arrows appended to links, no em dashes, Title Case labels.

## Failures

- The star count fails to load: the button shows without a number; logged once.
- Reduced motion: Sema is already seated, the curve already drawn.
- Sema's renderer throws: the page carries on without Sema (an error boundary), logged.

## Checks

- Test: the changelog page orders releases newest first and shows the not-reachable state with a link.
- Test: the slope check accepts only a slope of 2 and says why otherwise.
- Build passes; screenshots of the landing page (desk and phone, light and dark, mid-flight and landed) and the changelog at a private preview.
