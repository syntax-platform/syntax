---
title: How Syntax Is Built
description: The parts of the code and the rules between them.
---

Syntax is one repository with four parts. Each has one job.

| Folder | What it is |
|---|---|
| `packages/course` | The course core: what a course is, the checker, the checked edits, the page kinds, the lesson player's rules and the `syntax-course` command. Everything else reads and changes courses through it. |
| `src/site` | The app: Home, Library, Community, Profile, Settings, the lesson screen and Create. React, built with Vite. |
| `server` | The course server: keeps each course as one checked document with a log of changes, and lets people and AIs sign in. |
| `website` | The website: the landing page and the changelog. Astro, with almost no script. |

Syntax's own courses are files in `courses/`. These docs are in `docs/`.

## One Way to Do Each Thing

**A course changes only through the core.** The app, the server, the command line and an AI all send the same named edits (`page.set`, `lesson.add`, ...). Each is checked, and an edit that would add a problem is refused.

**What the server can do is written once**, in `packages/course/src/actions.ts`: each action's name, what it takes, what it answers and who may call it. The server runs every action through `server/src/door.ts`, and the app calls them with `callAction` from `src/site/core/server.ts`.

**Every key the app saves in the browser is named once**, in `src/site/core/storage/saved.ts`, with its group. A test fails on a key that is not there.

**Saved progress is never lost.** Whatever the current Stable saves in a browser still loads after an update, and a test proves it with a real copy.

**One list of changes.** `src/site/whatsNew/updates.json` is the app's What's New and the website's changelog, one entry for each version ([how to write one](../running/releases.md#write-what-is-new)).

## Extensions

A course, a tool or a change to Syntax is real code, like a mod in a game. The places an extension can plug into are in `src/site/slots`. Whatever an extension does, core Syntax keeps working: a part that breaks is replaced by what Syntax would have shown there, and the failure is reported.

## Pop-ups on a Phone

Every sheet, menu and dialog closes with a swipe down on a phone. Use `Sheet`, `MenuPanel`, `Dialog` or `ConfirmDialog` from `src/site/ui`, which already do it. A test fails on a pop-up drawn any other way.

## Where Decisions Are Kept

`plan/` holds the vision and the decisions that still bind, each with its reason. `AGENTS.md` is the short version for anyone, person or AI, about to change the code.
