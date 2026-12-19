# Blueprint: Syntax Community, the website, and Syntax's arrival screen

## Purpose

Community as a website of its own, beside Syntax and not inside it, and the screen in Syntax that takes something from it (DECISIONS N99). Like adding a plugin from a website to an app: you press Add on the website, Syntax opens and shows the lesson arriving in your Library.

## What the person sees

- **The website** (`community.html`). A bar with the mark "Syntax Community", the four places (Discover, Lessons, Bundles, Makers) and Open Syntax. Under it the place's title ("Find Something to Learn" on Discover) and Community's own screens ([community.md](community.md)). On a phone the places are a row under the mark. Light or dark follows the same setting as Syntax.
- **Add to Syntax.** The main key of a lesson's page (Add 3 Lessons to Syntax for a bundle). It opens Syntax in its own tab, named so that adding five lessons brings the same Syntax forward five times, and a notice says Syntax is opening. The website never writes to the Library itself.
- **The arrival screen** (`#/get/lesson/<id>`, `#/get/bundle/<id>` in Syntax). The lesson is added the moment it opens. Its picture drops into a dashed place, the place lights once, and a green tick lands on it; then "Added to Your Library", its name, Start (Continue if it was begun before) and See Your Library. A bundle fans up to three pictures and says "3 Lessons Added"; See Your Library opens the Library on that bundle.
- **Already there.** No drop: "Already in Your Library", with Continue. Progress is never touched.
- **Not on Community.** "This Lesson Is Not on Community", that the Library is as it was, and Go to Your Library.
- **Could not add.** "... Could Not Be Added", that the device may be out of room, Try Again and Go to Your Library.
- **A newcomer.** The arrival screen opens before onboarding, as any link to one thing does.

## Files

| File | Why |
|---|---|
| `community.html`, `src/communitySite/main.tsx` | The website's page and its start. |
| `src/communitySite/CommunityWebsite.tsx`, `communityWebsite.css` | Its bar and the screen for the address. |
| `src/communitySite/useWebsiteHost.ts` | Community's host on the website: no Library, Add hands over to Syntax. |
| `src/site/core/addresses.ts` | Where each site is, the tab names, `getPath`, `openSite`. |
| `src/site/library/GetPage.tsx`, `getPage.css` | The arrival screen. |
| `src/site/frame/routeState.ts`, `SiteApp.tsx`, `welcome/WelcomeGate.tsx` | The `/get/...` route, and that it opens before onboarding. |
| `src/site/components/syntaxMark.css` | The mark's look, out of `frame.css` so both sites draw it. |
| `vite.config.ts` | One build makes both pages. |

## Key lines

- `APP_URL` and `COMMUNITY_URL` are each other's page beside them (`./` and `./community.html`) unless a build names them with `VITE_SYNTAX_APP_URL` and `VITE_SYNTAX_COMMUNITY_URL`.
- `GetPage({ kind, id, samples, onNavigate })`. `take` adds and says what came of it; `takeOnce` remembers that for 30 seconds, because the screen may be drawn again as Syntax settles, and must still say Added.

## Edge cases

- The website is opened in a browser that blocks the new tab: the notice still shows, and the link in the key works with a middle click.
- A broken id in the address: it is looked up as written and the missing state shows.
- Some lessons of a bundle cannot be added: the rest are, and the log names how many were refused; all refused shows the failed state.
- Reduced motion: no drop, glow or pop; the screen appears in its final state.
- Published apart (the `syntax-community` repository): the website's build must name Syntax's address, and that Syntax must have the arrival screen, or Add leads to "not here".

## Tests

`src/communitySite/communityWebsite.test.tsx`: the website opens on Discover and a lesson opens its page; Add to Syntax opens Syntax at the arrival address and leaves the Library alone; the arrival screen adds once and still says Added when drawn again, offers Start and the Library, says Already in Your Library later, adds a whole bundle, and says when a lesson or bundle is not on Community.

## Other ways

1. **The website writes to the Library itself.** It works only while both sites share an address, and the account would not hear of it; Syntax adding it is right wherever the website lives.
2. **Community as a screen inside Syntax** (N94). The owner asked for a separate whole page.
3. **A custom link scheme, as a desktop app has.** A website has none; a named tab does the same job.

## From the product study

Nothing. The hand-over follows the common pattern of a website's Install key opening the app, in idea only.
