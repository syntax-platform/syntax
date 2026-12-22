---
title: Addresses
description: Where the website and the app live.
---

One setting decides every address: `ADDRESS` in `address.ts` at the top of the repository. It is `https://syntax1.one/`, which puts the website at `syntax1.one` and the app at `app.syntax1.one`. Beta's app is at `beta.syntax1.one`. The app's sign-in screen links Back to Landing from the same setting (`WEBSITE_URL` in `src/site/core/addresses.ts`).

The docs are kept but not published for now, so `docs/` answers with the page for a missing address.

A build can be pointed somewhere else without editing the file:

- `SYNTAX_ADDRESS=https://example.org/ npm run build` uses another domain.
- `VITE_BASE=/pr-12/ npm run build` puts the whole build under one path, with the app at `/pr-12/app/`. Pull request previews use this, because they are not on a domain of their own.

Every page of the website and the app carries the commit it was built from in `<meta name="syntax-build">`, which is how to tell which version a browser is showing.

## Saved Progress and Addresses

A browser keeps saved data apart for every host, so what someone saved signed out at one address cannot be read at another. Anyone signed in has their courses and progress on the course server, the same at every address. Moving the app to another host needs a plan for people who never signed in.

The course server sends people to the app's `/connect` screen to let an AI work on their courses. `SYNTAX_SITE_URL` on the server says where the app is; see [Hosting Syntax on Railway](railway.md).
