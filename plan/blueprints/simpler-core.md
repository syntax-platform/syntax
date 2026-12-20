# A smaller core

The owner asked for the codebase to be reduced: "just removing, simplifying, reducing down the codebase", and for Dev to be fast. This blueprint covers the few new pieces that removing things needed. Each piece is small; most of the work is deletion. The decisions are N143 to N147.

## 1. No made-up data and no demo (N143)

Removed: the forty-samples Home preview (`homeFixtures.ts`, `?homePreview`), the sample switch (`samples.ts`, `VITE_SYNTAX_SAMPLES`, every `samples` and `samplesOverride` prop), the Demo account (its mode in `accountState.ts`, Leave the Demo, the sign-in tab), the AI demo source, the demo extensions (`slots/demoMods.tsx`, `?mods=`), the two made-up tools on Add, the made-up bundle makers, and the saved custom States (`devStateStore.ts`, `devStateFlags.ts`). Home's pretend states (`fixture`, `loading`, `loadFailed`, `openLessonShouldFail`) went with them. The account has two modes: signed out and signed in.

New pieces:

- `src/site/core/storage/endOldDemo.ts`, `endOldDemo()`, run once when the file is imported, first in `main.tsx`. A browser that was inside the demo holds `syntax.demo.active.v1` and a copy of its own learning keys in `syntax.demo.device-backup.v1`. It removes the demo's learning keys (only the ones the copy names, plus `syntax-flow-added:*`, so a copy from before drafts were put aside leaves drafts alone), writes the copy back, and removes both keys. A copy that does not read as `{ version: 1, keys }` of learning keys only is kept untouched for recovery, the demo's work still goes, and a warning is logged. If storage throws half way, the flag stays and it runs again next visit. Both keys stay named in `saved.ts` (rule 4). Tested in `endOldDemo.test.ts`: restore, an older copy, two unreadable copies, a failing write, any other browser.
- `src/site/core/dev/devStates.ts`: `DEV_STATES` (id, label, what it needs), `isDevStatesEnabled(channel)`, `openDevState(id, signOut)`, `setDevStateReloadForTest`. States keeps only what a builder cannot reach by using Syntax: Sign In and Create Account (signs out, picks the tab), the three welcome steps (`/welcome?step=`), and New Account (clears this device's account data and opens Home). New Account is off while a real Clerk account is signed in, so real progress is never cleared. Every state ends with a page load, so nothing from the state before is left over. `DevStatePanel.tsx` draws the list.
- `src/site/welcome/welcomeTab.ts`: the session key and event that say which sign-in tab opens, so `clerkAuth.tsx` and `devStates.ts` share them without importing each other.
- `src/site/__tests__/savedCourses.ts`: saved work for tests and checks, written to storage the way the app writes it. `placedCourses(places)` gives Syntax's own courses at chosen places; `saveCourses(places)` adds and saves them with a finish log; `saveOwnCourse(id, name, at)` saves a course of one's own; `FULL_LIBRARY`, `THREE_COURSES`, `TODAY`, `finishLog`, `threeItems`, `signInTestPerson`. `testCourses.tsx` re-exports it and adds `SiteWithCourses`, the whole site signed in with the full Library unless something is already saved. Neither is product code.
- `scripts/fill.mjs`, `openFilled(page, url, { courses })`: the browser checks (`check-home-fits.mjs`, `check-tabs.mjs`) load `savedCourses.ts` into the page from the dev server and save courses before they look. They rely on the dev account (section 4) to be signed in.

Other ways, rejected: a sample mode kept for builders only (a second way the app runs, which is what the owner called slop); fixtures passed into Home (Home then has two sources of truth, and tests prove the pretend one); a seed endpoint on the dev server (the browser's storage is what the app reads, so writing it directly is shorter and proves more).

Deleted with no replacement: ten old Playwright scripts (`verify-site-*.mjs`, `verify-dev-states.mjs`, `verify-sema-fixes.mjs`) that pointed at another person's computer and at the removed previews, and their `npm run verify:*` lines.

## 2. School, classes and the old canvas taken out (N144)

Removed: `src/site/deprecated/` (School, classes, the old canvas), `student/` (the made-up schools, teachers, classes and friend invites, and the student store), `core/schoolSwitch.ts` and `VITE_SYNTAX_SCHOOL`, Home's class work (`homeSchool.ts`, `HomeDue`, `HomeInvite`, `HomeStart`, `LessonPicker`), Settings' Classes tab, Profile's School tab, the welcome's school, friend and expired-link screens (`arrivalLink.ts`, `CircleJoin`), the sign-in screen's arrival strip, the school seal and teacher on Accolade cards, and the school tabs in the bar. The Accolade glyphs moved to `accolades/Glyphs.tsx`.

New or changed pieces:

- `src/site/welcome/welcomeDone.ts`: `isWelcomeDone()` and `markWelcomeDone()`. Whether the welcome after signing up was seen is `onboardingDone` in `syntax.v3.student.v1`, where it always was. Marking it keeps every other field of that key as it is (the old schools and classes), so nothing saved is ever rewritten into something else. An unreadable value reads as not seen, as before.
- `src/site/onboarding/flow.ts`: `STEPS` (welcome, starters, all-set), `stepOf(raw)` for `/welcome?step=`, `Draft` (the starter lessons chosen) and `StepProps`. `OnboardingFlow` takes `initialStep` and keys its history place by it, so States can open any screen. Finishing marks the welcome seen, adds the lessons picked and opens Home.
- `homePlan.ts`: `pickNextUp(installed, usable)` is the lesson you were in, else the newest one added and not started. `planHome` lost its class work.
- `frame/routeState.ts`, `movedAddress(path)`: `/school/...`, `/join/...` and `/invite/...` open Home, `/settings/classes` opens Settings and `/profile/classes` opens Profile. `SiteApp` replaces the address before the page paints and logs `app.address_moved`. Tested for each address in `reload-and-renames.test.tsx`, with the saved schools left untouched.
- `mainTabs.ts` is a fixed list, Home and Library; the lesson tab's parent is always the Library.
- The old School keys stay named in `saved.ts`, marked as kept only so an older browser's copy is never mistaken for something else.

Other ways, rejected: keeping School behind its switch (the owner asked for less code; git history keeps it); moving `onboardingDone` to a key of its own (a migration, for one field, that every older browser would need).

## 3. Sema put away behind one switch (N145)

- `src/site/semaSwitch.tsx`: `SEMA_ON` (false), and the three ways the site reaches Sema: `Sema` (any drawing), `SemaSettingsSection` (Settings' Sema rows) and `DevSemaSizes` (`#/dev/sema`). Each is a `lazy` import written only in this file, behind the switch, so the build drops it when the switch is off. Types come from `sema/` as type-only imports, which leave nothing in the build.
- `src/site/semaDrawn.tsx`, loaded only while the switch is on: Sema in the look saved in Settings, checking the saved names against Sema's own lists. `settingsModel.ts` no longer imports Sema's lists: it keeps any saved look name as it is (a learner's choice is never dropped while Sema is away) and writes Syntax's own look as plain names.
- `src/site/profile/InitialPicture.tsx`: `InitialPicture({ name, colour?, testId? })`, the first letter of the name, white on the banner's colour (dark text on the lighter colour in dark mode), sized to the circle it fills (`container-type: size`, the letter at 48% of it). Without a colour it is yours, in your banner's colour. It is the picture on the desk and phone profile buttons, the profile menu's header, the phone menu, Profile, the account window and Edit Profile, and the face for a maker on Community. `profilePicture.ts` shows `photo` or `initial`.
- Screens that held Sema (Home's greeting, the welcome, the sign-in mark, the lesson end, the course loading screen, Create) skip its space while the switch is off; `showSema` everywhere is `SEMA_ON && prefs.showSema`.
- Tests that are about Sema on a screen are `skipIf(!SEMA_ON)`, so they run again when it comes back; Sema's own drawing tests still run. `profile-button.test.tsx` covers the initial, the photo and that no Sema is drawn.

Other ways, rejected: each screen importing Sema behind `SEMA_ON && ...` (the import would still put Sema in the build); deleting Sema (the owner wants it back).

## 4. Dev signs in by itself, with a light course server (N146)

This section is how it began. Where it differs, `dev-home.md` holds (N1xxA): the settings `VITE_SYNTAX_DEV_ACCOUNT` and `VITE_SYNTAX_SERVER_URL=/` are gone, the database is kept, and Dev builds hold the account.

- `scripts/dev-server.mjs`, `devCourseServer({ root })`: a Vite plugin with `apply: 'serve'`, added only when Vite serves, so a build never holds it. It picks a free port, sets `VITE_SYNTAX_SERVER_URL=/` and `VITE_SYNTAX_DEV_ACCOUNT=1` for the app, and proxies `/api` (with the live websocket) to the server. When Vite listens it starts `server/src/main.ts`, unchanged, with `DATABASE_URL=memory://`, its own origin as the only allowed site, and the public half of an RSA key made for this run as `CLERK_JWT_KEY`. `GET /__syntax-dev/session-token` returns a Clerk-shaped RS256 token for `dev-account` that lasts a minute. The first run installs `server/node_modules`; a failed install or a server that stops says so in the terminal, and the app goes on without saving to the server. `VITE_SYNTAX_DEV_ACCOUNT=0` turns all of it off.
- `src/site/core/server.ts`: an address that starts with `/` is this site's own.
- `src/site/core/auth/devAccount.tsx` (default export `DevAccount`): the auth provider for Dev. It signs in the dev account (`syncClerkUser`), hands the course server its token, and brings courses from the server. Sign out keeps `syntax.dev.signed-out.v1`, so it stays signed out across reloads; `signInAsDev` (a new, optional `AuthActions` member) signs back in. `isClerkActive` is false, so States' New Account works for it. `SyntaxAuthProvider` loads it lazily when `VITE_SYNTAX_DEV_ACCOUNT === '1'`; a build replaces that with `undefined`, folds the test to false and drops the file.
- The sign-in screen, where there is no Clerk, shows Sign In as the Dev Account when the provider offers it.
- `scripts/check-build.mjs`, run at the end of `npm run build`: fails if any built script holds the dev token address, the dev account's email or, while Sema's switch is off, Sema's renderer. Proved both ways: a normal build passes; a build with `VITE_SYNTAX_DEV_ACCOUNT=1` forced fails, naming `devAccount-*.js`.
- Tested in `devAccount.test.tsx` (opens signed in, the token reaches the server client, sign out lasts across a reload, sign back in), and by hand in Chrome against `npm run dev` (opens on Home as Dev, the server answers 200, sign out, reload, sign in).

Other ways, rejected: a bypass in the server's sign-in check (it would be in the released server); a mock server (it drifts); loading the server inside Vite's process (`ssrLoadModule`), which mixes two programs' dependencies for no gain.

## 5. Signing out stays signed out (N147)

The cause, found by reading the code and proved by a test that failed before the fix: `signOut` in `clerkAuth.tsx` dropped the account (`syncClerkUser(null)`) before awaiting `clerk.signOut`. The account gone, the sign-in screen opened at once, while Clerk's `user` was still set; its `enter()` treated that as a fresh sign-in with a kept address (such as `/profile`) and loaded the page again (`enterAfterLoad`), which cancelled Clerk's sign-out in flight. The next page was signed in. A second, smaller cause: when Clerk had not loaded, or its sign-out threw, the code went on as if it had worked.

- `AuthActions.signOut(): Promise<boolean>`. Clerk signs out first; only then the token, the signed-out note and the account go, and `auth.sign_out` is logged. Not loaded, or a failure: still signed in, `auth.sign_out_failed` logged, false returned.
- Profile says "Signed out. Your progress stays on this device." only when it worked, and otherwise "Could not sign you out. Check your connection, then try again." The menus' Sign Out says the same on failure. States' Sign In and Create Account stop when signing out fails.
- Clerk can answer a moment before its hooks stop holding the person. `isSigningOut(userId)` marks the person from pressing Sign Out until Clerk lets go (or a fresh page signs someone in), and the sign-in screen does not enter for them meanwhile.
- Tests: the sign-out is held open with Clerk still holding the person, and the site must stay as it is, with no new sign-in from the welcome, until Clerk is done; and a failing sign-out keeps the person on Profile with the message.

## 6. Dead code found along the way

- `needsConnection`, `loadFailed` and the Home lead's `unavailable` state: nothing set them once every course lives on the device, so the "Needs a connection" and "Didn't load" branches of Home, the Library and the covers went with them. `planHome(installed)` and `pickNextUp(installed)` take only the courses.
- About 260 style rules whose classes no code uses any more (School cards, the Home invite and picker, the profile Sema button, old placeholders, an unused select and switch). Found with a throwaway script that lists rules whose `sx-` classes appear in no source file, counting classes built from parts (`sx-lib-hue-${hue}`); Sema's own dev page was left alone.

## 7. States covers every state (N148)

`needs`, `isDevStatesEnabled` and `applyDevOffline` are gone since N1xxA (`dev-home.md`): no state refuses.

- `src/site/core/dev/devStates.ts`: `DEV_STATE_GROUPS` and `DEV_STATES`, each `{ id, group, label, needs, shows, open() }`. `open()` saves what the state needs and returns the address; `openDevState(id, signOut)` signs out for the Sign In group, then loads that address on a fresh page. `shows` is `screen:state`. Presets that replace saved work need the dev account (`needs: 'test-account'`), so a real account's progress is never cleared. Offline keeps `syntax.dev.offline.v1` for the page and makes `navigator.onLine` false as the file loads (`applyDevOffline`); any other state clears it.
- `src/site/core/dev/savedWork.ts` (moved from the tests): Syntax's own courses at chosen places, saved as the app saves them. States, the tests (`__tests__/savedCourses.ts` re-exports it) and the browser checks share it. A course being made is saved with the real draft store; its answer is one of Syntax's own course documents.
- `DevStatePanel.tsx` draws one titled section per group, the states two to a row.
- `dev-state-switcher.test.tsx` opens every preset and checks its screen is in the state it names (Home's `data-state`, a course's `data-standing`, Create's `data-screen`, and so on). `SCREEN_STATES` lists every state of each screen, typed with `satisfies Record<...>` from the app's own unions (welcome steps, Home's plan, course standings, Create's screens), so a new state does not compile until it is listed, and the test then fails until States has a preset for it.
