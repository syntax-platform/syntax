# Dev's own home

The owner's link is a production build that says Dev. It used the same account and the same saved data as any other build at that address, so States, which replaces saved data, had to refuse there. Dev now has an account and saved data of its own wherever it runs, and States refuses nothing (DECISIONS N155).

It is for anyone looking at or building Syntax on a page that says Dev. It is not a way to share one set of data between computers, and not a second sign-in for real people.

## In the browser

- `src/site/core/dev/devHomeScript.ts`, `devHomeScript(setting)`: the text of a script that is first in the head of the app's two pages. It asks the channel by the one rule (`channelRule` in `channelSky.ts`). On Dev it replaces `localStorage` and `sessionStorage` with a pair whose keys all live under `syntax-dev/`, so the forty files that save need no change and none can forget. It passes on another tab's changes under the names Syntax knows, keeps the dev account before the start-up screen asks who is here, applies States' Offline, and leaves `window.syntaxDevHome`. If the browser refuses any part of the swap it puts everything back and there is no Dev home: the page works as it did before, never half.
- `devHomeKeys.ts`: the names both sides need. `devHome.ts`: `hasDevHome`, `inDevHome`, `usingRealAccount`, `chooseRealAccount`, `chooseDevHome(openState?)`, `takeOpenState`. Each folds to "no" in a build without a Dev home.
- A real account is chosen per tab, in the tab's real session storage, so it lasts through a Google sign-in and ends with the tab. That tab has the browser's own storage, exactly as it was left. The States panel, the sign-in screen and the dev account's own signed-out screen each have the way across. The States panel keeps whether it is open there too, so it stays from state to state until its X is pressed (N161).
- `core/auth/devAccount.tsx`: `startNewDevAccount()` gives each state an account with nothing in it, here or on the course server, and throws anywhere but in Dev's home. `core/server.ts`: the dev account only ever uses the server `npm run dev` started, so a Dev build never sends a real server anything.
- A state pressed while a real account is in use saves nothing on that page: it leaves the state's name for the next one, which has Dev's home, and that one opens it.

## Which builds hold it

`holdsDevHome(env)` in `scripts/dev-home.mjs` decides for both the build and the check. `VITE_SYNTAX_CHANNEL` of `dev` or `local`: yes. Any other value: no. None given: yes on a person's own computer, no on a build service. The page then asks its address as well, so a build made by hand and put on a public address has none. `scripts/check-build.mjs` fails a build that holds the account or the script when it should not; `--public` asks the question as for the public site. The dev server's token address is in no build.

`.github/workflows/release.yml` gave the channel under a name nothing read. It now gives `VITE_SYNTAX_CHANNEL`. The nightly therefore says `dev` outright and gains Report a Problem, as pull request previews have.

## On this computer

`scripts/dev-home.mjs`, adapted from T3 Code. The main checkout's Dev is on 5189. A linked worktree gets a port worked out from its path, always the same, or the next free one; `--port` wins. The course server keeps its database in the checkout's ignored `.syntax-dev/`. A second Dev of the same checkout is told so and runs in memory, because two would spoil one database.

Not brought over from T3 Code: seeding a new worktree from the live data (it would read real data, and States fills Dev in one press), and `dev:share` over Tailscale (Dev already listens on the network).

## How it is proved

`dev-home.test.tsx` runs the very script in a page: apart both ways, put back when refused, absent on Beta and stable, and every state pressed from a real account with that account's saved data compared byte for byte. `dev-state-switcher.test.tsx` opens every state as a Dev page does. `scripts/dev-home.test.ts` covers the channel rule, ports and lock. By hand, in Chrome, on a build made as the owner's link is: all 28 states, from the dev account and from a real one.

## Other ways

- A prefix inside each file that saves: one forgotten file leaks, and the start-up script would need it too.
- IndexedDB or a separate address for Dev: the first changes every read, the second gives the owner another link.
- Asking "this clears your progress, go on?": the question is why Dev could reach it.

The landing page (`website/src/layouts/Layout.astro`) runs the same script first in its head, by the same rule, so on Dev it says Start or Continue, and wears light or dark, by Dev's own account, as the app does.
