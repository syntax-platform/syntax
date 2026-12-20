---
title: Addresses
description: Where the website and the app live, and moving to a domain without losing anyone's progress.
---

One setting decides every address: `ADDRESS` in `address.ts` at the top of the repository. The website, the docs and the app all read it when they are built. The docs are kept but not published for now, so `docs/` answers with the page for a missing address.

## The Two Forms

| `ADDRESS` | Website | Docs | App |
|---|---|---|---|
| `https://syntax-platform.github.io/syntax/` (today) | `/syntax/` | `/syntax/docs/` | `/syntax/app/` |
| `https://example.org/` (a domain) | `example.org` | `example.org/docs/` | `app.example.org` |

An address with a path keeps everything under that path. An address with no path puts the website on the domain and the app on `app.` in front of it. The app's sign-in screen links Back to Website from the same setting (`WEBSITE_URL` in `src/site/core/addresses.ts`): a path when the two share a host, the full address when they do not.

A build can be pointed somewhere else without editing the file: `SYNTAX_ADDRESS=https://example.org/ npm run build`. The deploy workflows still set `VITE_BASE` (for example `/pr-12/` for a pull request preview), which keeps the path form under that path.

## Old Links

The app used to live at `/syntax/`, so old links look like `/syntax/#/library`. The website's home page sends any address with `#/` in it on to the app, keeping the rest of the link. A browser that kept the old app for offline use fetches a small worker at `/syntax/sw.js` on its next visit; it removes itself and reloads the page, so nobody is left on an old copy. `npm run preview` gives the same file at `/sw.js`, because earlier local builds had the app at the very top.

An address always ends in a slash: `/app` goes to `/app/`. Every page of the website and the app carries the commit it was built from in `<meta name="syntax-build">`, which is how to tell which version a browser is showing.

The course server sends people to the app's `/#/connect` screen to let an AI work on their courses. Until its `SYNTAX_SITE_URL` is changed to the app's address, that link lands on the website's home page, which passes it on to the app in the same way.

## Saved Progress on the Path Form

A browser keeps saved data per **origin**: the scheme and the host, without the path. `/syntax/` and `/syntax/app/` are on the same origin, so moving the app into `/syntax/app/` keeps every learner's progress exactly where it is. Nothing has to be carried.

## Signed In

The website reads what the app saved to say Start Learning or Continue Learning, and to open the lesson left open (`website/src/lib/leftOff.ts`). It never writes it. On a domain the app is on another origin, so the website could not see this and would always say Start Learning, unless the app sets a cookie for the whole domain. Decide that with the move.

## Moving to a Domain

`syntax-platform.github.io` and `app.example.org` are different origins. A browser will not let the new address read what the old one saved, so progress must be carried across once. This is the plan, in order. None of it is built yet; it is written down so the move is done right the first time.

1. **Keep the old address serving.** Do not set the custom domain on this repository's GitHub Pages: GitHub would then send every visit to the new domain before any page runs, and the progress saved at the old address could never be read. Instead the new domain is served from its own Pages site (or another host), and the old address keeps serving a small carry page at `/syntax/` and `/syntax/app/`.
2. **The carry page reads what is saved.** It reads only the keys marked `learning` or `settings` in `src/site/core/storage/saved.ts`, the list every saved key must be in. Keys marked `screen` or `device` belong to the old address and stay behind.
3. **It hands them to the new app in the link.** It opens `https://app.example.org/#carry=<data>`, with the data in the part after `#`, which a browser never sends to any server. An iframe or a shared cookie cannot do this, because browsers keep each site's storage apart inside another site's frame.
4. **The new app takes them once.** It reads the carried keys only if it has no learning keys of its own yet, so a carry can never overwrite newer progress. It then removes `#carry=...` from the address bar, and the old address remembers the carry is done so it sends the learner straight on next time.
5. **Every old shape still reads.** The new app reads carried data with the same code that reads every older saved shape, so a learner who last visited long ago is still carried in full.
6. **Accounts and the server move with it.** Add the new addresses in Clerk's dashboard (the app already allows its own address as a place to return to after signing in). Set the course server's `SYNTAX_SITE_URL` to the app's new address and add it to `SYNTAX_ORIGINS`.
7. **Then change `ADDRESS`** to the domain and build once. The website, the docs and the app all move together.

A learner who never returns to the old address keeps their progress there until they do; the carry page waits for them.
