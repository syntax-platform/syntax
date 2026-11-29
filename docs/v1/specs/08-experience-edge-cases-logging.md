> Detailed design spec. Where this file and docs/v1/DECISIONS.md differ, DECISIONS.md wins.

# 08. End-to-end experience, edge cases and logging

Design lead: experience, edge cases, logging. Status: proposal for owner and critic review.
Scope: what every person sees and does in every flow (learner, author, AI agent, failure), every unusual state and its designed response, the log and diagnostics product, and the copy rules for all messages.

This file decides the experience contract. Other leads own the mechanisms (01 runtime, 02 API surface, 03 reliability, 04 content and blocks, 05 packaging and tooling, 06 libraries and repos, 07 product UI). Where I assume something about their mechanisms, section 1 lists it so we can align. When we disagree, the experience written here is the requirement, and the mechanism should change to meet it, unless it costs functionality or reliability.

---

## 0. Summary of decisions

1. **One message catalogue drives everything.** Every user-visible failure has a stable error code (for example `DEP_MISSING`). One file, `src/core/messages.ts`, holds the code, title, body, actions and hint for each. The UI, the CLI, the docs error pages, the copy linter and the edge case tests all read that one file. No message text lives anywhere else.
2. **One event log, structured, local, readable by people and agents.** Every log line is a `SyntaxEvent` with fixed fields (`time`, `level`, `event`, `extensionId`, `extensionVersion`, `syntaxVersion`, `phase`, `durationMs`, `code`, `cause`, `hint`, `data`). Same schema in the browser, in `syntax dev`, and in `--json` CLI output.
3. **Every error names who caused it.** Errors are attributed to an extension by where the code came from (each extension loads from its own URL prefix) and by which extension call was running. Crash reports name the responsible extension and how sure Syntax is, like Fabric's "Suspected mods".
4. **Failure never deletes data.** Only an explicit person action deletes data (Profile, Delete progress). Crashes, rollbacks, uninstalls, corrupt packages and storage errors all keep what was saved.
5. **Protected core renders without extension code.** Shell, navigation, account, Library, Extensions manager, Profile, Settings, Safe Mode screen and the recovery page never call extension code in their render path. Library reads course summaries from stored data, not from live course code, so a broken course cannot break Library.
6. **Three tiers of response, smallest first.**
   - Inline: a broken block or screen shows a fallback in its own space. Nothing else changes.
   - Turn off: an extension that breaks a shared surface (startup, top bar, core patch, error storm) is turned off automatically with a toast (Inspect, Turn on again).
   - Safe Mode: if Syntax itself cannot start and Syntax cannot tell which extension caused it, the next start pauses all extensions and explains why.
7. **A boot journal survives hard crashes.** Before each risky step (start an extension, run a command, open an extension screen), Syntax writes one tiny synchronous record to `localStorage`. If the tab freezes or dies, the next start reads it and knows which extension was running. This replaces today's tab-scoped `sessionStorage` counter (`src/core/../extensions/store.ts:8-38`), which forgets everything when the tab closes.
8. **Logs stay insightful by rule, not by hope.** Content is never logged, every warn or error carries a code and a hint, repeats are folded into one line with a count, extension self-logging is rate limited, and debug lines never leave developer mode.
9. **Every catalogued edge case is a test.** A machine-readable `edge-cases.json` mirrors the table in section 4. A fault fixture extension plus a Playwright suite drives each row and asserts the exact copy, the offered actions, the data afterwards, and the log event.

---

## 1. Assumptions about other designs (to align)

These are the minimum facts this design relies on. If a sibling design differs, I flag it in section 11 and adjust.

| Area | Assumption | Owner |
|---|---|---|
| Extension id | Namespaced like Fabric: `namespace:name`, for example `syntax:analytic-geometry`, `syntax:draw`. Shown to people only by display name. | 01, 05 |
| Package file | One file, `.syntax` (zip), with a manifest at its root. Same file for Hub, file and link installs. | 05 |
| Manifest facts used here | `id`, `name`, `version`, `syntax` (compatible Syntax range), `requires` (required extensions with ranges, embedded or external), `recommends` (optional tools), `breaks` (declared incompatible), `bugs` (issue URL). | 05, 02 |
| Code location | Each installed extension version is loaded from its own URL prefix, `/ext/<id>@<version>/...`, so stack frames reveal the owner. | 01 |
| Lifecycle | `activate(ctx)` then automatic cleanup of everything registered through `ctx` on deactivate (Obsidian `register*` model). Re-enable works without a reload. | 01, 02 |
| Logging API for extensions | `ctx.log.debug|info|warn|error(message, data?)`. | 02 |
| Storage | Installed packages and course data in IndexedDB. Clerk syncs installed list and preferences only. | 03 |
| Updates | New version is installed beside the old one, started, and the old one is kept until the new one proves healthy. | 03 |
| Blocks | Every block exposes a contract: props schema, `grade`, `solution`, `describe`. The generic test runner uses them. | 04 |
| CLI | `npm create syntax@latest`, then `syntax dev`, `syntax add lesson`, `syntax add block`, `syntax check`, `syntax test`, `syntax build`, `syntax publish`, `syntax logs`. | 05 |
| UI places | Library (courses), one Extensions manager reached from Library and the menu, Community Hub as the discovery surface, Profile bottom section for course data, Settings > Diagnostics. Sonner toasts top right on desktop, top center on phones. | 07 |

---

## 2. Experience principles

1. **Say what happened, then what to do.** Every message answers: what happened (title), why if known and what happens to your things (body), and what you can do (actions). Section 7.
2. **Name the thing, never the plumbing.** Learners see course and tool names, never ids, workers, modules, stacks or codes in the main text. Details are one click away.
3. **The smallest possible blast radius.** A broken question does not break the lesson. A broken lesson does not break the course. A broken course does not break Library. A broken extension does not break Syntax.
4. **Nothing silent that matters, nothing loud that does not.** If an automatic recovery changes what a person sees (an extension turned off, a version rolled back, Safe Mode), they are told once. If it does not change anything visible (a retried download), it is logged only.
5. **Progress is sacred.** The learner's progress survives every failure, update, uninstall and reinstall. Only Profile deletes it, after a clear confirmation.
6. **One state model for an extension.** Every extension is in exactly one visible state:

| State | Card label | Meaning |
|---|---|---|
| `on` | (no label) | Running normally. |
| `starting` | Starting | Activation in progress. Shown only after 600 ms to avoid flicker. |
| `off` | Off | Turned off by the person. |
| `stopped` | Stopped after a problem | Turned off automatically after a crash. Persists across reloads until turned on again or updated. |
| `needs` | Needs attention | Cannot start until something is fixed (missing dependency, incompatible version, broken package). The card names the fix. |
| `paused` | Paused in Safe Mode | Safe Mode is active. |
| `updating` | Updating | A new version is being installed. |

