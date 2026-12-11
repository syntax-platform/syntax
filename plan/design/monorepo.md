# One repository, course work only: Canvas moves into Syntax (N62)

Status: decided 2026-12-11; partly replaced the same evening by N63 (`editor-rewrite.md`): the old Canvas leaves the repository and the course editor is rewritten inside the Syntax website. The data layer section below still holds. This supersedes sections 3 and 5 of `foundation.md` and the F2 to F3 order there. Section 1 (the course core is the only way a course changes), section 2 (a course is a canvas, a lesson is a page, a course page is a frame drawn by the course renderer) and section 4 (reorganise Syntax, one logger) still hold.

## What the owner asked

Dictated on 2026-12-11, after seeing the Canvas preview:

> "does it still support all these other rendering stuff, like those should be old, and actually just make this a mono repo within syntax with JUST the actual course stuff. When you get in, only that: the image with its name on the course page on Syntax. The rest you completely redesign the UI in Syntax like I said. And the AI button with three icons."

A first reading proposed a from-scratch editor made of forms beside the website. The owner rejected it: "this is not what I want at all, there is so much slow". That reading dropped what the owner asked for on the evening of 2026-12-11: course pages shown in Doop's windows, where the AI's changes appear live. It was also a slow rewrite.

## The decision

1. **Canvas moves into the Syntax repository now, in one step, with its history** (`git subtree add --prefix=canvas`). The `syntax-canvas` fork takes no more work and is archived once the preview runs from Syntax.
2. **Everything that is not course work is cut in big pieces.** Going:
   - the free HTML and design frames, and the drawing tools;
   - components and libraries, prototypes, themes and tokens, guides, exports and imports;
   - Doop's dashboard, templates, community, billing and plans;
   - the integrations, automations, apps and plugins;
   - Doop's email sign-in.

   Ideas from N61 (page flow, a course's look, reusable parts, printable lessons) come back only when a course needs them, built inside the course system.
3. **What stays is course work:**
   - sign-in with Syntax's Clerk;
   - the canvas with each course page as a window drawn by the course renderer (F1);
   - the AI's edits arriving live in every open window;
   - the live room, presence and version history;
   - people and roles on a course;
   - publishing per page and per course.
4. **Getting in shows only your courses,** as Syntax's course cards: the cover image with the course's name, as on Syntax's course page. Plus New Course.
5. **Inside a course:** the page windows on the canvas, the lessons, and the AI button with its three icons. Every piece of chrome is designed new in Syntax's look (`plan/UI-FINAL.md`), using the website's tokens and parts.
6. **Fast.** The bundle shrinks with the cut. The server sends compressed files. A load budget is set and checked on the preview.

## The data layer between the core and every app

The owner, dictated right after: "there is also so many features we need for courses still, such as the data layer between is bad". Today:
- A course page's data lives inside frame HTML.
- Lesson order comes from where the frames sit on the canvas.
- One course is put back together from three places: the canvas, its pages and its frames.
- Syntax keeps its own copies, sent over a message bridge.
- Syntax and Canvas pin two different commits of the core.

The fix:
1. **One source of truth.** The server keeps each course as one checked document with a version number. Every change is a batch of core operations saved in order (`course_changes`). That log is the history, the undo and the live feed.
2. **Frames are views, not storage.** The server writes a course page's window from the document. Order, names and content come from the document, never from frame positions or HTML.
3. **Everyone uses the same door.** Canvas's AI, the CLI, the MCP and Syntax all read the document and send operations through one endpoint. Syntax reads a course's published release from it, not a copy over the bridge.
4. **One core.** The core moves into the repository too (`packages/course`, with its history), so every part runs the same commit.

## The layout

```
/          the Syntax website (unchanged)
canvas/    Syntax Canvas: its server and its web app, moved in from syntax-canvas with its history
packages/course/  the course core, moved in from syntax-course with its history
plan/      the plan
```

- `canvas/` keeps its own `package.json`, lockfile and tests for now, so the move changes nothing that runs.
- The root website's TypeScript, Vite, vitest and lint configs ignore `canvas/`.
- One CI workflow runs each part.
- Shared parts are reused by import (the course cover, the AI button, the tokens) once both sides build together. Until then they are copied once, with a note naming the source.

## Order

Each step is one PR into `next` and ends with a preview link and screenshots.

1. **The move:** `canvas/` and `packages/course/` with their history; the root configs ignore them; their own checks pass inside them.
2. **The data layer:** the course document and its change log as the one source of truth, and frames written from it.
3. **The big cut:** the routes, pages, panels, tools, server modules and tests listed in point 2 go. The typecheck and the remaining tests pass, and the bundle size is measured before and after.
4. **Getting in:** the course cards, with nothing else.
5. **Inside a course:** the new chrome in Syntax's look, the page windows, and the AI button with the three icons.
6. **Speed:** compression, splitting, and a load budget checked on the preview.
7. **The preview from Syntax** on Iris over https. Then the fork is archived.

## Rejected

- **Pruning the fork in many small PRs:** too slow, and the owner wants one place.
- **A from-scratch editor of forms beside the website:** it loses the live windows the owner asked for, and it is slow.
- **Moving the website into `apps/web/` now:** churn with no gain until it is needed.
