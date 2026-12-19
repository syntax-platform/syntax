# Syntax Canvas inside Syntax (N66)

Status: written 2026-12-11 after the owner rejected the first editor plan (22:26), then checked by three critics (the owner's words, a teacher's walk, the technical joint) and revised. It replaces "The binding plan" in `editor-rewrite.md` and its mockup.

Source: every owner message about Canvas, word for word (31 messages, collected 2026-12-11, kept privately in the planning folder as `owner-words-canvas.md`). The most important is the long message of 2026-12-11 16:39.

**A reversal, stated:** the studies in `plan/research/editor/` (`tech.md`, `doop-server.md`) recommended the editor as a lazy `/edit` route inside the website's own build. The owner's words reverse that: Canvas is built apart ("I don't want it in the normal compilation process") and opened over Syntax in the same window. The rest of those studies (sync, server, Doop's features) still holds.

## 0. The words this plan answers

- "Syntax Canvas should not be a separate website because then it'll disconnect the users. It needs to have this same profile."
- "Clicking on the dropdown or clicking 'Make a course' would still show the Syntax UI ... it opens up above the Syntax dev. It's the same window, but it opens up and you can click back. It's super smooth and feels like it's the exact same site."
- "It should say 'Loading Syntax Canvas.' Clicking back smoothly takes me back into Syntax." "a back arrow only at the top ... that we disabled in the UI but still in code."
- "literally connected, not through just glue ... I don't want it in the normal compilation process."
- "same profile dropdown"; "the same clerk thing"; "a new document tab in profile for these settings"; "account management stuff for each course IN a thought out way".
- "I can click on a course and it opens up in the Doop menu. Each page for the course allows you to click through ... instead of the HTML system that Doop has, we have a syntax course like Syntax ... very simple. A teacher could use it."
- "you see the ai changes live"; "each page in the course you can publish".
- "the ai button on syntax to open up a window to connect claude gemini chatgpt ... really easy for novices"; "should just show the ai steps not sending a message to it"; "the people using this don't know what an API is".
- "why is there html there"; "layers massively simplified"; "I actually click on the stuff"; "the agents thing just should be removed"; "it does a lot of animations"; "why is there the on and off button ... a really good pancake menu".
- "the most important thing is the canvas, cli, data PRIMITIVE SYSTEM ... the codebase is a mess and needs major reorganization ... good logs."
- "we already designed the UI on the old Syntax Learning site on Stable ... It's something I approved, and it is miles better."
- "we are not working on the mcp yet, we are building the foundations for the mcp."

## 1. Who uses it, and the words they see

A teacher, or anyone who wants to make a course, usually with an AI doing most of the writing. Not a developer.

Never on a screen: API, key, token, MCP, server, JSON, schema, HTML, code, layer, frame, component, element, deploy, repository, version number, sync.

Used instead: course, lesson, page, question, answer, hint, your AI, connect, allow, publish, share, people, can edit, can view, saved, earlier versions, undo.

## 2. The foundation underneath (first, as the owner ranked it)

1. **What a course is.** One shared course core, `packages/course`: the course document, its page kinds, the changes that can be made to it, and the checks that refuse a bad change with a plain fix. Syntax, Canvas, the server, the command-line tool and, later, AIs all use it. Done in part; it grows with each page kind.
2. **The `.syntax` file.** A course saved as one file in the core's format, for import, export and the command-line tool.
3. **The server** (`server/`, merged in #306): one checked document per course, every change kept with its undo, live rooms, people and roles, publishing, AIs allowed the way a person signs in. The MCP is not built; its actions are plain functions it will call later.
4. **The command-line tool** for strong authors, replacing the SDK repository without losing its work (owner, 16:39). Its own plan, next after C1.
5. **The codebase reorganised, with one logger** (running now: React 19 first, then folders by what a person does).
6. **The course page itself.** Canvas's windows draw a page exactly as Syntax's player does, with one renderer. The player goes back to the Stable "Syntax Learning" design the owner approved, reusing its code: its own track (P), which the windows follow.

## 3. How Canvas is joined to Syntax

1. **One site, two builds.** Canvas is its own app in the monorepo, `canvas/`, an npm workspace with its own Vite build, written new (Doop is a reference only). Its one output is a module, `canvas/entry.js`, that exports the Canvas screen. It is not part of Syntax's build; CI builds it after the site and copies it to `/canvas/` beside the site. Learners download none of it, and the offline cache leaves it out.
2. **One React, one Clerk, one router, one course core.** Canvas's build leaves out React, React DOM, Clerk, wouter and the course core. The site provides each as a small file with a fixed name under `/shared/`, and one import map in `index.html` points Canvas at them. Canvas renders inside Syntax's own React tree, under Syntax's Clerk, so the signed-in person, the theme and the router are simply there. CI fails if Canvas's files contain their own React or Clerk.
3. **In development** there is one server: the site's dev server answers `/canvas/entry.js` with Canvas's source, so editing either side reloads normally.
4. **Opening.** The layer that exists today (`src/site/deprecated/canvas/CanvasLayer.tsx`, an iframe of a separate Canvas website talking through messages, N56) is replaced: the layer shows "Loading Syntax Canvas" with Sema at once, loads `/canvas/entry.js`, and renders it. After the first opening the file is cached, so the loading line shows only for a moment.
5. **Addresses.** `#/canvas`, `#/canvas/<course>`, `#/canvas/<course>/<page>`. The layer is open exactly when the address says so, so the browser's Back closes it. Syntax underneath keeps the page you came from, with its scroll, rendered from where you came from rather than from the address.
6. **Going back.** The back arrow at the top left (the existing back bubble, labelled with where you came from: "Library", "Home", "Your Profile"), the browser's Back, or Escape: Canvas lowers away in one smooth motion and Syntax is exactly as it was. Opened from a link with nothing underneath, Back goes to Home.
7. **The same pieces.** Canvas shows Syntax's own top bar parts: the profile button and its dropdown, the AI button, the sign-in window, the tokens and the `ui` kit. The ones that hold a signed-in state come from Syntax itself, the rest from a shared `packages/ui`.
8. **Signed out.** "Make a Course" while signed out opens Syntax's sign-in window (Clerk, the designed one), then Canvas.
9. **Data.** Canvas reads and changes courses only through the server, with the person's Clerk sign-in. Syntax's Library shows a published course from the same place: nothing is copied between them.

## 4. The journeys

Each journey is the test: an agent that did not build it walks it on the preview and checks each step before the owner sees it.

**J1. Getting in.** Two doors: the Library's "Make Your Own Course" (small, really good), and a new row in the profile dropdown, **Make a Course**. Either one: "Loading Syntax Canvas", then your courses, each the course's cover with its name as on Syntax's course page, plus New Course.
- **First time ever:** one plain line and two choices, "Start a Course Yourself" and "Have Your AI Start One" (which opens Connect Your AI), and a sample course you can open and change.

**J2. Back.** The back arrow, the browser's Back, or Escape: Canvas lowers away; Syntax is where it was, with no reload.

**J3. A new course.** New Course asks only for a name. The cover colour is picked for you and can be changed later. The course opens on its first page, ready to type.

**J4. Inside a course.** The top bar: back arrow, the course name, Saved, the AI button, Share, the profile button, and the pancake menu. Below it:
- On the left, the lessons and, under each, its pages, each with a small mark of its kind. This is all that is left of Doop's layers. Drag to reorder (on a phone, Move Up and Move Down).
- In the middle, the course as Doop's canvas: each page its own window, a lesson per row, drawn exactly as a learner sees it.
- **Click through:** clicking a page in the list, or double-clicking a window, opens that page large in the middle with Back and Next to go through the lesson, like a slide show; Overview returns to the windows. A course opens on its first page, large.
- The pancake menu: Rename, Change Cover, Earlier Versions, Duplicate, Delete Course. Help sits in the top bar, outside the menu. No on and off switches anywhere.

**J5. Changing something.** Text you can change shows a soft outline when the pointer is on it. Click the text itself, a question, or an answer choice, and type: it changes right there, in the page. Each answer choice has a ✓ to mark it right. What a learner sees later (the hint, what is said after a wrong answer) opens in a small card beside what you clicked. The plus at the end of a lesson's row adds a page; the plus under the lessons adds a lesson. "Saved" shows after each change. Undo and Redo always work, also after a reload. A first-time hint says "Click any text to change it".
- **An empty course or page** says what to do: type, or ask your AI.

**J6. Watching your AI.** When your AI works on the course, the page it is changing shows its mark and "Claude is changing this page", and the change appears as it is made. You can keep working: the text you are typing in is yours; the AI's change to that same text waits until you stop and then shows as a suggestion you can keep or drop. The AI button shows the AI's steps as plain lines ("Added a page to Lesson 2", "Changed the hint on page 3"), newest first, each with Undo. There is no box to type into: you talk to your AI where you already do.

**J7. Connecting your AI.** The AI button, the three marks and a plus, is on Syntax and in Canvas, with the label "Make a Course With Your AI". Pressed: a window "Connect Your AI" with Claude, ChatGPT and Gemini. Each opens three plain steps with pictures and a ready sentence to say to your AI ("Make a five-page lesson on fractions for ten-year-olds in Syntax"). The last step is Syntax asking "Let Claude work on your courses? It can add and change pages in courses you choose. You can remove it at any time." with Allow. The plus is "More AIs Soon". Interface only for now: the owner said "we are not working on the mcp yet". The server side is ready (#306).

**J8. Sharing and publishing.** Share (top bar) opens one window:
- **Publish Course:** one button; under it, "3 pages changed since you last published". Each page window also shows Draft or Published quietly under it, so a single page can be published from its own small menu.
- **Anyone With the Link:** Off, or Can View, with Copy Link.
- **People:** invite by email, each Can Edit or Can View, Remove.
A failed publish says what happened in plain words and offers Try Again. Learners in Syntax only ever see published pages.

**J9. Every course's settings in one place.** The profile dropdown's Your Account (Clerk's account window, the one Syntax opens today) gets a new tab, **Your Courses**: every course you make or help make, each with the same People, Link and Publish settings as Share, plus Delete Course. A second part, **Your AIs:** the AIs you allowed, each with Remove. Opened from inside Canvas, Your Account opens on this tab.
- Reading kept from the owner's words: "a new document tab in profile" is read as a tab in Your Account, because at 16:39 the owner said Canvas's "Your Account" should show Canvas's settings. The settings are one shared piece, so placing them on Syntax's Profile page instead is a small change.

**J10. On a phone.** Canvas opens the same way. A page shows large with Back and Next; the lessons list is a sheet; everything a desk can do works, with Move Up and Move Down for arranging.

**J11. When things go wrong.**
- **No internet:** a quiet line "You're offline. Your changes are kept and will be sent." Changes wait on the device and go out when it is back.
- **Someone else is here:** small faces of who has the course open; a page someone else is typing in shows their name.
- **A change that cannot be made** (for example a question with no right answer): the reason in plain words where you made it, and how to fix it.
- **Canvas cannot load:** "Syntax Canvas didn't open. Try Again", with Back still working.
- **Signed out or no longer allowed while working:** a plain note and the way back in; nothing typed is lost.
- **Deleting:** pages and lessons come back with Undo; a deleted course waits 30 days in Your Courses under "Recently Deleted"; Earlier Versions shows the course as it was at a time you pick ("Yesterday, 3 pm") with Restore.

## 5. Taken from Doop, and left behind

Kept as ideas, written new: the canvas of windows, moving around it, live changes from people and AIs, faces of who is here, earlier versions, undo.

Left behind: HTML and code everywhere, drawing tools, layers, components, styles, the agents panel and its chat, templates, integrations, billing, Doop's own home, settings and sign-in, its many animations.

Later, not now: Doop's clickable prototypes, reworked into page flow inside a lesson (owner, 20:44); cutting and speeding Doop-derived code and tests (owner, 20:38).

## 6. Build order, each ending in something to click

| # | What | Something to click |
|---|---|---|
| C1 | The joint: `canvas/` workspace with its own build; the shared files and import map; dev serving; the layer with "Loading Syntax Canvas"; addresses; back arrow, browser Back, Escape; the Make a Course row; signed out through sign-in; the old iframe layer and its messages removed. Canvas shows a plain screen with your name from the shared sign-in. | open and close Canvas from the Library and the dropdown |
| C1b | Your courses from the server as cover cards, New Course (name only), first-time screen with the sample course | make a course |
| C2 | Shared parts in `packages/ui`; the profile dropdown and AI button the same in both | the same dropdown in Syntax and Canvas |
| P | The player back to the approved Stable design, one renderer for the player and Canvas's windows (own track, own plan) | play a lesson in Syntax |
| C3 | Inside a course: top bar, lessons list, windows, click through, the pancake menu, Help | open a course and click through it |
| C4 | Changing things in place, the ✓, the small card, add and reorder, Saved, undo and redo | fix a typo and mark the right answer |
| C5 | Live: another tab's and an AI's changes as they happen, your typing wins, faces | two windows change one course |
| C6 | The AI button: Connect Your AI (interface), the AI's steps with Undo | see an AI's steps |
| C7 | Share window; Your Account, Your Courses tab; Your AIs | invite someone; publish |
| C8 | Publish per page and per course; Syntax's Library shows the published course | publish, then learn it in Syntax |
| C9 | Phone, and every J11 state | change a hint on a phone |

Each PR carries a table of the journey steps it covers (met, or not met and why), screenshots light and dark, desk and phone, and is walked by an agent that did not build it before the owner sees it.

## 7. Rejected

- An `/edit` area inside the website's own build (the 22:26 plan, and the studies' recommendation): the owner wants Canvas built apart and opened over Syntax.
- Canvas as its own website in an iframe with messages (N56 as built): the glue the owner rejected. Removed in C1.
- Two copies of React or Clerk in the page: they break sign-in and hooks. One of each, shared.
- Module federation: it would work, but adds a runtime and its own configuration this site does not need.
- A three-column editor with a form inspector: the owner wants to click the page itself.
- Any screen with API keys or other technical words.