7. **Timing rules.** Feedback within 100 ms of any click. A spinner or progress only after 600 ms. A "taking longer" note at 5 s for installs and 4 s for commands (matches today's `src/shell/AppHeader.tsx:228`). Toasts with actions stay 10 s and pause on hover. Auto turn-off toasts stay until dismissed, because the person must know.

---

## 3. Journeys

Copy in quotes is exact. Screen names refer to 07's surfaces; layout is theirs, words and states are mine.

### 3.1 Learner journeys

#### L1. First visit
1. Person opens Syntax. The shell paints in under 1 s (served from cache after the first visit).
2. Onboarding modal (existing `OnboardingModal.tsx`) offers a name and theme. "Skip" is always available.
3. Home shows the illustrated hero and an empty state where courses would be: title "Your Library is empty", body "Find a course in Community Hub. It installs in a few seconds and works offline after that.", button "Browse Community Hub".
4. Nothing about extensions, packages or developer tools is visible. Log: `app.started` (info, `durationMs` to first paint).

#### L2. Install a course from Community Hub
1. Person opens Community Hub and taps the Analytic Geometry card. Detail shows the illustration, description, lesson count, "Made by Syntax", size ("12 MB"), and if it needs tools: "Includes Draw" (embedded) or "Works better with Video Walkthroughs" (recommended).
2. Person taps "Get". Within 100 ms the button becomes a progress ring labelled "Installing". If it takes over 5 s, a line appears under it: "Still installing. Large courses can take a minute."
3. On success (typically 1 to 3 s) the button becomes "Open". Toast: title "Analytic Geometry is in your Library", action "Open".
4. If the course recommends optional tools that are not installed, the detail shows a quiet row under the button: "Works better with Video Walkthroughs" with "Get" beside it. No modal, no nag.
5. Log: `extension.install.started`, `extension.install.succeeded` (with `durationMs`, `data.source: "hub"`, `data.bytes`).

#### L3. Install from a file
1. Person drags `analytic-geometry-2.3.0.syntax` anywhere onto Syntax. A full-window drop target appears: "Drop to install".
2. Alternatively: Extensions manager, "Install from file", system file picker filtered to `.syntax`.
3. Syntax reads the manifest (under 200 ms for normal files) and shows a confirm sheet: course name, version, author, size, what it includes ("Includes Draw"), and for files: "This file did not come from Community Hub. It can change anything in Syntax, so install files only from people you trust." Buttons "Install" and "Cancel". (This is a plain warning, not a security system; it costs one sentence and the owner can delete it, see Q4.)
4. Install proceeds as in L2 from step 2. Toast as L2.
5. Log: `extension.install.succeeded` with `data.source: "file"` and no file name (file names can be private).

#### L4. Install from a link
1. Person opens a link like `https://syntax.study/#/install?url=https://example.com/course.syntax`, or pastes a link into Extensions manager, "Install from link".
2. If the link points to a Community Hub entry, Syntax opens that Hub detail page instead (same flow as L2). No error.
3. Otherwise Syntax shows "Checking link" for up to 15 s, then the same confirm sheet as L3 with the source line "From example.com".
4. Log: `extension.install.succeeded` with `data.source: "link"`, `data.host: "example.com"` (host only, never the path or query).

#### L5. Open and complete a lesson
1. Library card shows illustration, title, "0/16 lessons" and "Details" (as in the original, `designs/07-shots/base-library-d.png`). Person taps the card.
2. The course page shows the level path and the "Start" card (`base-course_mpm2d-analytic-geometry-d.png`). Opening is instant because course code is already local; if the course has not loaded within 600 ms, the course area shows a skeleton of the path, never a blank page.
3. Person taps "Start". The lesson player opens on page 1.
4. Problem pages show the footer button "Check" (disabled until an answer exists). After a correct answer: success sound, the footer turns green, button "Continue".
5. Last page: "Finish", then the completion screen (original `LessonCompletion.tsx`).
6. Back on the course page, the node is complete and the next node is highlighted. The Library card reads "1/16 lessons".
7. Log: `lesson.opened` and `lesson.completed` (info, `data.lessonId`, `durationMs`). Never the answers.

#### L6. Wrong answer and explanation
1. Person taps "Check" with a wrong answer. Within 100 ms: incorrect sound, footer turns red, the block shows its authored feedback if any (for example "Check the sign of the slope."), and the footer offers "Try again" and "Why?" (existing `LessonControls.tsx:65` and `:77`).
2. "Try again" clears the incorrect state, keeps the answer editable.
3. "Why?" opens the explanation (modal in normal mode, left pane in Draw mode, as the original). Explanation steps advance with "Next", ending with "Continue".
4. If the person continues without solving, the problem is recorded as attempted, not correct. The lesson still completes.
5. Log: nothing per attempt. Attempts are learner content, not diagnostics. (A course may keep its own stats in its storage.)

#### L7. Resume the next day
1. Person opens Syntax. Home shows "Pick up where you left off": the course illustration, "Analytic Geometry", "Lesson 3: Midpoint, page 4 of 9", button "Continue".
2. "Continue" opens the exact page, with earlier answers on that lesson shown in their answered state.
3. If the lesson changed in an update since then (page removed), Syntax opens the nearest earlier page that still exists. No message unless the whole lesson was removed, in which case the course page opens with a small note above the path: "The lesson you were on was removed in an update. Your other progress is kept."
4. Log: `lesson.resumed` (info, `data.lessonId`, `data.page`).

#### L8. An update arrives
1. Syntax checks for updates in the background at start and every 6 hours while open. Compatible updates download silently.
2. An update never swaps code under an open course. If the course is open, the update waits until the person leaves the course or reloads.
3. When applied, the Extensions manager card shows "Updated to 2.4.0" with "What's new" (if the package has a changelog) for 7 days. A single toast per batch, only once: "Analytic Geometry was updated" or "3 extensions were updated", action "What's new". No toast if the person is in a lesson; it waits until they leave.
4. Progress is untouched. If lessons moved or were removed, progress is matched by stable lesson ids (04 owns ids). The Library count recomputes ("5/18 lessons").
5. Log: `extension.update.found`, `extension.update.downloaded`, `extension.update.applied` (`data.from`, `data.to`).

#### L9. Uninstall and reinstall (progress kept)
1. Extensions manager or course "Details", "Uninstall". Dialog title "Uninstall Analytic Geometry?", body "Your progress stays on this device. If you install it again, you will pick up where you left off. To delete progress, go to Profile.", buttons "Uninstall" and "Cancel".
2. If other installed courses need this extension (a shared tool): body adds "Thinking in Code needs Draw and will stop working until you install Draw again."
3. On uninstall the card leaves Library with a 200 ms fade. Toast: "Analytic Geometry was uninstalled", action "Undo" (10 s, reinstalls from the kept package).
4. Reinstall later from Hub, file or link: the Library card immediately shows the old progress ("5/16 lessons"). Toast: "Analytic Geometry is back in your Library. Your progress was kept."
5. Log: `extension.uninstall.succeeded`, later `extension.install.succeeded` with `data.progressRestored: true`.

#### L10. Delete course data from Profile
1. Profile, bottom section "Course data". Each course with stored data is listed with its size ("Analytic Geometry, 2.1 MB") and "Delete data". Courses that are uninstalled but still have data are listed too, marked "Not installed".
2. "Delete data" opens a dialog: title "Delete your progress in Analytic Geometry?", body "This removes your completed lessons, answers and drawings for this course from this device. This can't be undone.", buttons "Delete progress" (red) and "Cancel".
3. If the course is open in another tab, that tab shows a toast "Your progress in Analytic Geometry was deleted in another tab." and returns to the course start.
4. Toast: "Progress for Analytic Geometry was deleted." No undo (we said so).
5. Log: `course.data.deleted` (info, `data.bytes`).

### 3.2 Author journeys (human)

Timings are targets for a 30 lesson course on a normal laptop.

#### A1. From nothing to a working installed course
```
> npm create syntax@latest

  Syntax  create a course or tool

  Project name        my-course
  What are you making Course
  Start from          Starter course (examples of every block)
  Install packages?   Yes

  Created my-course in 14.2 s

  Next:
    cd my-course
    npm run dev
```
1. `npm run dev` (runs `syntax dev`) prints:
```
  Syntax dev  my-course 0.1.0

  Ready in 1.1 s
  Open      http://localhost:5189/#/dev?connect=http://localhost:5191
  Logs      shown here, also saved to .syntax/logs/

  Watching for changes. Press o to open, q to quit.
```
2. The browser opens Syntax with the course in Library, card badge "Dev". Opening it works exactly like an installed course. The Library card has a small "Dev" chip; nothing else differs.
3. Target: under 60 s from the first command to a running lesson, including `npm install`.

#### A2. Add a lesson
```
> npx syntax add lesson "Slopes of parallel lines"
  Created src/lessons/04-slopes-of-parallel-lines.ts
  Added it to src/course.ts after lesson 3
```
The browser updates within 500 ms. The new lesson appears on the level path with a one-page placeholder.

#### A3. Add a custom block
```
> npx syntax add block StarRating
  Created src/blocks/StarRating/StarRating.tsx       the component
  Created src/blocks/StarRating/StarRating.block.ts  props, grade, solution, describe
  Created src/blocks/StarRating/StarRating.test.ts   example tests
  Created src/blocks/StarRating/StarRating.stories.tsx
  Use it in a lesson:  { block: 'my-course:star-rating', props: { max: 5, answer: 4 } }
```

#### A4. Run checks and tests, see a failure, fix it
```
> npm run check
  Checking my-course 0.1.0

  ✓ Manifest
  ✓ Types
  ✓ 31 lessons, 212 pages
  ✗ 1 problem

  CHECK_PROPS_INVALID  src/lessons/04-slopes-of-parallel-lines.ts:22
    Block my-course:star-rating got max: "5" (text). It needs a number.
    Fix: write max: 5 without quotes.

  Checked in 3.4 s. 1 problem.
```
```
> npm test
  Testing 212 pages with the universal problem test

  ✗ lesson 04, page 3  my-course:star-rating
    TEST_SOLUTION_WRONG  Reveal, then Check, returned incorrect.
    The solution shows 4 stars but grade() expected answer 5.
    src/blocks/StarRating/StarRating.block.ts:31  grade compares value > answer, should be value === answer
    Run just this:  npm test -- --only 04:3

  211 passed, 1 failed in 22.8 s
```
The author fixes line 31, saves. `syntax dev` already re-ran that page's test in the background and prints:
```
  14:08:12  test  04:3 star-rating passed
```

#### A5. Live reload
- Save a lesson file: the lesson re-renders in place within 500 ms. The current page index and unsubmitted answers are kept when the page still exists.
- Save a block or style file: hot replaced, same rules.
- Save a file with a syntax error: the course area (not the whole Syntax window) shows an overlay with the file, line, a code frame and the message. The terminal prints the same. Fixing the file removes the overlay automatically. The rest of Syntax keeps working.
- Close the terminal: the course card shows "Dev server stopped" and the course shows the last working build with a strip at the top: "The dev server stopped. Run npm run dev to reconnect." It reconnects automatically when the server returns.

#### A6. Build and share the file
```
> npm run build
  Checking  ✓   Testing  ✓ 212 pages
  Built dist/my-course-0.1.0.syntax (8.4 MB) in 9.1 s
  Share this file. People install it by dropping it onto Syntax.
```
`build` refuses to produce a package when check or test fails, unless `--force`, which prints "Built with 1 failing test. People will see that problem." and stamps `testsPassed: false` in the build info that the host computes from the package contents, never from an author flag.

#### A7. Publish
```
> npx syntax publish
  my-course 0.1.0
  Checks passed. 212 pages tested.
  This will publish to Community Hub as "My Course" by @you.
  Continue? (Y/n) y
  Published. https://syntax.study/#/hub/you:my-course
  It appears in Community Hub after review.
```
Mechanism (registry, review, GitHub) is 05 and 06. The experience: one command, it shows exactly what will happen, asks once, prints a link.

### 3.3 Author journey (AI agent)

The agent uses the same commands with flags that never prompt and output that never needs parsing prose.

```
npm create syntax@latest my-course -- --kind course --template starter --yes
cd my-course
npx syntax check --json
npx syntax test --json
npx syntax dev --json          # streams SyntaxEvent JSON lines, including browser events
npx syntax logs --json --since 5m --level warn
npx syntax build --json
```
Rules:
1. With `--json`, stdout carries only JSON lines (one `SyntaxEvent` per line), and the last line is a result object `{"event":"cli.result","ok":false,"code":"TEST_FAILED","data":{"passed":211,"failed":1}}`. Human text goes to stderr only when `--json` is off.
2. Exit codes: `0` success, `1` checks or tests failed, `2` wrong usage, `3` environment problem (Node too old, port blocked, no network).
3. Every failure line has `code`, `data.file`, `data.line` when known, and `hint` written as an instruction ("Change max to a number.").
4. Live test: while `syntax dev` runs, the agent can call `npx syntax test --live --only 04:3`, which runs the universal test inside the real connected Syntax page and returns the same JSON. This is how agents test live so bugs never reach learners (brief section 1).
5. Every code has a docs page at `docs/errors/<CODE>.md`, generated from the catalogue, linked in `hint` when the hint alone is not enough.

### 3.4 Failure journeys

#### F1. An extension throws during render
- **Inside a block in a lesson:** only that block is replaced by an inline card, same size as the block if known: title "This question could not load", body "Analytic Geometry ran into a problem. Your progress is safe.", actions "Try again" and "Skip question". Skip marks the page as skipped (not wrong) and enables "Continue". The lesson goes on.
- **A whole extension screen (course page, tool screen):** the screen area shows the card: title "Analytic Geometry could not show this page", body "It ran into a problem. Your progress is safe.", actions "Try again", "Back to Library", and a quiet "Details" link that opens the per-extension log at the error. The header and navigation stay usable.
- **A shared surface (a top bar button, a panel in a core screen, a patch to a core component):** the contribution disappears and the core surface renders without it. The extension is turned off (state `stopped`). Toast (persistent): title "Draw was turned off", body "It ran into a problem and was affecting Syntax. Your drawings are safe.", actions "Inspect" and "Turn on again".
- Rationale: turning off only protects others. A course page that fails only harms itself, so it stays on and the person chooses (Q1 asks the owner to confirm).

#### F2. An extension throws during a command
1. Person picks "Clear drawing" in the command palette.
2. The command throws. Toast: title "Could not run Clear drawing", body "Draw ran into a problem.", action "Inspect". The extension stays on.
3. If the command has not finished after 4 s: toast "Clear drawing is taking a while", action "Stop waiting" (resolves the UI state and ignores the late result). There is no way to kill synchronous code in the same thread; that case is F4.

#### F3. An extension throws during startup
1. Syntax starts extensions in dependency order, independent ones in parallel.
2. One throws in `activate`. Syntax runs its cleanup (everything registered so far is removed), marks it `stopped`, and continues starting the others. Courses that require it become `needs` with the line "Needs Draw, which stopped after a problem".
3. Toast (persistent): title "Draw could not start", body "It ran into a problem, so Syntax started without it.", actions "Inspect" and "Turn on again".
4. "Turn on again" retries immediately. If it fails again within 60 s, the toast reads "Draw stopped again", body "Turning it on again probably won't help. An update may fix it.", action "Inspect" only, plus "Check for updates" if the extension came from Hub.
5. If a new version arrives for a `stopped` extension, Syntax tries the new version once automatically.

#### F4. An extension hangs
- **Async hang (a promise never settles during startup):** at 10 s the card shows "Starting" and a toast: title "Draw is taking a long time to start", actions "Keep waiting" and "Turn off". Other extensions are not blocked unless they require it. At 60 s without an answer, Draw is marked `stopped` with code `EXT_START_TIMEOUT`.
- **Frozen main thread (an infinite loop):** the page stops responding; the browser offers to close it, or the person reloads. On the next start, the boot journal shows the last step was "starting Draw" or "running Draw command Clear drawing". Syntax starts with Draw turned off and shows: title "Draw was turned off", body "Syntax stopped responding while Draw was running, so Syntax started without it.", actions "Inspect" and "Turn on again".

#### F5. A dependency is missing or the wrong version
- At install: the confirm sheet lists what will be added: "Also installs Draw 3.1 from Community Hub." Required tools install together in one step. If a required tool cannot be found: the install stops before changing anything: title "Analytic Geometry needs Draw", body "Draw 3.x is not in Community Hub or on this device. Ask the course author for a file that includes it.", action "OK".
- After install (the tool was uninstalled or turned off): the Library card shows "Needs attention". Opening the course shows: title "Analytic Geometry needs Draw", body "Draw is turned off." (or "Draw is not installed."), action "Turn on Draw" (or "Install Draw").
- Wrong version installed: body "It needs Draw 3.x and you have Draw 2.4.", action "Update Draw". If the newer Draw would break another installed course, body adds "Thinking in Code needs Draw 2.x, so both can't run until one of them is updated." Actions "Update Draw anyway" and "Cancel".
- Host library mismatch (a course built for `@syntax/ui` 3 on a Syntax that ships 2): title "Analytic Geometry needs a newer Syntax", body "It was made for a newer version of Syntax. Reload to get the latest version.", action "Reload". If Syntax is already the latest: "Syntax will support it soon. Your progress is safe." with no action.

#### F6. Two extensions conflict
- **Declared (`breaks` in a manifest):** at install or turn on: title "Draw and Sketchpad can't run together", body "Draw's author says they don't work together. Choose one.", actions "Use Draw" and "Use Sketchpad" (the other becomes `off`).
- **Detected at runtime** (both claim the same shortcut, both patch the same core slot in a way that cannot stack): the first one installed keeps it, the second is told in its developer log, and both cards show under Details "Ctrl+D is used by Draw, so Sketchpad's shortcut is off." No toast for learners: nothing is broken, one shortcut is unavailable.
- **Same id from different sources:** at install: title "Draw is already installed", body "The installed copy came from Community Hub. This one came from a file.", actions "Replace" and "Keep installed".

#### F7. An update fails and rolls back
1. Update 2.4.0 installs beside 2.3.0 and starts on the next course open or reload.
2. 2.4.0 throws during startup, or its first screen crashes within its first session, or its data migration throws.
3. Syntax restores the data snapshot taken before migration, switches back to 2.3.0, and marks 2.4.0 as skipped. Toast: title "Analytic Geometry 2.4.0 did not work, so Syntax kept 2.3.0", body "Your progress is safe.", action "Inspect".
4. Syntax will not retry 2.4.0. It tries the next version when one appears.

#### F8. Storage is full or blocked
- **Full:** when a write fails with a quota error, a banner (not a toast, it must stay) under the header: "Syntax is out of storage space. New progress is kept until you close this tab." action "Free up space" (opens Profile course data, sorted by size). Writes are retried on every change, and the banner disappears on the first successful write.
- **Blocked** (private browsing in some browsers, storage disabled): banner "This browser is not letting Syntax save. Progress will be lost when you close this tab." action "Learn more" (docs page per browser). Installing courses still works for the session.
- **Evicted by the browser** (Safari can clear site data after weeks unused): on start, the synced installed list names courses that are not on the device. Syntax reinstalls them from Hub automatically and shows: title "Syntax restored your courses", body "Your browser cleared Syntax's saved data. Courses were installed again, but progress saved only on this device is gone.", action "OK". Q3 asks whether progress should sync to prevent this.

#### F9. Offline
- Start offline: Syntax opens from cache with all installed courses working. Community Hub shows: title "You're offline", body "Installed courses still work. Community Hub needs a connection.", action "Try again".
- Go offline during an install: the install stops cleanly (nothing half installed): toast "Couldn't install Analytic Geometry. You're offline." action "Try again". When the connection returns, nothing installs on its own (the person may have changed their mind).
- Sync pauses silently; the account menu shows "Offline, will sync later".

#### F10. Syntax itself fails to start because of an extension (automatic Safe Mode)
1. The boot journal shows the previous start did not finish, and it cannot name one extension (or a targeted turn-off already happened and the start still failed).
2. Syntax starts with all extensions paused and shows the Safe Mode screen in the main area, with the normal header:
   - Title "Syntax started in Safe Mode"
   - Body "Syntax couldn't start the last 2 times, so it paused all extensions. Your courses and progress are safe."
   - A list of extensions with switches (all off), and the suspect marked "Running when Syntax stopped" if known.
   - Actions "Turn extensions back on" (turns on all except the suspect), "Copy bug report".
3. Library, Profile, Settings and the Extensions manager work normally. Course cards show "Paused in Safe Mode".
4. If Syntax fails to start even in Safe Mode, the static recovery page (plain HTML in `index.html`, no React) appears: title "Syntax couldn't start", body "This is a problem in Syntax, not in your courses. Your progress is safe.", actions "Reload", "Start without extensions", "Copy details", and a small "Reset Syntax settings on this device" that clears app settings only (never course data or packages).

#### F11. A corrupted package
Install stops before changing anything. Title "This file isn't a working Syntax course", body names the problem in plain words: "It looks damaged or incomplete. Try downloading it again." Action "OK" plus "Details" showing the precise reason ("The manifest is missing a version." or "The file ended early."). Already installed packages that fail an integrity read at load become `needs` with "This course's files are damaged. Reinstall it to fix this." action "Reinstall" (keeps progress).

#### F12. A course whose embedded block is broken
Same as F1 inline. Additionally, if a lesson's page uses a block type that no installed extension provides: inline card title "This question needs Draw", body "Install Draw to use this question.", action "Install Draw" (or "Skip question" if unavailable). If the block exists but its `grade` throws on Check: footer shows "We couldn't check this answer." with "Try again" and "Skip question". The answer is never marked wrong because of our bug.

#### F13. Multiple tabs
- Install or uninstall in one tab: other tabs update their Library within 1 s (BroadcastChannel), no reload.
- An update applied in one tab while another runs the old code: the other tab shows a strip "A newer version of Analytic Geometry is ready." action "Reload". Never forced.
- The same lesson open in two tabs: both save. Completion and best results only ever increase, so the merge cannot lose progress.
- Install, update and data deletion take a Web Lock (`syntax.packages`) so two tabs never write packages at once; the second tab shows "Installing in another tab" until the lock frees.

---

## 4. Edge case catalogue

Columns: **Trigger**, **Detection**, **User sees** (exact copy: Title / Body), **Actions**, **Data**, **Log event** (name and key fields), **Code**. "Toast" means Sonner. "Inline" means in place of the broken part. Every row is also a test (section 8).

### 4.1 Install and packages

| # | Trigger | Detection | User sees | Actions | Data | Log event | Code |
|---|---|---|---|---|---|---|---|
| 1 | Hub catalogue unreachable | fetch fails or times out at 15 s | Inline in Hub: "Community Hub isn't loading" / "Check your connection. Installed courses still work." | Try again | none | `hub.catalog.failed` {cause, durationMs} | `HUB_UNREACHABLE` |
| 2 | Offline when opening Hub | `navigator.onLine` false or fetch network error | Inline: "You're offline" / "Installed courses still work. Community Hub needs a connection." | Try again | none | `hub.catalog.failed` {data.offline:true} | `NET_OFFLINE` |
| 3 | Download drops mid install | fetch stream error | Toast: "Couldn't install Analytic Geometry" / "The download stopped. Nothing was changed." | Try again | partial bytes discarded | `extension.install.failed` {ext, phase:"download", cause, data.bytesReceived} | `NET_DOWNLOAD_FAILED` |
| 4 | Dropped file is not a `.syntax` | extension and zip magic bytes | Toast: "That isn't a Syntax course or tool" / "Syntax files end in .syntax." | OK | none | `extension.install.failed` {phase:"read", data.mime} | `PKG_NOT_SYNTAX` |
| 5 | Zip is damaged or truncated | unzip CRC or end of central directory error | Dialog: "This file isn't a working Syntax course" / "It looks damaged or incomplete. Try downloading it again." | OK, Details | none | `extension.install.failed` {phase:"read", cause} | `PKG_CORRUPT` |
| 6 | Manifest missing | no manifest at zip root | Same dialog. Details: "There is no manifest in this file." | OK, Details | none | `extension.install.failed` {phase:"validate"} | `PKG_NO_MANIFEST` |
| 7 | Manifest invalid | schema validation | Same dialog. Details lists each field: "version must look like 1.2.0" | OK, Details | none | `extension.install.failed` {phase:"validate", data.issues:[...]} | `PKG_MANIFEST_INVALID` |
| 8 | Entry file listed but absent | file lookup after unzip | Same dialog. Details: "The file main.js is missing." | OK, Details | none | `extension.install.failed` {phase:"validate", data.path} | `PKG_ENTRY_MISSING` |
| 9 | Needs a newer Syntax | manifest `syntax` range vs host version | Dialog: "Analytic Geometry needs a newer Syntax" / "Reload to get the latest version." (or "Syntax will support it soon." if already latest) | Reload / OK | none | `extension.install.failed` {data.needs, data.have} | `COMPAT_SYNTAX_TOO_OLD` |
| 10 | Built for an old, unsupported Syntax | range excludes current major | Dialog: "Analytic Geometry is too old for this Syntax" / "Ask the author for an updated version." | OK, Report to author | none | `extension.install.failed` {data.needs, data.have} | `COMPAT_EXT_TOO_OLD` |
| 11 | Same id and version already installed | id and version match | Dialog: "Analytic Geometry 2.3.0 is already installed" | Reinstall, Cancel | reinstall keeps progress | `extension.install.skipped` {reason:"same-version"} | `INSTALL_SAME_VERSION` |
| 12 | File is an older version than installed | semver compare | Dialog: "Install an older version of Analytic Geometry?" / "You have 2.4.0. This file is 2.3.0. Your progress is kept, but newer lessons may disappear." | Install older version, Cancel | data kept, no down-migration | `extension.install.started` {data.downgrade:true} | `INSTALL_DOWNGRADE` |
| 13 | File is a newer version | semver compare | Treated as update. Toast: "Analytic Geometry was updated to 2.4.0" | What's new | migrated with snapshot | `extension.update.applied` {data.source:"file"} | none |
| 14 | Same id from a different source | stored source differs | Dialog: "Draw is already installed" / "The installed copy came from Community Hub. This one came from a file." | Replace, Keep installed | progress kept either way | `extension.install.conflict` {data.from, data.to} | `INSTALL_ID_TAKEN` |
| 15 | Link returns 404 or DNS fails | fetch status | Inline in link form: "Couldn't find a course at that link" / "Check the link, or ask for the file instead." | Try again | none | `extension.install.failed` {phase:"download", data.status, data.host} | `LINK_NOT_FOUND` |
| 16 | Link blocked by the server (CORS) | opaque fetch failure with network online | Inline: "That website doesn't allow Syntax to download from it" / "Ask the author to share the file or publish to Community Hub." | OK | none | `extension.install.failed` {phase:"download", data.host} | `LINK_BLOCKED` |
| 17 | Link returns a web page, not a package | content sniffing | Inline: "That link opens a web page, not a course file" / "Look for a download link that ends in .syntax." | OK | none | `extension.install.failed` {data.contentType} | `PKG_NOT_SYNTAX` |
| 18 | Link is a Hub page | URL matches Hub route | Opens the Hub detail page | Get | none | `extension.install.redirected` {data.target:"hub"} | none |
| 19 | Required extension available in Hub | resolve `requires` | Confirm sheet line: "Also installs Draw 3.1 from Community Hub." | Install, Cancel | atomic: all or nothing | `extension.dependency.resolved` {data.added:[...]} | none |
| 20 | Required extension found nowhere | resolve fails | Dialog: "Analytic Geometry needs Draw" / "Draw 3.x is not in Community Hub or on this device. Ask the course author for a file that includes it." | OK | none | `extension.install.failed` {code, data.missing} | `DEP_NOT_FOUND` |
| 21 | Required extension installed at a wrong version, and updating it breaks another | range solve | Dialog: "Draw needs to be updated" / "Analytic Geometry needs Draw 3.x. Thinking in Code needs Draw 2.x, so both can't run until one of them is updated." | Update Draw anyway, Cancel | none until confirmed | `extension.dependency.conflict` {data.wants, data.has, data.blockedBy} | `DEP_VERSION` |
| 22 | Host library major mismatch (`@syntax/ui`) | manifest library ranges vs host | Dialog as row 9 | Reload / OK | none | `extension.install.failed` {data.library, data.needs, data.have} | `LIB_VERSION` |
| 23 | Declared `breaks` with an installed one | manifest compare | Dialog: "Draw and Sketchpad can't run together" / "Draw's author says they don't work together. Choose one." | Use Draw, Use Sketchpad | the other turns off, data kept | `extension.conflict.declared` {ext, data.other} | `CONFLICT_DECLARED` |
| 24 | Not enough storage for the package | `navigator.storage.estimate()` before write, or quota error | Dialog: "Not enough space to install Analytic Geometry" / "It needs 120 MB. Free up space in Profile, or in your browser settings." | Free up space, Cancel | none | `extension.install.failed` {data.need, data.free} | `STORAGE_INSUFFICIENT` |
| 25 | Tab closed during install | staged install without commit marker on next start | Nothing (the install never happened) | none | staging discarded | `extension.install.abandoned` {ext, level:warn} | `INSTALL_INTERRUPTED` |
| 26 | Second tab starts an install while one runs | Web Lock busy | Button reads "Installing in another tab" | none | none | `extension.install.waiting` {data.lock} | none |
| 27 | Install while in Safe Mode | safe mode flag | Toast: "Analytic Geometry is installed" / "It will start when you leave Safe Mode." | Leave Safe Mode | installed, paused | `extension.install.succeeded` {data.paused:true} | none |
| 28 | Very large package (no cap) | size header | Progress shows "45 of 380 MB". At 5 s: "Still installing. Large courses can take a minute." | Cancel | cancel discards staging | `extension.install.succeeded` {data.bytes, durationMs} | none |

### 4.2 Startup and runtime

| # | Trigger | Detection | User sees | Actions | Data | Log event | Code |
|---|---|---|---|---|---|---|---|
| 29 | `activate` throws | try/catch around activate | Toast (persistent): "Draw could not start" / "It ran into a problem, so Syntax started without it." | Inspect, Turn on again | untouched; state `stopped` | `extension.activate.failed` {ext, extVersion, phase:"activate", cause, durationMs} | `EXT_START_THREW` |
| 30 | Turned on again, fails again within 60 s | second failure timestamp | Toast: "Draw stopped again" / "Turning it on again probably won't help. An update may fix it." | Inspect, Check for updates | untouched | `extension.activate.failed` {data.repeat:2} | `EXT_START_THREW` |
| 31 | `activate` promise pending at 10 s | timer | Toast: "Draw is taking a long time to start" | Keep waiting, Turn off | untouched | `extension.activate.slow` {durationMs:10000, level:warn} | `EXT_START_SLOW` |
| 32 | `activate` pending at 60 s | timer | Card: "Stopped after a problem". Toast: "Draw didn't finish starting" / "Syntax started without it." | Inspect, Turn on again | untouched | `extension.activate.failed` {code, durationMs:60000} | `EXT_START_TIMEOUT` |
| 33 | Main thread froze during activation | boot journal names `activate` step of an extension | Toast at next start: "Draw was turned off" / "Syntax stopped responding while Draw was starting, so Syntax started without it." | Inspect, Turn on again | untouched | `boot.recovered` {ext, data.step:"activate", level:error} | `EXT_START_FROZE` |
| 34 | Previous start failed, no extension named | boot journal unfinished without attribution | Safe Mode screen (section 3.4 F10) | Turn extensions back on, Copy bug report | untouched | `safe-mode.entered` {data.reason:"unattributed", data.failedStarts:2, level:fatal} | `BOOT_FAILED` |
| 35 | Targeted turn off did not fix startup | journal unfinished twice | Safe Mode screen with suspect marked | same | untouched | `safe-mode.entered` {data.reason:"repeat", data.suspects:[...]} | `BOOT_FAILED` |
| 36 | Syntax fails to start in Safe Mode | journal shows Safe Mode start unfinished, or root boundary hit | Static recovery page: "Syntax couldn't start" / "This is a problem in Syntax, not in your courses. Your progress is safe." | Reload, Start without extensions, Copy details, Reset Syntax settings on this device | untouched (reset clears settings only) | `boot.failed` {level:fatal, cause} written to journal | `CORE_BOOT_FAILED` |
| 37 | Person adds `?safeMode=1` | URL parse (existing `store.ts:78`) | Safe Mode screen with title "Safe Mode is on" / "You started Syntax with extensions paused." | Leave Safe Mode | untouched | `safe-mode.entered` {data.reason:"manual", level:info} | none |
| 38 | Extension screen throws in render | error boundary at screen | Inline: "Analytic Geometry could not show this page" / "It ran into a problem. Your progress is safe." | Try again, Back to Library, Details | untouched | `screen.render.failed` {ext, phase:"render", data.route, cause} | `RENDER_THREW` |
| 39 | Contribution in a shared surface throws (top bar, menu, panel) | boundary per slot | Contribution hidden. Toast (persistent): "Draw was turned off" / "It ran into a problem and was affecting Syntax. Your drawings are safe." | Inspect, Turn on again | untouched | `contribution.render.failed` {ext, data.slot, cause} then `extension.stopped` | `SLOT_THREW` |
| 40 | Core patch throws | boundary around patched component falls back to original | Same toast as row 39 with "affecting Syntax" | Inspect, Turn on again | untouched | `patch.failed` {ext, data.target, cause} | `PATCH_THREW` |
| 41 | Patch targets protected core | host refuses at registration | Nothing for learners. Dev log: "Draw tried to change the Extensions manager. Protected parts of Syntax can't be changed." | none | none | `patch.refused` {ext, data.target, level:warn} | `PROTECTED_CORE` |
| 42 | Command throws | try/catch around handler | Toast: "Could not run Clear drawing" / "Draw ran into a problem." | Inspect | untouched | `command.run.failed` {ext, data.command, cause, durationMs} | `COMMAND_THREW` |
| 43 | Command async over 4 s | timer | Toast: "Clear drawing is taking a while" | Stop waiting | untouched | `command.run.slow` {data.command, durationMs, level:warn} | `COMMAND_SLOW` |
| 44 | Main thread froze during a command | journal names the command | Toast at next start: "Draw was turned off" / "Syntax stopped responding while Draw was running, so Syntax started without it." | Inspect, Turn on again | untouched | `boot.recovered` {ext, data.step:"command", data.command} | `EXT_FROZE` |
| 45 | Unhandled rejection attributed to an extension | `unhandledrejection` + stack owner | Nothing for learners. Dev log entry. Card gets a small dot "1 problem" in Extensions manager. | Details | untouched | `extension.error.uncaught` {ext, cause, level:error} | `EXT_ASYNC_THREW` |
| 46 | Error storm: 20+ errors from one extension in 10 s | rolling counter | Toast (persistent): "Draw was turned off" / "It kept running into problems." | Inspect, Turn on again | untouched | `extension.stopped` {ext, data.errors:20, data.windowMs:10000} | `EXT_ERROR_STORM` |
| 47 | Event listener throws | try/catch per listener | Nothing. Other listeners still run. | none | none | `event.listener.failed` {ext, data.event, cause} | `LISTENER_THREW` |
| 48 | Uses a deprecated API | API shim | Nothing for learners. Dev log once per API per session: "ctx.ui.addButton is deprecated. Use ctx.ui.toolbar.add. It will be removed in Syntax 2." | none | none | `api.deprecated.used` {ext, data.api, data.replacement, level:warn} | `API_DEPRECATED` |
| 49 | Uses a removed API | missing export at link or call | Treated as row 29 with body "It was made for an older Syntax. An update may fix it." | Inspect, Check for updates | untouched | `extension.activate.failed` {data.api} | `API_REMOVED` |
| 50 | Leftover resources after turn off (dev mode only) | counters of timers, listeners, DOM nodes added outside `ctx` | Dev log: "Draw left 2 timers running after it was turned off. Register them with ctx.register so Syntax can clean them up." | none | none | `extension.cleanup.leaked` {ext, data.timers:2, level:warn} | `EXT_LEAK` |
| 51 | Repeated long tasks over 200 ms attributed to one extension | PerformanceObserver `longtask` plus journal step | Extensions manager Details: "Draw may be slowing Syntax down." | Turn off | none | `extension.performance.slow` {ext, data.longTasks, data.worstMs, level:warn} | `EXT_JANK` |
| 52 | Tab crashed (out of memory) while a course was open | journal shows a session that never closed, not during boot | Toast at next start: "Syntax closed unexpectedly while Analytic Geometry was open" / "Your progress up to the last answer is safe." | Copy bug report | saved up to last write | `session.crashed` {ext, data.route} | `SESSION_CRASHED` |
| 53 | Same as 52, twice in a row in the same course | journal history | Toast adds: "This happened twice. Turning off Analytic Geometry may help." | Turn off, Copy bug report | same | `session.crashed` {data.repeat:2} | `SESSION_CRASHED` |
| 54 | Two extensions claim the same shortcut | registration | Details on both cards: "Ctrl+D is used by Draw, so Sketchpad's shortcut is off." | Change shortcut (Settings) | none | `contribution.conflict` {ext, data.kind:"shortcut", data.key, data.owner} | `CONFLICT_SHORTCUT` |
| 55 | Duplicate contribution id within one namespace | registry | Dev log only: "Draw registered the command draw:clear twice. The second was ignored." | none | none | `contribution.duplicate` {ext, data.id, level:warn} | `CONTRIB_DUPLICATE` |
| 56 | Course style leaks outside its course | course styles mount only on course routes, check lint warns on global selectors | Nothing in app (styles unmount on leave). Check output warns. | none | none | `check.style.global` {data.selector, level:warn} | `CHECK_GLOBAL_STYLE` |

### 4.3 Lessons and blocks

| # | Trigger | Detection | User sees | Actions | Data | Log event | Code |
|---|---|---|---|---|---|---|---|
| 57 | Block throws in render | boundary per block | Inline: "This question could not load" / "Analytic Geometry ran into a problem. Your progress is safe." | Try again, Skip question | page marked skipped | `block.render.failed` {ext, data.block, data.lessonId, data.page, cause} | `BLOCK_THREW` |
| 58 | `grade` throws on Check | try/catch around grade | Footer: "We couldn't check this answer." | Try again, Skip question | answer kept, not marked wrong | `block.grade.failed` {ext, data.block, cause} | `BLOCK_GRADE_THREW` |
| 59 | Block type not provided by any installed extension | registry lookup | Inline: "This question needs Draw" / "Install Draw to use this question." | Install Draw, Skip question | none | `block.missing` {ext, data.block, data.provider} | `BLOCK_UNKNOWN` |
| 60 | Block props fail schema at runtime | props validation on mount | Inline as row 57 | Try again, Skip question | page marked skipped | `block.props.invalid` {data.block, data.issues} | `BLOCK_PROPS_INVALID` |
| 61 | Image or asset missing | load error | Placeholder in the image's space: "Image unavailable" | none | none | `asset.load.failed` {ext, data.path, data.status, level:warn} | `ASSET_MISSING` |
| 62 | Optional tool absent | `recommends` not installed | Nothing. The course hides the enhancement. | none | none | none (debug only: `course.tool.absent`) | none |
| 63 | Required tool turned off by the person | dependency check at course open | Course page: "Analytic Geometry needs Draw" / "Draw is turned off." | Turn on Draw | none | `course.blocked` {ext, data.needs, data.reason:"off"} | `DEP_OFF` |
| 64 | Required tool uninstalled | dependency check | Course page: "Analytic Geometry needs Draw" / "Draw is not installed." | Install Draw | none | `course.blocked` {data.reason:"missing"} | `DEP_MISSING` |
| 65 | Person turns off a tool a course needs | before toggle | Dialog: "Turn off Draw?" / "Analytic Geometry needs Draw and will pause until you turn it back on." | Turn off, Cancel | none | `extension.disabled` {ext, data.affects:[...]} | none |
| 66 | Progress summary provider throws (Library) | summary computed at lesson exit, cached | Library shows last cached summary. No error in Library. | none | cache kept | `course.summary.failed` {ext, cause, level:warn} | `SUMMARY_THREW` |
| 67 | Saved lesson state can't be read (corrupt record) | parse or schema check on load | Toast: "Some saved progress in Analytic Geometry couldn't be read" / "Syntax kept a copy and started that lesson fresh." | Copy bug report | bad record moved to quarantine store, lesson reset | `storage.record.corrupt` {ext, data.key, cause} | `DATA_CORRUPT` |

### 4.4 Updates

| # | Trigger | Detection | User sees | Actions | Data | Log event | Code |
|---|---|---|---|---|---|---|---|
| 68 | Compatible update found and applied | background check | Card: "Updated to 2.4.0". One toast per batch after leaving lessons: "Analytic Geometry was updated" | What's new | migrated with snapshot | `extension.update.applied` {data.from, data.to} | none |
| 69 | Update arrives while the course is open | course route active | Nothing until the person leaves the course | none | none | `extension.update.deferred` {ext} | none |
| 70 | Update check fails | fetch error | Nothing for 3 days. Then Extensions manager line: "Couldn't check for updates since Nov 26." | Check now | none | `extension.update.check-failed` {cause, level:warn} | `UPDATE_CHECK_FAILED` |
| 71 | New version fails to start | activate throws in new version | Toast: "Analytic Geometry 2.4.0 did not work, so Syntax kept 2.3.0" / "Your progress is safe." | Inspect | snapshot restored, old version active | `extension.update.rolled-back` {data.from, data.to, cause} | `UPDATE_ROLLED_BACK` |
| 72 | Data migration throws | try/catch around migrate | Same toast as 71 | Inspect | snapshot restored | `extension.migrate.failed` {data.from, data.to, cause} then `extension.update.rolled-back` | `MIGRATION_FAILED` |
| 73 | New version's first screen crashes in its first session | boundary within first session after update | Same toast as 71 | Inspect | snapshot restored | `extension.update.rolled-back` {data.trigger:"render"} | `UPDATE_ROLLED_BACK` |
| 74 | A rolled back version is offered again | skip list | Nothing. Skipped. | none | none | `extension.update.skipped` {data.version, data.reason:"rolled-back"} | none |
| 75 | Update requires a newer Syntax | range check | Card: "An update is ready after Syntax updates" | Reload | none | `extension.update.held` {data.needs} | `UPDATE_NEEDS_SYNTAX` |
| 76 | Syntax updated and an extension is no longer compatible | range check at start | Card state `needs`: "Needs an update to work with this version of Syntax." Syntax checks for one immediately. | Check for updates, Report to author | untouched | `extension.incompatible` {data.needs, data.have} | `COMPAT_EXT_TOO_OLD` |
| 77 | Update removes lessons with progress | id diff | Library count recomputes. Note on course page only if the resumed lesson was removed (section 3.1 L7) | none | progress kept, ignored for removed ids | `course.content.changed` {data.removedLessons:2} | none |
| 78 | Auto turned off extension gets an update | state `stopped` plus update | New version is tried once. If it works, toast: "Draw was updated and is back on" | none | untouched | `extension.update.applied` {data.retriedAfterStop:true} | none |

### 4.5 Storage and data

| # | Trigger | Detection | User sees | Actions | Data | Log event | Code |
|---|---|---|---|---|---|---|---|
| 79 | Write fails, quota exceeded | `QuotaExceededError` | Banner: "Syntax is out of storage space. New progress is kept until you close this tab." | Free up space | kept in memory, retried on each change | `storage.quota.exceeded` {ext, data.usage, data.quota} | `STORAGE_FULL` |
| 80 | IndexedDB unavailable | open throws or errors | Banner: "This browser is not letting Syntax save. Progress will be lost when you close this tab." | Learn more | memory only | `storage.blocked` {cause, level:error} | `STORAGE_BLOCKED` |
| 81 | Database upgrade blocked by an old tab | `onblocked` | Banner: "Close other Syntax tabs to finish updating." | none | upgrade waits | `storage.upgrade.blocked` {level:warn} | `STORAGE_UPGRADE_BLOCKED` |
| 82 | Browser evicted site data | synced list names courses absent locally | Dialog: "Syntax restored your courses" / "Your browser cleared Syntax's saved data. Courses were installed again, but progress saved only on this device is gone." | OK | packages reinstalled, progress lost (cause external) | `storage.evicted` {data.courses:3, level:error} | `STORAGE_EVICTED` |
| 83 | Persistent storage request denied | `navigator.storage.persist()` false | Profile course data footer: "Your browser may clear Syntax data if your device runs low on space." | none | none | `storage.persist.denied` {level:info} | none |
| 84 | `localStorage` unavailable for the boot journal | write throws | Nothing. Journal falls back to `sessionStorage`, then to memory. | none | none | `boot.journal.unavailable` {level:warn} | none |
| 85 | Delete data for a course open in the same tab | Profile action while course mounted | Dialog body adds: "Analytic Geometry will close first." | Delete progress, Cancel | course unmounts, data deleted | `course.data.deleted` {ext, data.bytes} | none |
| 86 | Delete data for a course open in another tab | BroadcastChannel | Other tab toast: "Your progress in Analytic Geometry was deleted in another tab." | none | other tab returns to course start | `course.data.deleted-remote` {ext} | none |
| 87 | Uninstall a shared tool another course needs | dependents check | Uninstall dialog adds: "Thinking in Code needs Draw and will stop working until you install Draw again." | Uninstall, Cancel | progress of both kept | `extension.uninstall.succeeded` {data.breaks:[...]} | none |
| 88 | Uninstall an embedded extension on its own | embedded flag | Not offered. Details: "Included with Analytic Geometry. Uninstall the course to remove it." | none | none | none | none |

### 4.6 Network, account and sync

| # | Trigger | Detection | User sees | Actions | Data | Log event | Code |
|---|---|---|---|---|---|---|---|
| 89 | Start offline | network error on first fetch | App opens from cache. Account menu: "Offline, will sync later". | none | none | `app.started` {data.offline:true} | none |
| 90 | Connection returns | `online` event | Nothing. Pending sync runs. | none | synced | `sync.resumed` | none |
| 91 | Account service unreachable | Clerk error | Account menu: "Can't reach your account right now. Everything still works on this device." | Try again | local only | `sync.failed` {cause, level:warn} | `SYNC_UNAVAILABLE` |
| 92 | Synced list includes a course installed from a file on another device | source is `file` and package absent | Library card greyed: "Installed on another device from a file. Add the file here to use it." | Install from file, Remove | progress (if any) kept | `sync.extension.unavailable` {ext, data.source:"file"} | `SYNC_SOURCE_MISSING` |
| 93 | Synced list includes a Hub course not on this device | package absent, source Hub | Installs automatically in background. Card shows "Installing" | none | none | `sync.extension.installed` {ext} | none |

### 4.7 Tabs and Safe Mode

| # | Trigger | Detection | User sees | Actions | Data | Log event | Code |
|---|---|---|---|---|---|---|---|
| 94 | Install in another tab | BroadcastChannel | Library updates within 1 s | none | none | `tab.sync.received` {data.kind:"install", level:debug} | none |
| 95 | Uninstall in another tab while the course is open here | BroadcastChannel | Course area: "Analytic Geometry was uninstalled in another tab." | Back to Library | progress kept | `tab.sync.received` {data.kind:"uninstall", level:info} | none |
| 96 | Update applied in another tab | BroadcastChannel | Strip: "A newer version of Analytic Geometry is ready." | Reload | none | `tab.stale` {ext, data.running, data.latest} | `TAB_STALE` |
| 97 | Same lesson in two tabs | none needed | Nothing. Monotonic merge. | none | completion and best results only increase | none | none |
| 98 | Safe Mode in one tab, normal in another | journal is per start | Each tab keeps its own mode. | none | none | none | none |
| 99 | Leave Safe Mode, the suspect crashes again | journal attribution | Row 33 or 44 handles it (targeted turn off) | Inspect, Turn on again | untouched | as rows 33, 44 | as rows 33, 44 |

### 4.8 Author and tooling

| # | Trigger | Detection | User sees (terminal or dev overlay) | Actions | Data | Log event | Code |
|---|---|---|---|---|---|---|---|
| 100 | `create` into a non-empty folder | fs check | "my-course already has files in it. Choose another name, or run again with --force to add to it." | none | nothing written | `cli.create.failed` | `CREATE_DIR_NOT_EMPTY` |
| 101 | Node older than required | `process.versions.node` | "Syntax needs Node 20 or newer. You have Node 18.17. Install it from nodejs.org." | none | none | `cli.env.failed` {data.node} | `ENV_NODE_OLD` |
| 102 | Dev port in use | listen error | "Port 5191 is busy, using 5192." | none | none | `dev.port.changed` {data.from, data.to, level:info} | none |
| 103 | Build error during dev | Vite error | Overlay in course area and terminal: file, line, code frame, message | none | last good build stays loaded | `dev.build.failed` {data.file, data.line, cause} | `DEV_BUILD_FAILED` |
| 104 | Dev server stopped | websocket close | Strip in course: "The dev server stopped. Run npm run dev to reconnect." | none | last good build stays | `dev.disconnected` {level:warn} | `DEV_DISCONNECTED` |
| 105 | Dev copy shadows an installed copy | same id | Card chip "Dev". Details: "Using your local copy of Analytic Geometry instead of the installed one." | none | uses the same progress store | `dev.extension.shadowed` {ext} | none |
| 106 | Lesson uses an unknown block | check | "CHECK_BLOCK_UNKNOWN src/lessons/02.ts:14 No block named my-course:star-ratin. Did you mean my-course:star-rating?" | none | none | `check.block.unknown` {data.file, data.line, data.suggestion} | `CHECK_BLOCK_UNKNOWN` |
| 107 | Block props invalid | check | as section 3.2 A4 | none | none | `check.props.invalid` {data.file, data.line, data.issues} | `CHECK_PROPS_INVALID` |
| 108 | Block missing a contract part | check | "CHECK_CONTRACT_MISSING src/blocks/StarRating/StarRating.block.ts StarRating has no describe(). Add one so tests and tutors can read it." | none | none | `check.contract.missing` {data.block, data.missing:["describe"]} | `CHECK_CONTRACT_MISSING` |
| 109 | Empty answer graded correct | universal test | "TEST_ACCEPTS_EMPTY lesson 02, page 5 Checking with no answer returned correct. grade() should return incorrect for an empty answer." | none | none | `test.problem.failed` {data.lesson, data.page, code} | `TEST_ACCEPTS_EMPTY` |
| 110 | Revealed solution graded incorrect | universal test | as section 3.2 A4 | none | none | `test.problem.failed` | `TEST_SOLUTION_WRONG` |
| 111 | Test throws or times out at 10 s | runner | "TEST_TIMEOUT lesson 03, page 2 The block did not finish setting up in 10 s." | none | none | `test.problem.failed` {durationMs} | `TEST_TIMEOUT` |
| 112 | Publish a version that exists | registry response | "my-course 0.1.0 is already published. Raise the version in package.json, then publish again." | none | none | `cli.publish.failed` | `PUBLISH_VERSION_EXISTS` |
| 113 | Publish when not signed in | auth check | "Sign in first with npx syntax login." | none | none | `cli.publish.failed` | `PUBLISH_AUTH` |
| 114 | Build with failing tests without `--force` | build gate | "Build stopped. 1 test failed. Fix it, or run npm run build -- --force to build anyway." | none | no file written | `cli.build.failed` {data.failed:1} | `TEST_FAILED` |

That is 114 rows across 8 areas, with 78 distinct error codes.

---

## 5. Error code rules

- Codes are `UPPER_SNAKE`, start with an area word (`PKG_`, `EXT_`, `DEP_`, `STORAGE_`, `CHECK_`, `TEST_`...), and read as a phrase. Readable codes beat numbers (`TS2322`) for people and agents alike; they are greppable and self-explanatory in a log.
- A code is never reused for a different meaning and never renamed. A retired code stays in the catalogue marked `retired`.
- The code is shown to learners only inside "Details" as "Code: DEP_MISSING". It is always present in logs and CLI output.
- In TypeScript, `type ErrorCode` is a union generated from the catalogue, so `log.error({code: 'TYPO'})` fails the build.

### 5.1 The message catalogue

`src/core/messages.ts` (single source):

```ts
export const messages = {
  EXT_START_THREW: {
    level: 'error',
    title: '{name} could not start',
    body: 'It ran into a problem, so Syntax started without it.',
    actions: ['inspect', 'turnOnAgain'],
    surface: 'toast-persistent',
    hint: 'activate() threw. Open the extension log for the stack.',
  },
  DEP_MISSING: {
    level: 'error',
    title: '{name} needs {dependency}',
    body: '{dependency} is not installed.',
    actions: ['installDependency'],
    surface: 'inline',
    hint: 'A required extension is not installed. Install it or remove it from requires.',
  },
  // ...one entry per code
} satisfies Record<string, MessageSpec>
```

`title` and `body` are learner copy. `hint` is developer copy, shown in the log, CLI and docs. Action ids map to fixed labels ("Inspect", "Turn on again", "Install {dependency}") so labels are consistent everywhere. The CLI imports the same catalogue from `@syntax/api` (06 decides the package), so terminal hints and in-app hints never drift.

---

## 6. Logging and diagnostics

### 6.1 Event schema

```ts
type Level = 'debug' | 'info' | 'warn' | 'error' | 'fatal'

interface SyntaxEvent {
  time: string              // ISO 8601 with ms, UTC: "2026-11-29T14:03:22.418Z"
  level: Level
  event: string             // "extension.activate.failed" (rules in 6.2)
  source: 'syntax' | 'extension' | 'cli'   // who emitted it
  syntaxVersion: string     // "1.0.0-beta.12+5ea7bed"
  session: string           // random per page load, "s_k3x9a2"
  extensionId?: string      // "syntax:draw", omitted for pure core events
  extensionVersion?: string // "3.1.0"
  phase?: Phase             // where in the lifecycle
  durationMs?: number       // for anything that has a start and an end
  code?: ErrorCode          // required for warn, error, fatal
  message?: string          // one human line, max 200 chars, no content
  cause?: {                 // the underlying error, if any
    name: string            // "TypeError"
    message: string         // max 500 chars
    stack?: string          // frames, extension paths kept, max 30 frames
    owner?: { extensionId: string; confidence: 'certain' | 'likely' }
  }
  hint?: string             // what to do, required for error and fatal
  data?: Record<string, string | number | boolean | null | Array<string | number>>
  count?: number            // present when repeats were folded (6.6)
  lastTime?: string         // time of the last folded repeat
}

type Phase =
  | 'boot' | 'install' | 'download' | 'read' | 'validate' | 'resolve'
  | 'activate' | 'render' | 'command' | 'event' | 'grade' | 'migrate'
  | 'update' | 'deactivate' | 'uninstall' | 'storage' | 'sync'
  | 'check' | 'test' | 'build' | 'publish' | 'dev'
```

Rules:
- `data` holds only scalars and short arrays. Strings in `data` are capped at 200 chars. No nested objects. This keeps every line greppable and makes it hard to dump content by accident.
- `syntaxVersion` and `session` are on every line so a single copied line is self-contained for an agent.
- Attribution (`cause.owner`): `certain` when the top extension-owned frame in the stack is under `/ext/<id>@<version>/`; `likely` when no frame matches but the boot journal or the wrapping call says that extension was running. Otherwise omitted.

### 6.2 Event naming rules

- Lowercase, dot separated: `<subject>.<object>.<outcome>` or `<subject>.<outcome>`. Hyphens join words inside one segment (`safe-mode.entered`, `extension.update.rolled-back`).
- Subjects are a fixed list: `app`, `boot`, `safe-mode`, `extension`, `contribution`, `patch`, `command`, `screen`, `block`, `lesson`, `course`, `asset`, `api`, `event`, `storage`, `sync`, `hub`, `tab`, `dev`, `check`, `test`, `cli`, `log`.
- Outcomes are past tense from a fixed list: `started`, `succeeded`, `failed`, `skipped`, `slow`, `retried`, `rolled-back`, `deferred`, `applied`, `found`, `entered`, `exited`, `recovered`, `stopped`, `opened`, `completed`, `resumed`, `deleted`, `refused`, `changed`, `blocked`, `used`. Adding one needs a review.
- Operations with a duration use the triad `.started` (debug), `.succeeded` (info, carries `durationMs`) and `.failed` (error). Most operations log only `.succeeded` or `.failed` at info and above, since `.started` is debug.
- All host event names live in `src/core/events.ts` as a const list; the logger's TypeScript type only accepts those names. Extensions logging through `ctx.log` always produce `event: "extension.log"` with `source: "extension"`, so author messages never collide with host events.

### 6.3 Levels

| Level | Use when | Stored | Example |
|---|---|---|---|
| `debug` | Detail useful only while building or diagnosing: starts, cross-tab messages, timings of fast operations. | Never persisted. Shown only with Developer mode on, or in `syntax dev`. | `extension.activate.started` |
| `info` | A milestone a support person would want in a timeline: installed, updated, opened a lesson, Safe Mode left. | Persisted. | `extension.install.succeeded` |
| `warn` | Something went wrong but was handled automatically and nothing the person relies on is lost: slow, retried, deprecated, rolled back to a fallback, leaked. | Persisted. | `command.run.slow` |
| `error` | A feature or extension failed in a way the person can see, or an extension was turned off. Has exactly one user-visible message (or a documented reason it is dev only). | Persisted, included in crash reports. | `extension.activate.failed` |
| `fatal` | Syntax itself could not start or had to enter Safe Mode. | Persisted, plus written to the boot journal synchronously. | `safe-mode.entered` |

Invariant (tested): every `error` or `fatal` event with a learner-visible code produces exactly one message, and every message produces exactly one event.

### 6.4 Where logs live and for how long

| Store | What | Retention | Why |
|---|---|---|---|
| Memory ring | All events of this session at info and above, plus debug in Developer mode | 5,000 events | Instant UI and bug reports. Today's logger keeps 300 (`src/core/logger.ts:17`), which is too few for an error storm plus context. |
| IndexedDB `syntax-diagnostics` / `events` | info and above | 7 days or 50,000 events, pruned at start | Look back at yesterday's problem. Small: about 300 bytes per event. |
| IndexedDB `syntax-diagnostics` / `crashes` | Crash reports (6.8) | Last 30 reports or 30 days | Survive reloads, show in Settings > Diagnostics. |
| `localStorage` `syntax.boot.v1` | Boot journal: current step, last 5 starts with outcome, last fatal | Overwritten each start | Must survive a frozen or killed tab, so it is synchronous. Under 4 KB. |
| Project `.syntax/logs/` | `syntax dev` session logs as JSONL, browser and CLI events merged | Last 10 sessions | Agents and authors read logs as files. Added to `.gitignore` by `create`. |
| Nowhere else | No network telemetry by default | | Q2 asks about opt-in reports later. |

The boot journal record:
```json
{
  "v": 1,
  "current": { "session": "s_k3x9a2", "step": "activate", "extensionId": "syntax:draw", "extensionVersion": "3.1.0", "command": null, "at": 1764425002418 },
  "starts": [
    { "session": "s_p01mz8", "outcome": "ready", "durationMs": 840 },
    { "session": "s_k3x9a2", "outcome": "unfinished" }
  ],
  "safeModeStreak": 0
}
```
Write points (all synchronous, tiny): before and after each `activate`, before and after each command, on entering and leaving an extension screen, and `ready` after the shell has painted and all activations settled. A start is "unfinished" if the next start finds no `ready` for the previous session. A session that reached `ready` but never wrote `closed` (on `pagehide`) and whose `current` names an extension screen is a session crash (row 52).

### 6.5 Per-extension developer log UI

Place: Extensions manager, extension detail, tab "Log". The tab is visible when Developer mode is on (Settings), or when the extension has a warn or error in the last 7 days (then learners can reach it through "Details", "Inspect" or a toast action).

Layout (07 owns visuals):
- Header line: "Draw 3.1.0, on, started in 42 ms, 2 problems this week".
- Filters: level chips (All, Problems, Info, Debug), a search box, "This session" or "Last 7 days".
- Rows: time (local, `14:03:22`), level icon, event name in monospace, message. Folded repeats show "x12" and the last time.
- Selecting a row expands the full event as formatted JSON, the stack with extension frames highlighted and source mapped when maps are available (dev builds and packages that ship maps), and the hint in plain text with a link to `docs/errors/<CODE>`.
- Buttons: "Copy bug report" (6.9), "Copy as JSON" (JSONL of filtered rows), "Clear".
- Live: new rows stream in. "Inspect" from a toast opens this tab scrolled to the triggering event, highlighted.
- Core events (no `extensionId`) appear in Settings > Diagnostics with the same component.

### 6.6 Keeping logs insightful, not noisy

Never logged:
- Lesson content, learner answers, typed text, drawings, notes, extension settings values (keys only), account name, email or user id, full URLs (only the route pattern like `/course/:id/lesson/:lesson`), local file names, query strings, tokens.
- Per-render, per-frame, per-keystroke, per-pointer events. Successful routine reads and writes. Every answer check.

Folding: an event with the same `event`, `extensionId`, `code` and `cause.message` within 60 s of the previous one is not stored again; the stored one gets `count` incremented and `lastTime` updated. The UI shows "x12".

Rate limits:
- `ctx.log` from one extension: 100 lines per 10 s. Beyond that, lines are dropped and one `log.rate-limited` warn is written per window with `data.dropped`.
- Host events are not rate limited (they are designed to be rare), only folded.
- Toasts: at most one per extension per incident, keyed by `ext-incident:<id>` (the pattern already in `src/extensions/native/devHost.ts:94`), and at most 3 toasts on screen; extra incidents go to the Extensions manager badge.

Quality rules (enforced by a test over `events.ts` and `messages.ts`):
- Every warn, error and fatal has a `code`. Every error and fatal has a `hint`.
- `message` never repeats the event name and never contains raw objects.
- No event is emitted at info more than once per user action.

### 6.7 Console capture

Extensions share the page, so `console.log` from an extension cannot be cheaply attributed. In Developer mode and in `syntax dev`, Syntax wraps `console` and attributes each call by stack owner, mirroring it into the extension log at debug (`event: "extension.console"`). In normal use, console is not captured. Authors are steered to `ctx.log`, which is always attributed.

### 6.8 Crash report format

Generated for every `fatal`, every automatic turn off, every rollback, and every session crash. Plain text first (copyable, readable), JSON available. Modeled on Minecraft and Fabric crash reports, which state a description, the suspected mods and the full mod list (from memory of their format, not re-verified for this design).

```
---- Syntax crash report ----
Report:      crash-20261129-140322-k3x9
Time:        2026-11-29 14:03:22 UTC
What:        An extension failed while starting
Code:        EXT_START_THREW

Responsible extension
  Draw (syntax:draw) 3.1.0
  Confidence: certain (the error came from Draw's own code)
  What Syntax did: turned Draw off and started without it.
  Report to author: https://github.com/syntax-platform/syntax-official-extensions/issues

Error
  TypeError: Cannot read properties of undefined (reading 'width')
    at createCanvas (ext/syntax:draw@3.1.0/main.js:418:22)  -> src/canvas.ts:88:14
    at activate (ext/syntax:draw@3.1.0/main.js:51:3)        -> src/main.ts:20:3
    at startExtension (syntax/runtime.js:211:9)
  Hint: activate() threw. Open the extension log for the stack.

Recent events (last 20, oldest first)
  14:03:21.802  info   app.started                     durationMs=612
  14:03:21.840  info   extension.activate.succeeded    syntax:analytic-geometry 2.3.0 durationMs=38
  14:03:22.418  error  extension.activate.failed       syntax:draw 3.1.0 EXT_START_THREW
  14:03:22.420  info   extension.stopped               syntax:draw reason=start-failed

Extensions (5)
  syntax:analytic-geometry  2.3.0  on       hub
  syntax:draw               3.1.0  stopped  hub    embedded in analytic-geometry
  syntax:video-walkthroughs 1.4.2  on       hub
  syntax:thinking-in-code   0.9.0  on       hub
  local:my-course           0.1.0  on       dev

System
  Syntax:   1.0.0-beta.12+5ea7bed (Beta)
  Browser:  Chrome 131, Windows 11
  Screen:   1440x900, light theme
  Storage:  41 MB used of 2.1 GB, persistent: yes
  Safe Mode: no
  Session:  s_k3x9a2, started 14:03:21
```

Rules: the "Responsible extension" section is always present; it says "Unknown" with "Confidence: none" when Syntax cannot tell, and then lists "Running when it happened" from the journal. Extension source in the list is `hub`, `file`, `link` or `dev`, never a file name or full URL.

### 6.9 Copyable bug report

Available from: crash toast "Inspect", extension Log tab, Safe Mode screen, recovery page, Settings > Diagnostics.

1. Pressing "Copy bug report" opens a preview sheet: title "Bug report", body "This is everything that will be copied. It doesn't include your name, email, answers, notes or drawings. Messages written by extensions are included and may contain anything their authors chose to log.", a read-only text box with the report, buttons "Copy", "Save as file", "Cancel". If the extension has a `bugs` URL: "Copy and open the author's issue page".
2. Content: the crash report sections (6.8) for the selected incident, or for "general" reports: the extension list, system section, and the last 100 warn and above events from the last 30 minutes across core and the selected extension.
3. Privacy comes from not logging private content in the first place (6.6), not from scrubbing afterwards. The report builder still removes anything that looks like an email address as a backstop.
4. "Copy as JSON" gives `{ "report": {...}, "events": [SyntaxEvent...] }` for agents.

### 6.10 CLI output

Human (default), one line per event, aligned, color when the terminal supports it:
```
14:03:22  error  syntax:draw  extension.activate.failed  Draw could not start
                 TypeError: Cannot read properties of undefined (reading 'width')
                 at src/canvas.ts:88:14
                 hint: activate() threw. Open the extension log for the stack.
```
Rules: debug hidden unless `--verbose`; repeats shown as `(x12)`; stacks source mapped against the local build; one blank line between distinct incidents; final summary line for commands ("211 passed, 1 failed in 22.8 s").

`--json`: exactly one `SyntaxEvent` per line on stdout, nothing else, final `cli.result` line. Same schema as the browser.

`syntax logs` reads the dev session logs and, when a dev server is connected, the live browser log:
```
syntax logs [--follow] [--level warn] [--extension syntax:draw] [--since 10m] [--session last] [--json]
syntax logs --crash last            # print the most recent crash report
```

### 6.11 Example log lines

JSON lines as they appear in `--json` and "Copy as JSON". `syntaxVersion` and `session` are shown on the first line only here to save space; real lines carry them all.

```jsonl
{"time":"2026-11-29T14:03:21.802Z","level":"info","event":"app.started","source":"syntax","syntaxVersion":"1.0.0-beta.12+5ea7bed","session":"s_k3x9a2","phase":"boot","durationMs":612,"data":{"extensions":5,"offline":false}}
{"time":"2026-11-29T14:03:21.840Z","level":"info","event":"extension.activate.succeeded","source":"syntax","extensionId":"syntax:analytic-geometry","extensionVersion":"2.3.0","phase":"activate","durationMs":38}
{"time":"2026-11-29T14:03:22.418Z","level":"error","event":"extension.activate.failed","source":"syntax","extensionId":"syntax:draw","extensionVersion":"3.1.0","phase":"activate","durationMs":17,"code":"EXT_START_THREW","message":"Draw could not start","cause":{"name":"TypeError","message":"Cannot read properties of undefined (reading 'width')","stack":"at createCanvas (ext/syntax:draw@3.1.0/main.js:418:22)","owner":{"extensionId":"syntax:draw","confidence":"certain"}},"hint":"activate() threw. Open the extension log for the stack."}
{"time":"2026-11-29T14:03:22.420Z","level":"info","event":"extension.stopped","source":"syntax","extensionId":"syntax:draw","extensionVersion":"3.1.0","data":{"reason":"start-failed","dependents":"syntax:analytic-geometry"}}
{"time":"2026-11-29T14:05:10.004Z","level":"info","event":"extension.install.succeeded","source":"syntax","extensionId":"syntax:thinking-in-code","extensionVersion":"0.9.0","phase":"install","durationMs":1840,"data":{"source":"hub","bytes":6210344,"progressRestored":false}}
{"time":"2026-11-29T14:06:44.120Z","level":"error","event":"extension.install.failed","source":"syntax","phase":"read","code":"PKG_CORRUPT","message":"This file isn't a working Syntax course","cause":{"name":"ZipError","message":"invalid end of central directory"},"hint":"The file is truncated. Download it again or rebuild with syntax build.","data":{"source":"file","bytes":1048576}}
{"time":"2026-11-29T14:07:02.551Z","level":"error","event":"extension.install.failed","source":"syntax","phase":"validate","code":"PKG_MANIFEST_INVALID","hint":"Fix the manifest fields listed in data.issues.","data":{"source":"file","issues":["version: must look like 1.2.0","syntax: missing"]}}
{"time":"2026-11-29T14:08:15.300Z","level":"error","event":"extension.install.failed","source":"syntax","extensionId":"acme:chem-lab","extensionVersion":"1.0.0","phase":"resolve","code":"DEP_NOT_FOUND","hint":"acme:molecule-kit ^2.0.0 is required but not in Community Hub. Embed it in the package.","data":{"missing":"acme:molecule-kit@^2.0.0"}}
{"time":"2026-11-29T14:08:40.090Z","level":"warn","event":"extension.dependency.conflict","source":"syntax","extensionId":"syntax:analytic-geometry","code":"DEP_VERSION","hint":"Update one course so both accept the same Draw major version.","data":{"wants":"syntax:draw@^3.0.0","has":"2.4.1","blockedBy":"syntax:thinking-in-code"}}
{"time":"2026-11-29T14:09:12.700Z","level":"error","event":"screen.render.failed","source":"syntax","extensionId":"syntax:analytic-geometry","extensionVersion":"2.3.0","phase":"render","code":"RENDER_THREW","cause":{"name":"RangeError","message":"Invalid array length","owner":{"extensionId":"syntax:analytic-geometry","confidence":"certain"}},"hint":"The course page threw while rendering. See the stack.","data":{"route":"/course/:id"}}
{"time":"2026-11-29T14:10:03.118Z","level":"error","event":"block.render.failed","source":"syntax","extensionId":"syntax:analytic-geometry","extensionVersion":"2.3.0","phase":"render","code":"BLOCK_THREW","cause":{"name":"TypeError","message":"points is undefined","owner":{"extensionId":"syntax:analytic-geometry","confidence":"certain"}},"hint":"The block got no points prop. Check the lesson data.","data":{"block":"syntax:graph-scene","lessonId":"midpoint","page":4}}
{"time":"2026-11-29T14:10:30.404Z","level":"error","event":"block.grade.failed","source":"syntax","extensionId":"acme:chem-lab","extensionVersion":"1.0.0","phase":"grade","code":"BLOCK_GRADE_THREW","cause":{"name":"TypeError","message":"Cannot read properties of null (reading 'atoms')"},"hint":"grade() must handle an empty answer and return incorrect.","data":{"block":"acme:molecule-builder","lessonId":"bonds","page":2}}
{"time":"2026-11-29T14:11:00.000Z","level":"warn","event":"block.missing","source":"syntax","extensionId":"syntax:analytic-geometry","code":"BLOCK_UNKNOWN","hint":"Install syntax:draw or list it in requires.","data":{"block":"syntax:draw-canvas","provider":"syntax:draw"}}
{"time":"2026-11-29T14:12:21.900Z","level":"error","event":"command.run.failed","source":"syntax","extensionId":"syntax:draw","extensionVersion":"3.1.0","phase":"command","durationMs":4,"code":"COMMAND_THREW","cause":{"name":"Error","message":"No active canvas"},"hint":"The command ran with no open canvas. Disable it when no canvas is open.","data":{"command":"syntax:draw.clear"}}
{"time":"2026-11-29T14:12:50.010Z","level":"warn","event":"command.run.slow","source":"syntax","extensionId":"syntax:video-walkthroughs","phase":"command","durationMs":4000,"code":"COMMAND_SLOW","hint":"The command is still running after 4 s.","data":{"command":"syntax:video-walkthroughs.export"}}
{"time":"2026-11-29T14:13:05.500Z","level":"warn","event":"extension.activate.slow","source":"syntax","extensionId":"acme:chem-lab","phase":"activate","durationMs":10000,"code":"EXT_START_SLOW","hint":"activate() has not finished after 10 s. Move slow work out of activate."}
{"time":"2026-11-29T14:14:00.020Z","level":"fatal","event":"safe-mode.entered","source":"syntax","phase":"boot","code":"BOOT_FAILED","hint":"The last 2 starts did not finish. No extension could be named. Turn extensions on one at a time.","data":{"reason":"unattributed","failedStarts":2}}
{"time":"2026-11-29T14:14:00.031Z","level":"error","event":"boot.recovered","source":"syntax","extensionId":"syntax:draw","extensionVersion":"3.1.0","phase":"boot","code":"EXT_START_FROZE","cause":{"name":"Freeze","message":"previous start stopped during activate","owner":{"extensionId":"syntax:draw","confidence":"likely"}},"hint":"Syntax stopped responding while Draw was starting. Look for a loop that never ends in activate().","data":{"step":"activate"}}
{"time":"2026-11-29T14:15:10.200Z","level":"error","event":"contribution.render.failed","source":"syntax","extensionId":"syntax:draw","phase":"render","code":"SLOT_THREW","cause":{"name":"TypeError","message":"icon is not a function"},"hint":"The top bar button threw. Syntax hid it and turned Draw off.","data":{"slot":"header.actions"}}
{"time":"2026-11-29T14:15:44.000Z","level":"warn","event":"patch.refused","source":"syntax","extensionId":"acme:power-tools","code":"PROTECTED_CORE","hint":"The Extensions manager is protected so people can always recover. Patch something else.","data":{"target":"core.extensions-manager"}}
{"time":"2026-11-29T14:16:30.000Z","level":"error","event":"extension.stopped","source":"syntax","extensionId":"acme:chem-lab","code":"EXT_ERROR_STORM","hint":"20 errors in 10 s. See the folded error above for the cause.","data":{"errors":20,"windowMs":10000}}
{"time":"2026-11-29T14:16:29.990Z","level":"error","event":"extension.error.uncaught","source":"syntax","extensionId":"acme:chem-lab","code":"EXT_ASYNC_THREW","cause":{"name":"TypeError","message":"bonds.map is not a function"},"hint":"An async callback threw and nothing caught it.","count":20,"lastTime":"2026-11-29T14:16:29.990Z"}
{"time":"2026-11-29T15:00:01.000Z","level":"info","event":"extension.update.applied","source":"syntax","extensionId":"syntax:analytic-geometry","extensionVersion":"2.4.0","phase":"update","durationMs":930,"data":{"from":"2.3.0","to":"2.4.0","source":"hub"}}
{"time":"2026-11-29T15:00:02.300Z","level":"error","event":"extension.migrate.failed","source":"syntax","extensionId":"syntax:analytic-geometry","extensionVersion":"2.4.0","phase":"migrate","code":"MIGRATION_FAILED","cause":{"name":"TypeError","message":"history.entries is undefined"},"hint":"migrate() from 2.3.0 assumed a field that old data does not have.","data":{"from":"2.3.0","to":"2.4.0"}}
{"time":"2026-11-29T15:00:02.340Z","level":"warn","event":"extension.update.rolled-back","source":"syntax","extensionId":"syntax:analytic-geometry","extensionVersion":"2.3.0","phase":"update","code":"UPDATE_ROLLED_BACK","hint":"Data snapshot restored. 2.4.0 will be skipped.","data":{"from":"2.4.0","to":"2.3.0","trigger":"migrate"}}
{"time":"2026-11-29T15:20:00.000Z","level":"error","event":"storage.quota.exceeded","source":"syntax","extensionId":"syntax:draw","phase":"storage","code":"STORAGE_FULL","hint":"Free space in Profile, Course data.","data":{"usage":2147000000,"quota":2147483648}}
{"time":"2026-11-29T15:21:00.000Z","level":"error","event":"storage.blocked","source":"syntax","phase":"storage","code":"STORAGE_BLOCKED","cause":{"name":"InvalidStateError","message":"A mutation operation was attempted on a database that did not allow mutations."},"hint":"The browser blocks IndexedDB, often in private browsing. Progress lives in memory only."}
{"time":"2026-11-29T15:22:00.000Z","level":"error","event":"storage.evicted","source":"syntax","phase":"boot","code":"STORAGE_EVICTED","hint":"The browser cleared site data. Courses reinstalled from the account list.","data":{"courses":3}}
{"time":"2026-11-29T15:23:00.000Z","level":"error","event":"storage.record.corrupt","source":"syntax","extensionId":"syntax:analytic-geometry","phase":"storage","code":"DATA_CORRUPT","cause":{"name":"SyntaxError","message":"Unexpected end of JSON input"},"hint":"Record moved to quarantine. The lesson starts fresh.","data":{"key":"lesson-state/midpoint"}}
{"time":"2026-11-29T15:30:00.000Z","level":"warn","event":"tab.stale","source":"syntax","extensionId":"syntax:analytic-geometry","code":"TAB_STALE","hint":"Another tab applied an update. Reload to use it.","data":{"running":"2.3.0","latest":"2.4.0"}}
{"time":"2026-11-29T15:31:00.000Z","level":"warn","event":"api.deprecated.used","source":"syntax","extensionId":"acme:chem-lab","code":"API_DEPRECATED","hint":"Use ctx.ui.toolbar.add. ctx.ui.addButton is removed in Syntax 2.","data":{"api":"ctx.ui.addButton","replacement":"ctx.ui.toolbar.add"}}
{"time":"2026-11-29T15:32:00.000Z","level":"warn","event":"extension.cleanup.leaked","source":"syntax","extensionId":"acme:chem-lab","phase":"deactivate","code":"EXT_LEAK","hint":"Register timers with ctx.register so Syntax can clear them.","data":{"timers":2,"listeners":0}}
{"time":"2026-11-29T15:40:00.000Z","level":"info","event":"extension.log","source":"extension","extensionId":"acme:chem-lab","extensionVersion":"1.0.0","message":"Loaded 14 molecules from the periodic table data","data":{"molecules":14}}
{"time":"2026-11-29T15:40:05.000Z","level":"warn","event":"log.rate-limited","source":"syntax","extensionId":"acme:chem-lab","code":"LOG_RATE_LIMITED","hint":"Over 100 log lines in 10 s. Log less often.","data":{"dropped":412}}
{"time":"2026-11-29T16:00:00.000Z","level":"error","event":"test.problem.failed","source":"cli","extensionId":"local:my-course","phase":"test","code":"TEST_SOLUTION_WRONG","message":"Reveal, then Check, returned incorrect","hint":"grade compares value > answer, should be value === answer","data":{"lesson":"04-slopes-of-parallel-lines","page":3,"block":"my-course:star-rating","file":"src/blocks/StarRating/StarRating.block.ts","line":31}}
{"time":"2026-11-29T16:00:01.000Z","level":"error","event":"cli.result","source":"cli","code":"TEST_FAILED","durationMs":22800,"data":{"ok":false,"passed":211,"failed":1}}
{"time":"2026-11-29T16:05:00.000Z","level":"error","event":"dev.build.failed","source":"cli","extensionId":"local:my-course","phase":"dev","code":"DEV_BUILD_FAILED","cause":{"name":"SyntaxError","message":"Unexpected token, expected \",\""},"hint":"Fix the syntax error. The last good build is still running.","data":{"file":"src/lessons/02-midpoint.ts","line":41,"column":7}}
```

That is 37 example lines, covering startup, install, packages, dependencies, rendering, blocks, commands, freezes, Safe Mode, conflicts, updates, rollbacks, storage, tabs, deprecation, leaks, author logs, rate limiting, tests and dev builds.

### 6.12 What changes from today's code

- `src/core/logger.ts`: keeps its public shape for core callers (`syntaxLog.info/warn/error`) as thin wrappers, but every entry becomes a `SyntaxEvent`, the ring grows to 5,000, IndexedDB persistence is added, and `event()` analytics routing is removed until telemetry is decided (Q2).
- `src/core/ErrorBoundary.tsx`: keep the component, replace its copy. Today it says "Isolated error in {scope}" and "Syntax caught this error inside its separation layer so the rest of the app stays intact." (lines 64 and 70), which explains plumbing instead of telling the person what to do. The raw error message is shown as the main content (line 72); it moves under "Details".
- `src/extensions/store.ts:8-38`: the `sessionStorage` boot counter becomes the `localStorage` boot journal with attribution.
- `src/extensions/diagnostics.ts`: its per-extension log (100 entries) and bug report are replaced by the event store and the report builder in 6.8 and 6.9.

---

## 7. Copy style guide

### 7.1 Tone
Calm, specific, kind, brief. Syntax owns problems ("Syntax couldn't"), never blames the person. Speak like a good teacher handing back a quiz: what happened, what it means, what to do next.

### 7.2 Structure
1. **Title: what happened**, naming the thing. Sentence case, under 60 characters, no final period. "Draw could not start".
2. **Body: why, if known, then what happens to their things, then what to do if the action is not obvious.** One or two short sentences, under 200 characters, ending with a period. Mention data whenever a person might fear for it: "Your progress is safe."
3. **Actions: verbs that say the result.** "Turn on again", "Install Draw", "Try again", "Back to Library". The primary action comes first. A cancel action says what it keeps: "Keep installed" rather than "Cancel" when that is clearer.
4. **Details: hidden by default.** Code, technical cause, stack. Labelled "Details".

### 7.3 Rules
- No em dashes or en dashes anywhere. Use a period, a comma, a colon or parentheses.
- Use contractions ("can't", "couldn't", "isn't"): they read as human.
- Digits for numbers ("2 times", "3 extensions"), units with a space ("12 MB", "4 s" in developer copy, "a few seconds" in learner copy).
- Name extensions by display name in learner copy, by id in developer copy.
- One idea per sentence. No exclamation marks in error copy.
- Never use the raw exception message as a title or body.
- Learner copy says "course", "tool" or "extension". Never "plugin", "mod", "package", "worker", "module", "runtime", "manifest" (allowed in developer copy and Details).
- Button labels are at most 3 words where possible.
- Ellipsis only in "Installing" style progress labels that are actually animating, and then via the UI, not in text.

### 7.4 Banned words and phrases
"Oops", "Uh oh", "Whoops", "Something went wrong" (on its own), "An error occurred", "Error:" as a prefix, "Fatal", "Invalid" (say what is wrong), "Illegal", "Abort", "Failed to" at the start of a title (say "Couldn't"), "Please" (except when asking a real favor), "Sorry" (state the fix instead), "Simply", "Just", "Easy", "Obviously", "User", "Unexpected error", "Unknown error", "separation layer", "sandbox", "worker".

### 7.5 Bad versus good

| Bad | Good |
|---|---|
| "Isolated error in ext:syntax:draw" / "Syntax caught this error inside its separation layer so the rest of the app stays intact." (today, `ErrorBoundary.tsx:64-70`) | "Draw could not show this page" / "It ran into a problem. Your progress is safe." [Try again] [Back to Library] |
| "Draw: TypeError: Cannot read properties of undefined (reading 'width')" (today's pattern, `AppHeader.tsx:243`) | "Could not run Clear drawing" / "Draw ran into a problem." [Inspect] |
| "Draw is taking a while..." [Stop worker] (today, `AppHeader.tsx:228`) | "Clear drawing is taking a while" [Stop waiting] |
| "Update rejected (Analytic Geometry kept running): migration error" (today, `ExtensionsPage.tsx:348`) | "Analytic Geometry 2.4.0 did not work, so Syntax kept 2.3.0" / "Your progress is safe." |
| "Oops! Something went wrong. Please try again later." | "Couldn't install Analytic Geometry" / "The download stopped. Nothing was changed." [Try again] |
| "Invalid package." | "This file isn't a working Syntax course" / "It looks damaged or incomplete. Try downloading it again." |
| "Error: QuotaExceededError" | "Syntax is out of storage space. New progress is kept until you close this tab." [Free up space] |
| "Safe Mode activated due to boot failure." | "Syntax started in Safe Mode" / "Syntax couldn't start the last 2 times, so it paused all extensions. Your courses and progress are safe." |
| CLI: "Error: validation failed" | CLI: "CHECK_PROPS_INVALID src/lessons/04.ts:22 Block my-course:star-rating got max: "5" (text). It needs a number. Fix: write max: 5 without quotes." |

### 7.6 Developer copy
Same structure, more precise: what (code and one line), where (file:line), why (the actual cause), fix (an instruction that an agent can follow literally). Hints start with a verb when they are instructions ("Change max to a number.").

---

## 8. Acceptance checks

All automated unless marked manual. These run in CI on every PR to `syntax` that touches `src/core`, `src/extensions`, `src/ui` or the catalogue.

1. **Catalogue is the source.** `tests/edge-cases/edge-cases.json` has one entry per row in section 4: `{ id, code, fixture, setup, trigger, expect: { surface, title, body, actions, data, event } }`. A meta test fails if any code in `messages.ts` has no entry, if any entry has no test run, or if this design's table and the JSON disagree in row count.
2. **Fault fixture extension.** `tests/fixtures/extensions/faulty/` is a real extension whose behavior is chosen by a test hook (`window.__syntaxTest.setFault('throwOnActivate')`, available only in test builds). Faults: `throwOnActivate`, `hangOnActivate`, `freezeOnActivate`, `throwInScreen`, `throwInSlot`, `throwInPatch`, `patchProtected`, `throwInCommand`, `slowCommand`, `freezeInCommand`, `rejectAsync`, `errorStorm`, `throwInListener`, `useDeprecatedApi`, `leakTimers`, `longTasks`, `throwInBlock`, `throwInGrade`, `badProps`, `missingAsset`, `throwInSummary`, `throwInMigrate`, `spamLog`, `duplicateContribution`, `shortcutConflict`. Plus `tests/fixtures/packages/make.mjs`, which generates broken packages (truncated zip, no manifest, bad manifest, missing entry, wrong Syntax range, `breaks` pair, missing dependency, version conflict trio).
3. **One Playwright test per row** (`tests/e2e/edge-cases.test.mjs`) that, for each JSON entry: sets up state, triggers the fault, asserts the exact title and body text from `messages.ts` with variables filled, asserts the action buttons and their labels, clicks the primary action and asserts the result, reads IndexedDB to assert the data expectation (for example progress records unchanged byte for byte), and asserts the log store contains the event with the required fields via `window.__syntaxTest.logs()`.
4. **Freeze and crash rows.** Freeze: the fixture runs an endless loop; the test closes the page after 3 s and opens a new page in the same context, then asserts the toast and the turned off state. Tab crash (row 52): Chromium `page.goto('chrome://crash')` in a second tab of the same context, then reopen (unverified that Playwright allows this navigation; fallback: kill the page via CDP `Page.crash`).
5. **Storage rows.** Quota: Chromium CDP `Storage.overrideQuotaForOrigin` to a small quota. Blocked: Firefox with `dom.indexedDB.enabled=false`. Evicted: delete the IndexedDB databases while keeping the mocked account list. Upgrade blocked: hold an old connection open in a second page.
6. **Network rows.** `context.setOffline(true)` and route interception for 404, CORS failure, HTML response and stalled downloads.
7. **Tab rows.** Two pages in one context; assert BroadcastChannel driven UI within 1 s, and the Web Lock serialization by starting two installs together.
8. **Schema check on every run.** A zod schema of `SyntaxEvent` validates every event emitted during the whole e2e run; unknown event names, missing `code` on warn and above, missing `hint` on error and above, nested `data`, or strings over limits fail the run.
9. **Privacy check.** The e2e run types a known marker string into answers, notes and settings (`ZZ-PRIVATE-7731`), then asserts the marker appears in no event, no crash report and no bug report.
10. **Copy lint** (`npm run lint:copy`, also part of `npm run build`): scans `messages.ts`, CLI strings and docs for U+2014 and U+2013, banned words (7.4), titles over 60 characters or ending with a period, bodies over 200 characters or not ending with a period, and learner copy containing developer words.
11. **Message and event pairing.** A unit test renders every catalogue entry through the toast, inline and dialog components and asserts one log event per message.
12. **CLI.** Snapshot tests of human output for every CLI code (rows 100 to 114); JSON output validated against the `SyntaxEvent` schema; exit codes asserted (0, 1, 2, 3); `--json` stdout contains nothing but JSON lines.
13. **Noise budget.** A scripted 10 minute learner session (install, 3 lessons, wrong answers, update, uninstall, reinstall) must produce at most 60 info and above events and zero warn or error. A failure session with an error storm must store at most 30 events thanks to folding.
14. **Timing budgets.** Measured in the e2e run on CI hardware: toast within 300 ms of an injected error; Safe Mode screen within 2 s of start; Library renders with a broken course in under 1 s.
15. **Manual (per release):** real Safari eviction behavior, mobile toast placement, screen reader announcement of toasts and banners (Sonner uses an `aria-live` region; verify), and a read through of every catalogue message by the owner.

---

## 9. Rejected alternatives

| Choice | Rejected alternative | Why |
|---|---|---|
| One message catalogue | Messages written at each call site (today) | Drifts, cannot be linted or tested, and today produces raw exception text in toasts. |
| Readable error codes | Opaque numeric codes | Agents and people understand `DEP_MISSING` without a lookup; numbers need docs to mean anything. |
| Local only logs | Sending logs to a service by default | Not needed for the alpha, adds privacy work. Copyable reports cover support. |
| Boot journal in `localStorage` | `sessionStorage` counter (today) | Forgets on tab close, cannot name the extension, and needs 3 crashes before helping. |
| Targeted turn off first, Safe Mode only when unattributed | Safe Mode on any boot failure | Safe Mode pauses everything. If Syntax knows the culprit, turning off one extension is less disruptive. |
| Course page failure stays inline, extension stays on | Auto turn off on any render error | Turning off protects others. A course failing on its own page harms nobody else, and turning it off would surprise the learner. |
| Not logging content at all | Logging then scrubbing | Scrubbing is never complete. Not logging is simple and safe. |
| Folding repeats | Sampling | Sampling loses rare events; folding keeps every distinct event and a count. |
| Message only `ctx.log` | Named events for extensions | YAGNI. A message plus `data` is enough; host events carry the structure. |
| Developer log hidden unless Developer mode or a recent problem | Always visible | Keeps the learner UI clean (the owner disliked dev forms shown to students), yet reachable when it matters. |

---

## 10. Owner questions

1. **Course page crash:** should a course that crashes on its own page stay on (my recommendation, it only harms itself) or be turned off like a tool?
2. **Crash reports to authors:** later, should people be able to opt in to sending crash reports to Syntax or the extension author? Default in this design is local only.
3. **Progress sync:** browsers (mainly Safari) can clear local data. Should a small progress summary sync through the account so eviction does not lose progress? Today it is local only by your decision.
4. **File and link install warning:** keep the one sentence "This file did not come from Community Hub. It can change anything in Syntax, so install files only from people you trust."? It is not security, just honesty. Delete it if you prefer zero friction.
5. **Update toast:** one quiet toast per batch after leaving a lesson, or no toast at all (card label only)?

---

## 11. Alignment and conflicts with designs 01 to 07

At the time of writing, no sibling design files existed in `designs/` (only `07-shots/` screenshots, which I used for the Library and course page references). Section 1 lists every assumption to check. When sibling designs land, the items most likely to need alignment are:

- 01 runtime: per-extension URL prefix for attribution, boot journal write points, activation order and timeouts (10 s warn, 60 s stop).
- 02 API: `ctx.log` signature, protected core list for `PROTECTED_CORE`, deprecation shim emitting `api.deprecated.used`.
- 03 reliability: thresholds (error storm 20 in 10 s, repeat failure window 60 s), rollback triggers (start, migrate, first session render), snapshot and quarantine stores.
- 04 content and blocks: stable lesson ids for progress, block contract names (`grade`, `solution`, `describe`), skip semantics.
- 05 tooling: command names, `--json` and exit codes, `.syntax/logs/` location, `create` flags.
- 07 product UI: where the Extensions manager lives, the Log tab placement, banner versus toast components, mobile toast position.
