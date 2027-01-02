---
title: Addresses
description: Where the website and the app live.
---

One setting decides every address: `ADDRESS` in `address.ts` at the top of the repository. It is `https://syntax1.one/`, which puts the website at `syntax1.one`, Beta at `beta.syntax1.one` and Stable at `app.syntax1.one`. Every link we print says Beta's address: the landing page, the MCP and the sign-in of an AI. Only a build of Stable says `app.syntax1.one`. While Stable is closed `app.syntax1.one` shows Beta too, or is turned off, below. The app's sign-in screen links Back to Landing from the same setting (`WEBSITE_URL` in `src/site/core/addresses.ts`).

A build can be pointed somewhere else without editing the file:

- `SYNTAX_ADDRESS=https://example.org/ npm run build` uses another domain.
- `VITE_BASE=/pr-12/ npm run build` puts the whole build under one path, with the app at `/pr-12/app/`. Pull request previews use this, because they are not on a domain of their own.

Every page of the website and the app carries the commit it was built from in `<meta name="syntax-build">`, which is how to tell which version a browser is showing.

## Saved Progress and Addresses

A browser keeps saved data apart for every host, so what someone saved signed out at one address cannot be read at another. Anyone signed in has their courses and progress on the course server, the same at every address, but assignments and the papers drawn on in lessons are only ever in the browser.

The course server sends people to the app's `/connect` screen to let an AI work on their courses. `SYNTAX_SITE_URL` on the server says where the app is, and every link the MCP prints starts with it; see [Hosting Syntax on Railway](railway.md).

## Turn app.syntax1.one Off or On

`npm run running -- app beta --go` turns it off and `app shows` turns it on, from a phone too: [What's Running](whats-running.md). Either way can be taken back the other way.

- **Off:** every link to `app.syntax1.one` opens the same place on `beta.syntax1.one`, with its page, its question and its anchor. A Beta that goes out leaves `app.syntax1.one` alone.
- **On:** it shows the Beta everybody has, as before, and follows every Beta again.

The site itself is the record: turned off, its page says `<meta name="syntax-build" content="off">`, and the release workflow reads that. It can be off only while Stable is closed, and only once a Beta is out that knows how to carry saved work over. It is refused otherwise.

**What a browser saved there comes along, once.** The page that stands in (`scripts/app-site`) sends the person on, and Beta opens it unseen and asks for what is there: courses, progress, places in lessons, settings, assignments and papers (`src/site/core/storage/carry.ts`).

- It is added to what the browser has at `beta.syntax1.one`. Work of another account waits until that account signs in there.
- The page answers `https://beta.syntax1.one` only, by name, and only Beta may show it inside itself (`_headers`).
- Safari keeps databases from a page opened unseen. So the assignments and papers are handed over as text, in slices, and the browser goes back and forth for a large drawing.
- Nothing is deleted at `app.syntax1.one`. If something fails, all of it is asked for again at the next visit from there.
- The sign-in does not come along: a person signs in once more at the new address.

`node scripts/carry-check.mjs dist/app` proves it in Chrome, Safari and Firefox on a build, and every release runs it.
