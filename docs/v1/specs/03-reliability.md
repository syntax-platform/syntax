> Detailed design spec. Where this file and docs/v1/DECISIONS.md differ, DECISIONS.md wins.

# 03. Reliability, recovery and diagnostics

Design lead: reliability, recovery and diagnostics. Status: proposal for owner and critic review.
Scope: how Syntax notices that an extension failed, decides who caused it, responds, keeps every byte of learner progress safe through installs, updates, rollbacks and multiple tabs, checks compatibility, and turns all of that into diagnostics that a person, an author and a small AI model can read and act on. Also the test kit that keeps extensions and Syntax itself from regressing.

Trade-offs are ranked functionality, then reliability, then simplicity, then extensibility (BRIEF section 0). Extensions run in the same page with full code access; nothing here is a security measure.

Builds on: 01 runtime (attribution, boot sentinel, `RuntimeHooks`, install records), 02 API (zones, `invokeExtension`, layers, health probe, failure ledger), 08 experience (states, edge case catalogue rows 1 to 114, `SyntaxEvent`, message catalogue, crash report, copy rules). Where I change something in those designs, section 13 says so and why.

---

## 0. Decisions at a glance

1. **One policy table decides every response.** Every failure becomes an `Incident` (kind, extension, build, attribution). A pure function `decide(incident, health)` in `reliability/policy.ts` returns one of five responses: `none`, `inline`, `stop`, `rollback`, `safe-mode`. The table is short enough to print (section 4) and is unit tested row by row.
2. **Automatic action only on certain attribution.** Syntax turns an extension off by itself only when it knows: the error came from an extension-owned boundary, from a host call into the extension, from a stack frame under the extension's blob URLs, or from a journal step that bracketed the exact call that never returned. "Likely" attribution is logged and shown, never acted on.
3. **Per-session boot journal with Web Locks.** Each page load writes only its own tiny `localStorage` key and holds a Web Lock for its lifetime. On the next start, a session whose key says "not closed" and whose lock is free is dead. If its key names a step in progress (activate, command, screen mount, grade, migrate), that extension is pinned and turned off. This fixes the race and the multi-tab false positives that a single shared journal (08 section 6.4, 01 section 10.4) would have, without heartbeats.
4. **Safe Mode only for true startup failure.** Two consecutive normal starts that die before they are stable, with no step to blame, start the next load in Safe Mode. A death while the tab is hidden (mobile discards) never counts. A death long after startup is a session crash (toast only), never Safe Mode.
5. **Same build is never retried automatically.** Health is keyed by `buildHash` (host-computed content hash). A person can always turn an extension on again; the second automatic stop of the same build drops the "Turn on again" button and the switch asks once. A new build (update) is tried once automatically.
6. **Updates run on probation.** An update keeps the previous revision's files, snapshots extension data only when the data version changes, runs numbered migrations atomically, and stays on probation until its first clean session. Any stop-worthy incident during probation becomes a rollback instead. Learner progress is host-owned and monotonic, so it is never part of a snapshot and never rolled back.
7. **Garbage collection instead of staging markers.** Files are written under a fresh revision; a revision is live only when an install record points to it. Anything a crash leaves behind is unreachable and deleted at the next start. One rule makes install, update, uninstall and interrupted operations safe.
8. **Multi-tab safety from two primitives.** A Web Lock `syntax.packages` serializes package writes; a shared Web Lock `syntax.ext.<id>` held by every tab running an extension makes migrations and data restores wait until no other tab runs the old code. A `BroadcastChannel` only nudges tabs to re-read IndexedDB, which stays the single source of truth.
9. **Diagnostics are a product with three faces.** The per-extension developer log and crash report (08), a machine-readable diagnostics snapshot (`window.__syntax.diagnostics()`, schema `syntax.diagnostics/1`) whose `problems[]` are ordered with literal fix hints, and `syntax doctor` in the CLI, which runs environment, project and live in-browser checks with the same codes.
10. **One code registry, readable codes.** Earlier designs used numeric codes. This design maps them into the single readable catalogue in `src/core/messages.ts` (section 9.3).
11. **One test kit.** `@syntax/test` holds the host contract suite every extension passes, the generic block and lesson runner (04's tiers, 05's steps, the owner's matrix: empty check, reveal then check, keyboard, light and dark, mobile), and the fault fixtures Syntax uses for its own regression suite. Syntax CI runs the contract suite against every official extension on every pull request, which is how "extensions keep working across Syntax updates" becomes a gate instead of a hope.

---

## 1. What the person sees (experience first)

08 section 3 already scripts the learner, author and failure journeys. This design implements them. Flows that are new or changed here:

**R-J1. Turning on a build that already stopped twice.** Card reads "Stopped after a problem". The switch opens a dialog: title "Turn on Draw again?", body "This version stopped 2 times. It may stop again and turn itself off.", buttons "Turn on anyway" and "Keep off". If Syntax was updated since Draw stopped, the card adds one line: "Syntax was updated since Draw stopped. Turning it on again may work now."

**R-J2. An update while another tab runs the course.** Tab A downloads Analytic Geometry 2.4.0. Tab B has the course open. Tab A's card reads "Update ready. It installs when other Syntax tabs close or reload." Tab B shows the existing strip "A newer version of Analytic Geometry is ready." with "Reload" (08 row 96). When tab B reloads or closes, tab A applies the update within 1 s. Nobody is interrupted.

**R-J3. A freeze inside a course screen.** The learner opens lesson 3; the lesson's custom page runs an endless loop while mounting. The browser offers to close the page. The learner reopens Syntax: the toast "Analytic Geometry was turned off" / "Syntax stopped responding while Analytic Geometry was opening a page, so Syntax started without it." with "Inspect" and "Turn on again". The URL still points at the lesson; the course area shows the stopped card instead of mounting the page again, so the freeze does not repeat.

**R-J4. Finding a problem extension (after Safe Mode).** On the Safe Mode screen, "Find the problem" starts a guided search: "Syntax will restart a few times with some extensions on. If Syntax stops responding, reload the page." Syntax turns on half, restarts, and judges each start by itself (the journal knows whether the start survived). After at most `ceil(log2(n)) + 1` restarts: "Draw caused the problem. It stays off. Everything else is back on." with "Inspect". Settings > Diagnostics offers the same search for problems Syntax cannot detect, where the person answers "Works now" or "Still broken" each round (VS Code's model).

**R-J5. An agent debugging its course.** The agent runs `npx syntax dev --json`; a block throws. The stream carries one `block.render.failed` event with `code`, `cause.stack` source-mapped to `src/blocks/Ratio/Ratio.tsx:41`, and `hint`. The agent runs `npx syntax doctor --json`; the first item in `problems` is the same incident with the hint as an instruction. It fixes the file; `syntax dev` reloads and prints `test 03:2 ratio passed`.

---

## 2. What the current code does (evaluated)

| Area | Current behavior (file:line) | Verdict |
|---|---|---|
| Global errors | `initGlobalErrorCapture` logs `window` errors and `unhandledrejection` as anonymous `syntaxLog.error('window' / 'promise', ...)` (`src/core/logger.ts:131-148`). No owner, no code, no counter. | Replace with `reliability/capture.ts`. |
| Boot guard (PlugOS manager) | `sessionStorage` counter, threshold 3 (`src/extensions/store.ts:8-38`). Cleared the moment Safe Mode is chosen (`manager.ts:721`) and in `finally` after activation settles (`manager.ts:749-752`). | Lost when a frozen tab is closed (the usual escape), names nobody, and resets on Safe Mode, so a learner must freeze 3 more times per cycle. Replace. |
| Activation timeout (v2) | Aborts at 10 s and treats slow as failure (`native/runtime.ts:436-438`). Cannot stop a synchronous loop. | Slow is not broken. Use 08's 10 s warn, 60 s stop. |
| Startup sentinel (v3) | Revision key in `sessionStorage` around each activation; quarantines the mod that was starting when the page died (`mods/host.tsx` `bootMods`, around `startupKey`). | Right idea (01 and 02 agree). Wrong store, and it covers only startup, not commands, screens or grading. Generalize into the journal. |
| Render failures (v3) | Every slot boundary calls `reportModFailure`, which quarantines the whole mod (`mods/host.tsx`, `renderSlotEntry` and `reportModFailure`). | Too aggressive for a mod's own screen, silent (no toast). Replace with the policy table. |
| Command failures (v3) | Any throw quarantines the mod and rethrows (`mods/host.tsx`, `runModCommand`). | One bad button disables a course mid-lesson (02 agrees). Replace. |
| Cleanup (v3) | Reverse-order disposal, each failure logged (`mods/activation.ts:50-61, 136-149`). | Keep (01 generalizes it into `Scope`). Failures must become structured `extension.cleanup.failed` events. |
| Install (v3) | `stageAssets`, then activate, then `putInstall` with revision compare-and-swap; previous assets deleted in the same transaction (`mods/repository.ts:77-93`); staged assets discarded on failure (`host.tsx` `installMod`). | Activate-before-commit and compare-and-swap are right. A crash between staging and commit leaves orphan assets forever (no GC), and deleting the previous revision at commit makes rollback impossible. |
| Extension data (v3) | `modData` key-value rows, last write wins, no data version, no migration, progress written by the mod (`mods/repository.ts`, `modData`; `activation.ts` `progress.set`). | No migrations, progress is trusted from the mod. Replace with 02's host-computed progress plus section 6. |
| Multi-tab | v3 mods: no `BroadcastChannel`, no Web Locks anywhere in `src/` (only `documents.ts:573` and `native/devHost.ts:178` use channels). | Two tabs can install or migrate at the same time. Add section 6.6. |
| Diagnostics | Per-extension ring of 100 free-text entries, manual resource counters, bug report with URL and user agent (`src/extensions/diagnostics.ts`). | No codes, no attribution, too small. 08 replaces it with `SyntaxEvent`; this design adds the snapshot and doctor. |
| Error boundary | `SyntaxErrorBoundary` shows "Isolated error in {scope}" and the raw message (`src/core/ErrorBoundary.tsx`). | Keep the component, replace copy (08 section 6.12), add owner context (01 `ExtensionBoundary`). |

What we lose by leaving workers: PlugOS ran extension code in workers, so an infinite loop could not freeze the page. The owner chose same-thread full access for functionality. This design accepts that a synchronous loop freezes the tab and makes sure it happens at most once per build.

---

## 3. Failure attribution, in-thread

### 3.1 Sources of attribution

Each incident carries `attribution.via` and `attribution.confidence`.

| `via` | How the owner is known | Confidence |
|---|---|---|
| `boundary` | The nearest `ExtensionBoundary` (01) or layer boundary (02) around the failing React subtree carries an owner in context. Covers render, lifecycle and effects. | certain |
| `invoke` | The host called the extension through `invokeExtension(owner, ...)` (02's `invokeExtension`), and the call threw or rejected. Covers activate, deactivate, commands, hooks, listeners, predicates, services, grade, migrations, summary providers. | certain |
| `stack` | `ownerOfError(error)` (01 `runtime/attribution.ts`) finds the topmost frame whose URL is a blob or dev URL owned by an extension. Covers window `error` events, `unhandledrejection`, timers, the extension's own DOM event handlers, monkey patches. | certain |
| `journal` | A dead session's journal key names a step in progress (section 5). The step brackets exactly one host call into one extension. | certain for the step |
| `screen` | The dead session was showing an extension screen, but no step was in progress. | likely |
| `none` | No frame, no boundary, no step. | none |

Rules:
- Topmost owned frame wins. When core calls extension A, which calls extension B's service, which throws, B is blamed: B's frame is above A's.
- An error from a host library (`@syntax/ui`) with only host frames, thrown while rendering inside A's boundary, is A's (via `boundary`). The report adds the React component stack so the author sees which host component got bad props.
- Non-`Error` rejections (`reject('oops')`) have no stack: `none`, logged as `extension.error.uncaught` only if a journal step or boundary applies.
- React 18 in development rethrows errors that a boundary already caught to `window` `error`. `capture.ts` keeps a `WeakSet` of errors seen by boundaries and ignores the duplicate, so dev counts match production.
- Dev code is fetched and turned into blob URLs (01 section 9.2), so errors from dev builds are same-origin and never collapse to "Script error.". Direct dev-server URLs are allowed only for media.

### 3.2 Coverage by failure site

| Site | Caught by | Attribution | Notes |
|---|---|---|---|
| Render, effects, lifecycle | `ExtensionBoundary` or layer boundary | boundary | React docs: boundaries do not catch event handlers, async code, or errors in the boundary itself ([legacy React docs](https://legacy.reactjs.org/docs/error-boundaries.html)). Boundaries are DOM-less (02 section 3.3), so layout is unchanged. |
| `Maximum update depth exceeded` (render loop) | Same boundary (React throws) | boundary | Detectable, not a freeze. |
| Extension DOM event handlers, timers, `requestAnimationFrame` | window `error` | stack | Also counted for storms. |
| Promises without a catch | `unhandledrejection` | stack | |
| Host to extension calls | `invokeExtension` try/catch (sync and async) | invoke | Returns 02's documented fallback (section 4.3 of 02). |
| `activate` evaluation and run | loader and activation (01 section 7.3) | invoke | 10 s slow, 60 s stop. |
| Patches (`wrap`, `props`, `replace`) | Layer boundary per patch | boundary | Falls back to the next inner layer or the core component (02 section 4.3). |
| Global monkey patches (`window.fetch`, prototypes) | Errors leave a frame inside the patch | stack | Section 3.4 records who replaced what. |
| CSS that hides core UI | 02 health probe | probe | Global CSS first, then most recent activation. |
| Synchronous infinite loop | Nothing can interrupt it | journal on next start | Section 3.3. |

### 3.3 Hangs and infinite loops: what is detectable

Same-thread JavaScript cannot be interrupted. Detection therefore happens either while the page still responds (slow but finite) or after the page dies (journal).

| Hang | Detectable | How | Response |
|---|---|---|---|
| `activate` promise never settles | Yes, live | Timer | 10 s: toast "Draw is taking a long time to start" (Keep waiting, Turn off). 60 s: stop, `EXT_START_TIMEOUT`. Dependents wait; independents proceed (01 section 7.3). |
| Command promise never settles | Yes, live | Timer | 4 s: "Clear drawing is taking a while" (Stop waiting). Never stops the extension. |
| Sync loop in `activate`, `deactivate`, a command, `grade`, a migration, or while an extension screen mounts | After death | Journal step | Next start: stop (or rollback on probation), `EXT_START_FROZE` or `EXT_FROZE` with `data.step`. |
| Sync loop in an extension's own click handler or timer | After death, likely only | Journal `screen` | Session crash toast; second time in the same extension offers "Turn off" (08 rows 52, 53). |
| Out of memory tab crash | After death | Journal | As above. |
| Long but finite work (jank) | Yes, live | `invokeExtension` timing (all browsers) and Long Animation Frames (Chromium) | Details line "Draw may be slowing Syntax down." (`EXT_JANK`). Never automatic action: slow devices would cause false stops. |
| Freeze while the tab is hidden | No | | Ignored. Browsers throttle and discard hidden tabs. |

Why Long Animation Frames and not Long Tasks: the Long Tasks API reports tasks of 50 ms or more but attributes them only to a frame container (`TaskAttributionTiming.containerType` is `iframe`, `embed`, `object` or `window`), so every same-page extension looks like `window` ([W3C Long Tasks](https://w3c.github.io/longtasks/), [MDN TaskAttributionTiming](https://developer.mozilla.org/en-US/docs/Web/API/TaskAttributionTiming)). Long Animation Frames entries carry `scripts[]` of `PerformanceScriptTiming` with `sourceURL`, `invoker` and `duration` ([MDN PerformanceScriptTiming](https://developer.mozilla.org/en-US/docs/Web/API/PerformanceScriptTiming), [W3C LoAF](https://www.w3.org/TR/long-animation-frames/)), so `ownerOfUrl(sourceURL)` names the extension. MDN marks these fields experimental and support is Chromium only; whether `sourceURL` reports the blob URL of a module script is **unverified** and is acceptance test R27. Where LoAF is missing, `invokeExtension` timing still covers every host-invoked call.

Watchdog worker: rejected (section 12). It could notice that the main thread stopped answering, but it cannot stop the loop, cannot show UI, and the journal already names the step.

### 3.4 Global changes (host-computed facts)

Extensions may replace globals. That is functionality, not a bug, but it is the classic cause of cross-extension breakage, so Syntax records it as a fact and cleans up when it can.

- `reliability/globals.ts` keeps a fixed watch list of about 60 references, captured before any extension runs: `window.fetch`, `XMLHttpRequest.prototype.open`, `history.pushState`, `history.replaceState`, `EventTarget.prototype.addEventListener`, `Element.prototype.attachShadow`, `Node.prototype.appendChild`, `Array.prototype` and `Object.prototype` own methods, `console.*`, `setTimeout`, `setInterval`, `requestAnimationFrame`, `localStorage` methods, `JSON.parse`, `JSON.stringify`, `Promise.prototype.then`.
- Activation is serial (01 section 10.1 step 7), so after each `activate` settles the host compares identities. Any change is attributed to that extension and logged once: `extension.global.changed` (info, `EXT_GLOBAL_CHANGED`) with the hint "Draw replaced window.fetch. Syntax will put the original back when Draw turns off." It appears in 02's compatibility report under "Changes".
- After `onReady` and at each disable the list is compared again. Changes not explained by an activation are logged with `owner: unknown`.
- On disable, if the global still holds exactly the value the extension installed, Syntax restores the original. If something else replaced it in between, Syntax leaves it and logs `EXT_GLOBAL_RESTORE_SKIPPED`.
- Cost: about 60 identity comparisons per activation. No proxies, no wrapping, so no behavior change in production.

### 3.5 Interfaces

```ts
// src/extensions/reliability/types.ts
export type IncidentKind =
  | 'evaluate-threw' | 'activate-threw' | 'activate-timeout'
  | 'render-own'      // screen, block, custom page, own panel
  | 'render-shared'   // slot entry in a core surface, Home replacement, core patch layer
  | 'patch-threw' | 'hook-threw' | 'listener-threw' | 'predicate-threw'
  | 'command-threw' | 'service-threw' | 'grade-threw' | 'summary-threw'
  | 'uncaught' | 'rejection'
  | 'froze'           // journal step in a dead session
  | 'session-crashed' // dead session, extension screen open, no step
  | 'migrate-threw' | 'probe-failed' | 'storm'

export interface Attribution {
  extensionId: string
  revision: string
  buildHash: string
  via: 'boundary' | 'invoke' | 'stack' | 'journal' | 'screen' | 'probe' | 'none'
  confidence: 'certain' | 'likely' | 'none'
}

export interface Incident {
  id: string                       // "inc_7f3k2"
  kind: IncidentKind
  at: number
  attribution: Attribution
  error?: SerializedError          // name, message (500 chars), stack (30 frames), componentStack?
  target?: string                  // "header.actions", "syntax.draw:clear", "lesson/midpoint/4"
  step?: JournalStep               // for froze
}

// src/extensions/reliability/invoke.ts
export function invokeExtension<T>(
  owner: Attribution, kind: IncidentKind, target: string,
  fn: () => T, fallback: T, opts?: { journal?: JournalStepKind; slowMs?: number },
): T
export function invokeExtensionAsync<T>(
  owner: Attribution, kind: IncidentKind, target: string,
  fn: () => Promise<T>, fallback: T, opts?: { journal?: JournalStepKind; slowMs?: number; timeoutMs?: number },
): Promise<T>
```

`invokeExtension` measures `performance.now()` around the call (jank), writes the journal step when `opts.journal` is set, catches, attributes, reports the incident, and returns `fallback`. Hooks and listeners do not set journal steps: they can run many times per second and the write would cost more than it saves.

---

## 4. Response

### 4.1 The policy table

`decide(incident, health, context)` in `reliability/policy.ts`. Pure; unit tested with one test per row. `context` holds `onProbation`, `mode`, and the storm counter.

| Incident kind | Normal response | On probation (after update) | User sees (08 row) |
|---|---|---|---|
| `evaluate-threw`, `activate-threw` | `stop` | `rollback` | Toast "Draw could not start" (29) / rollback toast (71) |
| `activate-timeout` (60 s) | `stop` | `rollback` | Toast (32) |
| `render-own` | `inline` | `rollback` | Inline card (38, 57) |
| `render-shared`, `patch-threw` | `stop` | `rollback` | Toast "Draw was turned off" (39, 40) |
| `hook-threw`, `listener-threw`, `predicate-threw` | `none` (fallback applied, counted) | `none` | Nothing (47) |
| `command-threw` | `none` + command toast | `none` | Toast "Could not run Clear drawing" (42) |
| `service-threw` | `none` (rethrown to caller, counted) | `none` | Caller decides |
| `grade-threw` | `inline` | `rollback` | Footer "We couldn't check this answer." (58) |
| `summary-threw` | `none` (cached summary kept) | `none` | Nothing (66) |
| `uncaught`, `rejection` (certain) | `none` (counted, card dot) | `none` | Dev log, card dot (45) |
| `froze` (journal step) | `stop` | `rollback` | Toast at next start (33, 44) |
| `session-crashed` | `none` + toast; 2nd consecutive for the same extension: toast offers Turn off | `rollback` | Toast (52, 53) |
| `migrate-threw` | `rollback` | `rollback` | Rollback toast (72) |
| `probe-failed` | `stop` (global CSS first, 02 section 3.4) | `rollback` | Toast `CORE_UI_HIDDEN` |
| `storm` (20 certain incidents in 10 s) | `stop` | `rollback` | Toast "It kept running into problems." (46) |
| any kind, `confidence` not `certain` | `none` (logged) | `none` | Dev log only |
| unattributed early death, twice | `safe-mode` | `safe-mode` | Safe Mode screen (34, 35) |

Why `render-own` stays inline: a course page that fails harms only itself (08 Q1). Why freezes stop even for a course: a freeze takes all of Syntax down, so it is a shared-surface failure by definition.

### 4.2 Extension health (persisted)

```ts
// stored inside the install record (01 section 8.1), IndexedDB, per device
export interface ExtensionHealth {
  stopped?: {
    code: ErrorCode
    at: number
    buildHash: string
    syntaxVersion: string            // Syntax version when it stopped
    reportId: string                 // crash report id
    count: number                    // automatic stops of this buildHash
  }
  probation?: Probation              // section 6.3
  skippedVersions: string[]          // rolled back, never offered again automatically
  recent: { code: ErrorCode; at: number; buildHash: string }[]   // last 10, for the card
}
```

State machine (per extension, per device):

```
                 automatic stop (policy)
   ok  ------------------------------------------->  stopped(count=n)
   ^                                                    |   |   |
   |  person: Turn on again (count<2: immediate;        |   |   | update to a new buildHash:
   |          count>=2: confirm dialog R-J1)            |   |   | tried once automatically
   +----------------------------------------------------+   |   | (works: ok, toast 08 row 78;
   |                                                        |   |  fails: stopped(count=1) on new build)
   |  uninstall (health dropped with the record)            |   |
   +--------------------------------------------------------+   |
   ok <---------------------------------------------------------+
```

- `count` increments only when the same `buildHash` stops again. The toast for `count >= 2` uses the message's `repeat` copy (section 9.2): no "Turn on again" button.
- Health never clears itself on a timer, after a reload, or after a Syntax update. The card hint in R-J1 tells the person a Syntax update happened.
- Health is per device and shared by tabs. A tab that is running the extension when another tab stops it keeps running (no surprise switch-off); it updates the card and applies the stop at its next start.

### 4.3 Visible state (one derivation)

08 defines seven visible states; 01 defines the runtime status. One pure function connects them:

```ts
// src/extensions/reliability/visibleState.ts
export function visibleState(input: {
  record: InstallRecord; status: ExtensionStatus; mode: 'normal' | 'safe'; updating: boolean
}): 'on' | 'starting' | 'off' | 'stopped' | 'needs' | 'paused' | 'updating' {
  if (input.mode === 'safe') return 'paused'
  if (input.updating) return 'updating'
  if (!input.record.enabled) return 'off'
  if (input.record.health.stopped) return 'stopped'
  if (input.status.state === 'blocked') return 'needs'
  if (input.status.state === 'failed') return 'stopped'
  if (input.status.state === 'active') return 'on'
  return 'starting'   // waiting, loading, activating; UI shows the label after 600 ms
}
```

### 4.4 Toasts (Sonner)

One presenter, `reliability/present.ts`, turns a response into UI. Nothing else calls `toast()` for failures.

- Position top-right on desktop, top-center on phones (08). Auto turn-off toasts persist until dismissed; command toasts last 10 s and pause on hover.
- Toast id `ext-incident:<extensionId>` (pattern from `src/extensions/native/devHost.ts:94`), so one incident updates one toast instead of stacking. At most 3 failure toasts on screen; extra incidents go to the Extensions manager badge.
- Actions: "Inspect" opens the extension detail Log tab scrolled to the incident event (08 section 6.5). "Turn on again" calls `runtime.enable(id)` through the health transition above.
- No toast while the person is answering a question for an extension that is not the one on screen; the incident waits until they leave the lesson (same rule as 08 L8 update toasts). Stops of the course on screen show immediately.

### 4.5 Crash reports

08 section 6.8 defines the format (Minecraft and Forge style: what happened, responsible extension with confidence, error, recent events, extension list, system). Forge crash reports list suspected mods with name, id, version and an issue tracker URL, and can also say the suspects are "NONE" ([example threads on the Forge forums](https://forums.minecraftforge.net/topic/86160-crash-report-doesnt-identify-culprit-mod)); 08's "Unknown, Confidence: none" mirrors that honestly. This design adds two sections, both host-computed:

```
Why Syntax thinks so
  The error came from Draw's own code (stack frame ext:syntax.draw@3.1.0/main.js:418).
  Draw 3.1.0 stopped 2 times on this build.
  Draw last worked on Syntax 1.0.2. This is Syntax 1.0.3.

Changes Draw made to Syntax
  Replaced window.fetch
  Header: 1 button. Lesson toolbar: 1 item. Patch: lesson.footer (wrap)
```

A report is generated for every `stop`, `rollback`, `safe-mode`, `session-crashed` and `CORE_BOOT_FAILED`, stored in `syntax-diagnostics/crashes` (08 section 6.4), and linked from the incident event by `data.reportId`.

### 4.6 Automatic Safe Mode and recovery

Decided before any extension code runs (01 section 10.1 step 3, 02 section 3.3 item 7), by `decideStart()` in section 5.3. Safe Mode loads zero extension modules and zero extension CSS. The screen is 08 F10.

- Leaving Safe Mode ("Turn extensions back on") writes `exitSafeMode: true` into the current session's journal key, which ends the failure streak. Suspects stay off.
- A reload without pressing anything stays in Safe Mode, because the streak is still there. Safe Mode never silently ends.
- `?safeMode=1` (existing parameter, `src/extensions/store.ts:78`) and `#/recovery` force it manually; `?safe` is accepted as an alias (01 uses it). Manual Safe Mode does not touch the streak.
- If the last start was itself Safe Mode and died before stable, the next load shows the static recovery page (08 row 36). An inline script in `index.html` (about 40 lines, no imports) reads the journal keys and also listens for the main module failing to load (a stale chunk after a deploy is the likeliest real case). It renders plain HTML with "Reload", "Start without extensions" (`?safeMode=1`), "Copy details" and "Reset Syntax settings on this device".

### 4.7 Finding the culprit (bisect)

VS Code's extension bisect is "just like git-bisect, but for VS Code extensions": it disables half, restarts, and asks "Good now" or "This is bad" until one extension remains ([VS Code blog](https://code.visualstudio.com/blogs/2021/02/16/extension-bisect)). Syntax has an advantage: for startup failures the journal already knows whether a start survived, so no question is needed.

```ts
// src/extensions/reliability/bisect.ts, state in localStorage "syntax.bisect.v1"
interface BisectState {
  mode: 'automatic' | 'asked'
  candidates: string[]        // extension ids still suspected
  testing: string[]           // the half that is on in this round
  rounds: number
}
```

- Automatic (from Safe Mode): a round passes when the session reaches `stable`; it fails when the session dies before `stable`. Embedded extensions move with their course; a dependency is always on when a dependent is tested.
- Asked (Settings > Diagnostics, "Find a problem extension"): a sealed banner asks "Is the problem still there?" with "Works now" and "Still broken". "Stop" ends the search and restores the previous switches.
- Ends with one suspect turned off (`stop`, `code: BISECT_FOUND`) and everything else restored. Milestone R3, because manual switches in Safe Mode already work.

---

## 5. The boot journal

### 5.1 Why per-session keys and locks

08 and 01 both proposed one `localStorage` record. Two problems: tabs race on read-modify-write of one key, and a second open tab looks exactly like a dead start. Fix with two browser primitives:

- **Per-session key.** Each page load writes only `syntax.boot.v1:<sessionId>`. No other tab ever writes it, so there is no race. Keys are enumerated at start; all but the newest 10 are deleted.
- **Session lock.** Each page load holds `navigator.locks.request('syntax.session.<sessionId>', () => new Promise(() => {}))` for its lifetime. The browser releases it when the page closes, crashes or is killed. At the next start `navigator.locks.query()` lists held locks: an unfinished session whose lock is free is dead; one whose lock is held is another open tab and is left alone. Web Locks are available in all target browsers (Chrome 69, Firefox 96, Safari 15.4, from memory, unverified for this design; test R5 runs in all three).
- **Fallback.** If Web Locks are missing, an unfinished session is treated as dead (08's original behavior). If `localStorage` throws, the journal falls back to memory (08 row 84) and automatic attribution of freezes is unavailable for that session.

Heartbeats were considered and rejected: browsers throttle timers in hidden tabs to about once a minute, so a heartbeat cannot tell "hidden" from "frozen" without long delays.

### 5.2 Record and write points

```ts
// src/extensions/reliability/journal.ts
export type JournalStepKind = 'activate' | 'deactivate' | 'migrate' | 'command' | 'render' | 'grade'

export interface JournalStep {
  kind: JournalStepKind
  extensionId: string
  version: string
  buildHash: string
  detail?: string                 // command id, route pattern, block id; never content
  at: number
}

export interface SessionEntry {
  v: 1
  id: string                      // "s_k3x9a2"
  startedAt: number
  syntaxVersion: string           // "1.0.0-beta.12+5ea7bed"
  mode: 'normal' | 'safe'
  phase: 'booting' | 'ready' | 'stable' | 'closed'
  hidden: boolean                 // last visibility state
  step?: JournalStep              // set while a bracketed call runs
  screen?: { extensionId: string; route: string }   // extension screen currently shown
  exitSafeMode?: true
  turnedOff?: string[]            // extensions this session stopped from journal evidence
}

export const journal: {
  begin(mode: 'normal' | 'safe'): SessionEntry
  phase(next: 'ready' | 'stable' | 'closed'): void
  step<T>(step: Omit<JournalStep, 'at'>, run: () => T): T          // sync bracket
  stepAsync<T>(step: Omit<JournalStep, 'at'>, run: () => Promise<T>): Promise<T>
  screen(value: SessionEntry['screen'] | undefined): void
  previous(): SessionEntry[]                                         // other sessions, newest first
}
```

Write points (each one `localStorage.setItem` of under 1 KB, synchronous):

| When | Write |
|---|---|
| Page start, before the shell renders | `begin`, phase `booting` |
| Before and after each `activate`, `deactivate`, migration | `step` set and cleared |
| Before and after each command run, each `grade` call | `step` set and cleared |
| `ExtensionBoundary` of a screen: before first render, cleared in the first `useLayoutEffect` after commit | `step` kind `render` |
| Route enters or leaves an extension screen | `screen` |
| Shell painted and every activation settled or marked slow | phase `ready` |
| 10 s after `ready` with no unattributed fatal error | phase `stable` |
| `visibilitychange` | `hidden` |
| `pagehide` | phase `closed` |

For an `async` step (a command that awaits), the step is cleared when the promise settles or after the first macrotask, whichever is first, because only the synchronous part can freeze the page. An async command that later loops forever is caught as `screen` or `none`.

### 5.3 The start decision

```ts
// src/extensions/reliability/journal.ts
export interface StartDecision {
  mode: 'normal' | 'safe' | 'recovery'
  reason: 'manual' | 'healthy' | 'attributed' | 'unattributed' | 'safe-mode-failed' | 'bisect'
  turnOff: { extensionId: string; buildHash: string; step: JournalStep }[]
  sessionCrashes: { extensionId?: string; route?: string; sessionId: string }[]
  failedStarts: number
}

export function decideStart(input: {
  url: URL
  previous: SessionEntry[]               // newest first
  heldLocks: ReadonlySet<string>         // session ids whose lock is held
  bisect?: BisectState
}): StartDecision
```

Algorithm (pure, unit tested on fixture journals):

1. `?safeMode=1`, `?safe` or `#/recovery`: `safe`, reason `manual`.
2. Dead sessions are previous sessions with phase not `closed`, lock not held, and `hidden: false`. Dead hidden sessions are dropped (mobile discard, background kill): log `session.ended-hidden` at debug.
3. For each dead session with a `step`: add to `turnOff` (policy turns that into `stop`, or `rollback` on probation). Reason `attributed`.
4. For each dead session without a step: phase `booting` or `ready` is a failed start; phase `stable` is a session crash (toast naming `screen.extensionId` when present, otherwise log only).
5. `failedStarts` counts consecutive failed starts from newest, skipping `safe` sessions, stopping at a session with `exitSafeMode`. A start that died after a targeted turn-off in the session before it also counts (08 row 35).
6. Newest dead session was `safe` and died before `stable`: `recovery`.
7. `failedStarts >= 2`: `safe`, reason `unattributed`.
8. Bisect active: `normal` with only `bisect.testing` enabled, reason `bisect`.
9. Otherwise `normal`.

Session diagram:

```
 begin --> booting --(shell painted, activations settled)--> ready --(10 s quiet)--> stable --(pagehide)--> closed
              |                                                |                       |
              +------ dies with step: attributed --------------+------- dies with step: attributed
              +------ dies, no step: failed start -------------+       dies, no step: session crash
   any phase, hidden when it died: ignored
```

---

## 6. Data integrity

### 6.1 Stores

One database `syntax-extensions` (01 `storage/db.ts`), plus 08's `syntax-diagnostics`.

| Store | Key | Value | Who writes |
|---|---|---|---|
| `installs` | `id` | `InstallRecord` (01 section 8.1) plus `health`, `trial`, `tombstone?` | packaging, runtime, reliability |
| `files` | `[revision, path]` | `Blob` | packaging |
| `data` | `[id, key]` | extension storage values and documents | the extension through `ctx.storage` and `ctx.documents` |
| `meta` | `id` | `{ dataVersion: number; writtenBy: string }` | host only |
| `progress` | `[courseId, lessonId]` | `{ status, score?, xp?, version, at }` | host only (02 `ProgressApi`) |
| `snapshots` | `[id, dataVersion]` | `{ at, fromVersion, rows: [key, value][] }` | host only |
| `quarantine` | auto | `{ id, key, value, reason: 'corrupt' \| 'rolled-back' \| 'downgrade', at }` | host only |

Learner progress lives in `progress`, which only the host writes, with a monotonic merge: `completed` never becomes `started`, `score` only rises. That is why progress is never snapshotted, never restored, and survives every rollback.

### 6.2 Install, as a transaction

```
 resolve dependencies (in memory, before any write)
   |  fails: DEP_NOT_FOUND / DEP_VERSION / CONFLICT_DECLARED, nothing written
 take Web Lock "syntax.packages"
 write files of every new revision (main + required dependencies), one IndexedDB transaction per package
   |  tab dies here: revisions are unreachable, deleted by GC at next start (08 row 25)
 activate in the queue (dependencies first) without committing records
   |  fails: discard revisions, toast INSTALL_START_FAILED, crash report kept
 commit: one transaction writes every new InstallRecord (compare-and-swap on revision, kept from repository.ts:77-93)
   |  compare-and-swap fails (another tab changed it): discard, retry once after re-reading
 release lock, BroadcastChannel { type: 'installs-changed', ids }
```

- **Fresh install whose first start fails is not kept.** "Couldn't install Analytic Geometry" / "It ran into a problem while starting. Nothing was changed." with "Inspect" (opens the crash report in Settings > Diagnostics) and "Try again". Rationale: a learner should never get a card that never worked. Owner question 1.
- **Reinstall of a known id** keeps `data`, `meta` and `progress` because they are keyed by id, not by revision (08 L9).
- **Uninstall** writes a `tombstone` and removes the record from Library immediately; files stay for 10 minutes so "Undo" reinstalls instantly (08 L9). GC deletes tombstoned revisions after 10 minutes. Data and progress are never touched.

### 6.3 Update with probation and rollback

```ts
export interface Probation {
  from: { revision: string; version: string; buildHash: string }
  to: { revision: string; version: string; buildHash: string }
  snapshot?: { dataVersion: number }     // present only if the data version changed
  startedAt: number
}
```

```
 current N ──download──> N+1 files written (unreachable until committed)
   │
   ├─ extension in use here (course open)        → wait until the person leaves it (08 L8, row 69)
   ├─ another tab holds shared lock syntax.ext.<id> → wait, card "Update ready...", other tab gets TAB_STALE strip
   │
   ▼ exclusive lock syntax.ext.<id> acquired
 dispose N (dependents first, 01 section 7.6)
 migrate data if code dataVersion > stored dataVersion (6.4); snapshot written in the same transaction
   │  migration throws → nothing written → rollback
 activate N+1, record = { current: N+1, previous: N, health.probation }
   │  activate fails → rollback
   ▼
 PROBATION: any policy "stop" for N+1 becomes "rollback"
   │  ends when one session that ran N+1 reaches "closed" with no certain incident attributed to N+1,
   │  or after 3 stable sessions, whichever comes first
   ▼
 COMMITTED: probation cleared; files of the revision before N deleted (exactly one previous kept)

 ROLLBACK: dispose N+1 → if snapshot: restore it, move every row N+1 wrote to quarantine (reason "rolled-back")
           → record = { current: N, previous: none }, skippedVersions += N+1 → activate N
           → toast UPDATE_ROLLED_BACK (08 row 71), crash report
```

- The previous revision's files are kept until a later update commits, so rollback never needs a network.
- In dev there is no rollback (01 section 7.6): the error is shown and the old build stays stopped, because rollback in dev hides the bug the author is fixing.
- A rolled back version is skipped until a newer one appears (08 row 74).

### 6.4 Versioned data migrations

02 proposed that mods migrate their own storage in `activate` using `ctx.mod.previousVersion`. That works for strong authors and fails for small models: migrations interleave with activation, are not atomic, and cannot be tested in isolation. Replace with numbered, host-run migrations. `previousVersion` stays as information.

```ts
// @syntax/api
export interface ExtensionDefinition {
  /** Bump when the shape of stored data changes. Starts at 1. */
  data?: {
    version: number
    /** migrate[n] turns version n-1 data into version n. */
    migrate?: Record<number, Migration>
  }
  activate(ctx: ExtensionContext): void | Promise<void>
}

export interface Migration {
  up(store: MigrationStore): void | Promise<void>
  /** Required by `syntax check`. Used by the contract suite (C09). */
  examples: { before: Record<string, unknown>; after: Record<string, unknown> }[]
}

export interface MigrationStore {
  get<T>(key: string): T | undefined
  set<T>(key: string, value: T): void
  delete(key: string): void
  keys(): readonly string[]
}
```

Host procedure (`storage/migrate.ts`):
1. Read every `data` row for the extension into memory (`Map`), plus `meta.dataVersion` (missing means 1).
2. Code version lower than stored version (downgrade, 08 row 12): if `snapshots[id, codeVersion]` exists, restore it and move current rows to quarantine (reason `downgrade`); otherwise start with current data and log `DATA_VERSION_AHEAD` (warn, dev log).
3. Code version higher: run `migrate[stored + 1]` through `migrate[code]` in order on the in-memory copy. A missing step is `MIGRATION_MISSING` (also a `syntax check` error).
4. One IndexedDB transaction writes the snapshot (pre-image, keyed by the old data version), the new rows, deletions, and `meta`. A throw anywhere before this point writes nothing.
5. Keep the newest 2 snapshots per extension.

Example a small model can write:

```ts
export default defineExtension({
  data: {
    version: 2,
    migrate: {
      2: {
        up(store) {
          for (const key of store.keys()) {
            if (!key.startsWith('sketch/')) continue
            const old = store.get<{ strokes: number[][] }>(key)
            if (old) store.set(key, { version: 2, layers: [{ strokes: old.strokes }] })
          }
        },
        examples: [{ before: { 'sketch/a': { strokes: [[0, 0]] } }, after: { 'sketch/a': { version: 2, layers: [{ strokes: [[0, 0]] }] } } }],
      },
    },
  },
  activate(ctx) { /* ... */ },
})
```

### 6.5 Never losing learner progress: invariants

Each invariant is a test (section 11).

1. Only `deleteCourseData(id)` (Profile, after confirmation) deletes `data`, `progress` or `meta` rows. A lint rule forbids `delete` and `clear` on those stores outside `storage/courseData.ts` and `storage/migrate.ts`.
2. Migrations are atomic and keep the pre-image.
3. Rollback restores the pre-image and keeps the post-image in quarantine. Nothing is deleted.
4. Corrupt records move to quarantine (08 row 67).
5. Uninstall, reinstall, stop, Safe Mode and recovery never touch data.
6. Quota errors keep pending writes in memory and retry on each change (08 row 79).
7. `navigator.storage.persist()` is requested on the first install (01 risk table).
8. Quarantine is exportable from Settings > Diagnostics, "Export saved data" (JSON plus blobs in a zip), so even a rolled-back drawing can be recovered.

Browser eviction remains the one external risk; 08 Q3 asks the owner about syncing a progress summary.

### 6.6 Multi-tab consistency

| Concern | Mechanism |
|---|---|
| Two tabs installing, updating, uninstalling, deleting data | Exclusive Web Lock `syntax.packages` (08 F13). The second tab shows "Installing in another tab". |
| A migration or restore while another tab runs the old code | Every tab running an extension holds `syntax.ext.<id>` in `shared` mode. Migrate, rollback restore and data deletion request it in `exclusive` mode with `ifAvailable: true`; if unavailable they wait (R-J2). Data deletion first broadcasts `release-request { id }`; tabs leave the course and release within 1 s (08 row 86). |
| Tabs seeing new installs, health and settings | `BroadcastChannel('syntax.extensions')` messages `installs-changed`, `health-changed`, `data-deleted`, `release-request`. Receivers re-read IndexedDB; messages carry ids only, never state, so a missed message cannot cause divergence (the next read fixes it). |
| Same lesson in two tabs | Monotonic progress merge (08 row 97). |
| Extension key-value storage in two tabs | Last write wins per key; `ctx.storage.subscribe` fires in other tabs through the channel (02 section 5.11). Documented. |
| Database schema upgrade blocked by an old tab | `onversionchange` closes the old connection (kept from `repository.ts:24`); banner if still blocked (08 row 81). |

### 6.7 Garbage collection

`storage/gc.ts`, run once per start after `ready`, inside `syntax.packages`:
- Delete `files` rows whose revision is not `current` or `previous` of any record, and not a tombstone younger than 10 minutes.
- Delete tombstoned records older than 10 minutes (data kept).
- Prune `snapshots` beyond 2 per extension, `quarantine` older than 90 days (logged as `storage.quarantine.pruned`).
- Log `storage.gc.succeeded` at debug with counts and bytes.

---

## 7. Compatibility checks

One function, run at install, at every start, and after Syntax updates (when `syntaxVersion` differs from the one cached with the record's facts).

```ts
// src/extensions/reliability/compat.ts
export interface CompatResult {
  blocking: Diagnostic[]       // extension cannot run: state "needs"
  warnings: Diagnostic[]       // runs, shown in the compatibility report
}
export function checkCompatibility(input: {
  record: InstallRecord
  installed: readonly InstallRecord[]
  host: HostModuleTable        // 01 section 5
  syntaxVersion: string
}): CompatResult
```

| # | Check | When | Code | Blocking | Fix hint (developer copy) |
|---|---|---|---|---|---|
| 1 | Package readable, manifest valid | install | `PKG_CORRUPT`, `PKG_NO_MANIFEST`, `PKG_MANIFEST_INVALID`, `PKG_ENTRY_MISSING` | yes | "Rebuild with syntax build. data.issues lists each field." |
| 2 | Files present for the current revision | start | `PKG_FILES_DAMAGED` | yes | "Files are missing from storage. Reinstall; progress is kept." |
| 3 | `syntax` range includes this Syntax | install, start | `COMPAT_SYNTAX_TOO_OLD` / `COMPAT_EXT_TOO_OLD` | yes | "Built for Syntax API ^0.5.0, running 0.4.2. Reload Syntax, or lower syntax if you do not use 0.5 APIs." |
| 4 | Host library ranges (`hostLibraries`) | install, start | `LIB_VERSION` | warning in alpha, blocking for a major mismatch after 1.0 (01 Q2) | "Built for @syntax/ui ^0.7.0; Syntax ships 0.6.3." |
| 5 | Imports only host modules and `ext:` dependencies | install | `PKG_UNKNOWN_IMPORT` | yes | "Syntax does not provide 'lodash'. Bundle it, or ask for it to become a host module." |
| 6 | Does not bundle React | install | `PKG_BUNDLES_REACT` | yes | "Rebuild with @syntax/vite so React comes from Syntax." |
| 7 | No static chunk cycle | install | `PKG_CHUNK_CYCLE` | yes | "Build with the default chunking, or set inlineDynamicImports." |
| 8 | Every imported host export exists | evaluate | `API_REMOVED` (data.module, data.export) | yes | "The host no longer exports X from @syntax/ui. Update the extension." |
| 9 | `requires` present, on, in range | install, start | `DEP_NOT_FOUND` (install), `DEP_MISSING`, `DEP_OFF`, `DEP_VERSION` | yes | "Install acme.number-line ^1.2.0 or remove it from requires." |
| 10 | `ext:` imports declared in `requires` | install | `DEP_UNDECLARED` | yes | "Add acme.number-line to requires in syntax.json." |
| 11 | Dependency cycle | install, start | `DEP_CYCLE` | yes (all members) | "a requires b requires a. Remove one edge." |
| 12 | A dependency is stopped or blocked | start | `DEP_BLOCKED` | yes | "Number Line could not start, so Algebra cannot either. Fix Number Line first." |
| 13 | `breaks` matched | install, enable | `CONFLICT_DECLARED` | yes | "Remove one of the two or narrow the breaks range." |
| 14 | `recommends` missing or out of range | install, start | none (info) | no | |
| 15 | Deprecated or internal API used (recorded at runtime) | runtime | `API_DEPRECATED`, `API_INTERNAL_USED` | no | "Use ctx.ui.toolbar.add." |
| 16 | Health stopped for this build | start | (state `stopped`) | yes until turned on | |

Each blocking result puts the card in `needs` with the 08 copy, logs `extension.incompatible` or the row's event, and appears in the diagnostics snapshot with the hint. Results are cached per `(revision, syntaxVersion)`.

---

## 8. Diagnostics as a product

### 8.1 Three faces, one source

```
 incidents, events, health, compat, journal, facts   (all host-computed)
        │
        ├── Developer log per extension and crash reports   (08 sections 6.5, 6.8: humans)
        ├── Diagnostics snapshot  window.__syntax.diagnostics()   (agents, bug reports, MCP)
        └── syntax doctor  (CLI: environment + project + live snapshot)
```

### 8.2 The diagnostics snapshot

`window.__syntax` is defined by core before any extension code runs, with `Object.defineProperty` (non-writable, non-configurable) so an extension cannot shadow it by accident.

```ts
// src/extensions/reliability/snapshot.ts
export interface SyntaxGlobal {
  readonly version: string
  diagnostics(opts?: { extensionId?: string }): DiagnosticsSnapshot
  logs(filter?: { level?: Level; extensionId?: string; sinceMs?: number; limit?: number }): SyntaxEvent[]
  doctor(): Promise<DoctorCheck[]>
}

export interface DiagnosticsSnapshot {
  schema: 'syntax.diagnostics/1'
  time: string
  syntax: { version: string; channel: 'stable' | 'beta' | 'dev' | 'infra'; mode: 'normal' | 'safe'; session: string }
  boot: { decision: StartDecision; lastStarts: { session: string; outcome: 'stable' | 'closed' | 'died' | 'hidden'; durationMs?: number }[] }
  storage: { indexedDb: 'ok' | 'blocked' | 'full'; persisted: boolean; usageBytes?: number; quotaBytes?: number }
  probe: { ok: boolean; failedCheck?: string }
  extensions: {
    id: string; name: string; version: string; buildHash: string; source: 'hub' | 'file' | 'link' | 'dev' | 'embedded'
    state: ReturnType<typeof visibleState>
    status: ExtensionStatus['state']
    activateMs?: number
    health: { stopped?: { code: ErrorCode; count: number; at: string }; onProbation: boolean; skippedVersions: string[] }
    compat: { blocking: Diagnostic[]; warnings: Diagnostic[] }
    changes: string[]                       // "Replaced window.fetch", "Patch library.card (wrap)"
    conflicts: string[]                     // from 02's conflict report
    incidents: { code: ErrorCode; count: number; last: string; reportId?: string }[]
  }[]
  /** Ordered: blocking first, then most recent. Each item is directly actionable. */
  problems: Problem[]
}

export interface Problem {
  code: ErrorCode
  severity: 'error' | 'warning'
  extensionId?: string
  summary: string        // "Draw was turned off: activate() threw TypeError at src/canvas.ts:88:14"
  hint: string           // instruction, verb first: "Check that the canvas element exists before reading width."
  file?: string; line?: number; column?: number    // source-mapped when maps exist
  docs: string           // "https://syntax.study/docs/errors/EXT_START_THREW"
  eventTime?: string     // links to the log event
}
```

Rules that make it work for small models:
- `problems[0]` is always the most useful next action. A model that only reads the first item still fixes the right thing.
- `hint` is an instruction written for literal execution (08 section 7.6).
- No content, account data or full URLs (08 section 6.6). Safe to paste into an issue.
- Size: one snapshot is typically under 20 KB; `logs()` is the place for volume.

Where it is reachable: Settings > Diagnostics "Copy diagnostics" (JSON), the bug report's JSON form (08 section 6.9 adds `snapshot`), `syntax doctor --live`, `syntax dev --json` on connect and on every incident, and the future MCP.

### 8.3 In-browser doctor checks

`window.__syntax.doctor()` returns host facts as checks:

```ts
export interface DoctorCheck {
  id: string                       // "storage.persisted", "ext.syntax.draw.compat"
  status: 'ok' | 'warn' | 'fail'
  code?: ErrorCode
  message: string
  hint?: string
  extensionId?: string
}
```

Checks: IndexedDB opens; storage persisted; quota under 90%; no legacy `mod-sw.js` registration (01 section 10.2); probe passes; last start reached `stable`; per extension: compat blocking and warnings, health, probation, incidents in the last hour, leaks (dev), global changes, long frames, unresolved conflicts.

### 8.4 `syntax doctor` (CLI)

05 owns command naming; this design proposes the command and its contract. `check` asks "is my source correct", `test` asks "do my lessons work", `doctor` asks "why is this not working right now". It never modifies anything.

```
syntax doctor [--live] [--json]
```

Groups, in order (stops nothing on failure; prints all):
1. **Environment:** Node version (`ENV_NODE_OLD`), npm present, a Chromium browser for tests (`ENV_NO_BROWSER`), dev ports free.
2. **Project:** `syntax.json` valid (same validator as install), `@syntax/api` types version inside `syntax` (05's `MANIFEST_SYNTAX_RANGE_TOO_LOW` rule), exactly one `react` in `node_modules` resolution, no `@syntax/*` runtime package bundled, data migrations complete (`MIGRATION_MISSING`), `.syntax/logs` writable.
3. **Build:** last build exists and is newer than sources, install-time facts from `analyzePackage` (01 section 4.5) run locally: unknown imports, bundled React, chunk cycles.
4. **Live** (with `--live`, or automatically when `syntax dev` is running): connects over the dev channel, calls `window.__syntax.doctor()` and `diagnostics({ extensionId })`, prints the extension's state, health, compat and the newest problems with source-mapped locations.

```
> npx syntax doctor
  Environment   ✓ Node 22.11   ✓ Edge 131   ✓ port 5191 free
  Project       ✓ syntax.json   ✓ @syntax/api 0.4.2 in ^0.4.0   ✗ 2 copies of react
  Build         ✓ built 2 min ago
  Live          ✗ my-course is stopped

  ✗ PKG_BUNDLES_REACT  node_modules/chart-kit/node_modules/react
      A dependency brings its own React. Hooks will break.
      Fix: add "react" to overrides in package.json, then npm install.

  ✗ EXT_START_THREW  src/main.ts:20:3
      activate() threw TypeError: Cannot read properties of undefined (reading 'width')
      Fix: read the canvas size after the screen mounts, not in activate().

  2 problems. Run npx syntax doctor --json for machine-readable output.
```

`--json` follows the merged envelope in 9.4. Exit code `1` when any check fails, `3` for environment failures (08 section 3.3).

### 8.5 Developer log, console, bug reports

08 sections 6.5 to 6.9 stand. Additions:
- Every incident event carries `data.incident` (id) and, for responses, `data.response` (`stop`, `rollback`, ...), so the log reads as a causal chain: `block.render.failed` then `extension.stopped` with the same incident id.
- `syntax dev` prints a one-line summary per incident plus the hint, and writes the full event to `.syntax/logs/` (08 section 6.4).
- The bug report adds the snapshot JSON and the "Why Syntax thinks so" section (4.5).

---

## 9. Error code catalogue (reliability slice, aligned with 08)

### 9.1 Codes this design owns or uses

Learner copy follows 08 section 7. "08 #" points at the catalogue row whose copy applies. New codes have full copy here.

| Code | Level | Surface | 08 # | Learner copy (Title / Body) | Developer hint |
|---|---|---|---|---|---|
| `EXT_START_THREW` | error | toast persistent | 29, 30 | (08) | "activate() threw. See the stack." |
| `EXT_START_SLOW` | warn | toast | 31 | (08) | "activate() has not finished after 10 s. Move slow work out of activate." |
| `EXT_START_TIMEOUT` | error | toast persistent | 32 | (08) | "activate() did not settle in 60 s. Look for an await that never resolves." |
| `EXT_START_FROZE` | error | toast at next start | 33 | (08) | "Syntax stopped responding during activate(). Look for a loop that never ends." |
| `EXT_FROZE` | error | toast at next start | 44 | (08), plus variant for `data.step: "render"`: body "Syntax stopped responding while {name} was opening a page, so Syntax started without it." | "Syntax froze during {data.step} {data.detail}. Look for a loop that never ends." |
| `RENDER_THREW` | error | inline | 38 | (08) | "The screen threw while rendering. See the stack and component stack." |
| `SLOT_THREW` | error | toast persistent | 39 | (08) | "A contribution in a Syntax surface threw. Syntax hid it and turned {name} off." |
| `PATCH_THREW` | error | toast persistent | 40 | (08) | "A patch layer threw. Syntax fell back to the original component." |
| `BLOCK_THREW` | error | inline | 57 | (08) | |
| `BLOCK_GRADE_THREW` | error | inline footer | 58 | (08) | "grade() must handle every state, including empty, and return a result." |
| `COMMAND_THREW` | error | toast | 42 | (08) | |
| `LISTENER_THREW` | error | none | 47 | (08) | |
| `EXT_ASYNC_THREW` | error | card dot | 45 | (08) | |
| `EXT_ERROR_STORM` | error | toast persistent | 46 | (08) | |
| `EXT_JANK` | warn | details line | 51 | (08) | "{data.worstMs} ms of work in {data.source}. Split it or move it to a worker." |
| `SESSION_CRASHED` | error | toast at next start | 52, 53 | (08) | |
| `BOOT_FAILED` | fatal | Safe Mode screen | 34, 35 | (08) | |
| `CORE_BOOT_FAILED` | fatal | static recovery page | 36 | (08) | |
| `UPDATE_ROLLED_BACK` | warn | toast | 71, 73 | (08) | |
| `MIGRATION_FAILED` | error | toast | 72 | (08) | |
| `DATA_CORRUPT` | error | toast | 67 | (08) | |
| `EXT_LEAK` | warn | dev log | 50 | (08) | |
| `INSTALL_START_FAILED` | error | toast | new | "Couldn't install {name}" / "It ran into a problem while starting. Nothing was changed." Actions: Inspect, Try again | "The first activate() failed, so the install was undone. See the crash report." |
| `CORE_UI_HIDDEN` | error | toast persistent | new | "{name} hid part of Syntax" / "Its custom styles were turned off. Your progress is safe." Actions: Inspect, Turn on again | "Global CSS or DOM changes covered the navigation. Scope your styles or avoid changing sealed elements." |
| `EXT_GLOBAL_CHANGED` | info | dev log | new | none | "{name} replaced {data.global}. Syntax restores it when {name} turns off." |
| `EXT_GLOBAL_RESTORE_SKIPPED` | warn | dev log | new | none | "{data.global} was changed again after {name} changed it, so Syntax left it alone." |
| `EXT_DISPOSED_USE` | warn | dev log | new (02 `DISPOSED`) | none | "{name} registered {data.kind} after it was turned off. Check ctx.signal before late work." |
| `MIGRATION_MISSING` | error | toast (as 72) and check | new | as 72 | "No migrate[{data.version}] in data.migrate. Add the step from {data.from} to {data.to}." |
| `DATA_VERSION_AHEAD` | warn | dev log | new | none | "Stored data is version {data.stored}; this build reads {data.code}. Ship migrations forward only." |
| `UPDATE_WAITING_TABS` | info | card line | new | Card: "Update ready. It installs when other Syntax tabs close or reload." | |
| `PKG_FILES_DAMAGED` | error | card `needs` | F11 | "This course's files are damaged" / "Reinstall it to fix this. Your progress is kept." Action: Reinstall | "Revision files missing from IndexedDB, likely browser eviction." |
| `BISECT_FOUND` | info | dialog | new | "{name} caused the problem" / "It stays off. Everything else is back on." Action: Inspect | |

### 9.2 Repeat copy

`MessageSpec` (08 section 5.1) gains one optional field so the "same build" rule has one implementation:

```ts
interface MessageSpec {
  // ...08 fields
  /** Used when health.stopped.count >= 2 for the same buildHash. */
  repeat?: { title: string; body: string; actions: ActionId[] }
}
// Default for every auto-stop code:
// repeat: { title: '{name} stopped again', body: "Turning it on again probably won't help. An update may fix it.", actions: ['inspect', 'checkForUpdates'] }
```

### 9.3 One registry: mapping other designs' codes

| From | Code there | Canonical code |
|---|---|---|
| 01 | `EXT_DEPENDS_MISSING` | `DEP_MISSING` (start), `DEP_NOT_FOUND` (install) |
| 01 | `EXT_DEPENDS_VERSION` | `DEP_VERSION` |
| 01 | `EXT_BREAKS` | `CONFLICT_DECLARED` |
| 01 | `EXT_API_INCOMPATIBLE` | `COMPAT_SYNTAX_TOO_OLD` / `COMPAT_EXT_TOO_OLD` |
| 01 | `EXT_UNDECLARED_DEPENDENCY`, `EXT_DEPENDENCY_BLOCKED`, `EXT_DEPENDENCY_CYCLE` | `DEP_UNDECLARED`, `DEP_BLOCKED`, `DEP_CYCLE` |
| 01 | `EXT_UNKNOWN_IMPORT`, `EXT_BUNDLES_REACT`, `EXT_CHUNK_CYCLE` | `PKG_UNKNOWN_IMPORT`, `PKG_BUNDLES_REACT`, `PKG_CHUNK_CYCLE` |
| 01 | `EXT_MISSING_HOST_EXPORT` | `API_REMOVED` |
| 01 | `EXT_UPDATE_ROLLED_BACK`, `EXT_FILES_MISSING` | `UPDATE_ROLLED_BACK`, `PKG_FILES_DAMAGED` |
| 01 | `DUPLICATE_ID`, `OVERRIDE_CONFLICT` | `CONTRIB_DUPLICATE`, `CONFLICT_OVERRIDE` |
| 02 | `RESERVED_TARGET` | `PROTECTED_CORE` |
| 02 | `SERVICE_UNAVAILABLE`, `SERVICE_CONFLICT`, `TARGET_MISSING`, `API_UNAVAILABLE`, `DISPOSED` | `SERVICE_MISSING`, `SERVICE_CONFLICT`, `PATCH_TARGET_MISSING`, `API_UNAVAILABLE`, `EXT_DISPOSED_USE` |
| 04 tier 1 | `T010`, `T011`, `T012`, `T013`, `T014`, `T015`, `T016`, `T017` | `TEST_ACCEPTS_EMPTY`, `TEST_SOLUTION_WRONG`, `TEST_SOLVE_UNREACHABLE`, `TEST_WRONG_FEEDBACK`, `TEST_IMPURE`, `TEST_DESCRIBE_INVALID`, `TEST_STATE_NOT_SERIALIZABLE`, `TEST_UPGRADE_FAILED` |
| 04 tier 1 | `S001`, `S003`, `B010` | `CHECK_PROPS_INVALID`, `CHECK_BLOCK_UNKNOWN`, `CHECK_CONTRACT_MISSING` (08 rows 106 to 108) |
| 04 tier 2 / 05 | `P001` / `SX4001` | `TEST_MOUNT_FAILED` |
| 04 / 05 | `P002` / `SX4003` | `TEST_ACCEPTS_EMPTY` |
| 04 / 05 | `P003` / `SX4005` | `TEST_SOLUTION_WRONG` |
| 04 / 05 | `P004` / `SX4008` | `TEST_RESET_DIRTY` |
| 04 / 05 | `P005` / `SX4006` | `TEST_WRONG_FEEDBACK` |
| 04 / 05 | `P006` / `SX4004` | `TEST_REVEAL_MISMATCH` |
| 05 | `SX4002`, `SX4007` | `TEST_DESCRIBE_INVALID`, `TEST_EXPLANATION_FAILED` |
| 04 | `P007`, `P008`, `P009`, `P010` | `TEST_VISUAL_CHANGED`, `TEST_A11Y`, `TEST_KEYBOARD`, `TEST_RESUME_FAILED` |
| 05 | `SX4900` | `ENV_NO_BROWSER` |

Design 05 maps the remaining packaging diagnostics into readable names. Rationale: 08 section 5 (agents and people read `TEST_SOLUTION_WRONG` without a lookup), and two registries would drift.

New test codes this design adds: `TEST_MOBILE_OVERFLOW`, `TEST_CONSOLE_ERROR`, `TEST_TIMEOUT` (08 row 111), `TEST_REENABLE_DIFFERS`, `TEST_NETWORK_ON_START`, `TEST_THEME_UNREADABLE`.

### 9.4 One JSON shape for the CLI

05 proposes a single `CliResult` object; 08 proposes JSON lines ending with `cli.result`. Merge: with `--json`, stdout is JSON lines of `SyntaxEvent`, and the last line is the `CliResult` envelope with `"event": "cli.result"` added. Streaming commands stream; short commands print one line. 05's `Diagnostic` shape (file, line, column, pointer, fix, docs) is kept with `code: ErrorCode`.

---

## 10. The test kit

All in one package, `@syntax/test` (`syntax-sdks/packages/test`), used by `syntax test` (05), Hub CI (05 section 7), and Syntax's own CI.

### 10.1 Host contract suite (every extension, courses and tools)

Runs in the real Syntax test build in a fresh browser profile, installing the built package through the real install path. Chromium by default; `--browsers all` adds Firefox and WebKit.

| # | Check | Pass condition | Code on failure |
|---|---|---|---|
| C01 | Install | Installs from the `.syntax` file with no warn or error events | the install code |
| C02 | Start | Activates in under 2 s (warn above), under 10 s (fail above); no certain incidents | `EXT_START_SLOW`, `EXT_START_THREW` |
| C03 | Core intact | Health probe passes after activation, in light and dark, at 1280x800 and 390x844 | `CORE_UI_HIDDEN` |
| C04 | Clean disable | After disable: no registry entries owned, no `<style>` owned, no timers or listeners attributed (leak detector on in test builds, 01 section 9.3), every watched global restored, blob URLs revoked | `EXT_LEAK`, `EXT_GLOBAL_RESTORE_SKIPPED` |
| C05 | Re-enable | Enable again in the same page; registry snapshot equals the first activation | `TEST_REENABLE_DIFFERS` |
| C06 | Reload loop | 20 disable and enable cycles: registry counts constant, zero leaks | `EXT_LEAK` |
| C07 | Screens | Every registered screen mounts with no boundary hit and no console error in light and dark, desktop and mobile; no horizontal overflow at 390 px | `RENDER_THREW`, `TEST_CONSOLE_ERROR`, `TEST_MOBILE_OVERFLOW` |
| C08 | Commands | Every command whose `when` is true runs without throwing and settles within 4 s | `COMMAND_THREW`, `COMMAND_SLOW` |
| C09 | Migrations | Every `migrate[n].examples` entry: `up(before)` equals `after`; the chain from version 1 runs on the first example | `MIGRATION_FAILED` |
| C10 | Offline | With the network blocked after install, activation and every screen still work; requests to other origins during activation are reported | `TEST_NETWORK_ON_START` (warn) |
| C11 | Global changes | Listed in the report (information, never failure) | `EXT_GLOBAL_CHANGED` |
| C12 | Upgrade (Hub CI, or `--upgrade-from <file>`) | Previous version installed and used, then this build installed: migration and activation succeed; a forced rollback restores data the old version reads | `MIGRATION_FAILED`, `UPDATE_ROLLED_BACK` |

### 10.2 The generic block and lesson runner

04 section 8 defines the two tiers and the driver (`window.__syntax.lesson`); 05 section 6.7 defines the steps and flags. This design fixes the matrix and the codes so there is one runner.

**Tier 1, logic (Node, no DOM), once per block example and per problem:** `TEST_ACCEPTS_EMPTY` (grade of the initial state is not correct, or `isReady` is false), `TEST_SOLUTION_WRONG`, `TEST_SOLVE_UNREACHABLE`, `TEST_WRONG_FEEDBACK`, `TEST_IMPURE`, `TEST_DESCRIBE_INVALID`, `TEST_STATE_NOT_SERIALIZABLE`, `TEST_UPGRADE_FAILED`.

**Tier 2, browser, per page:**

| Step | What the runner does | Pass condition | Matrix |
|---|---|---|---|
| mount | Open the page | No boundary hit, no console error, setup reported within 5 s | light and dark x desktop and mobile |
| empty check | Press Check with the untouched state | Check is disabled, or the result is incorrect with the authored feedback. An untouched state is never correct. | all 4 |
| reveal then check | Reveal (or apply `solve()` through `act`), compare `scene()` with `describe(solution)`, press Check | Scene matches, result correct, Continue enabled, correct sound requested, live region announced | all 4 |
| wrong paths | Each authored wrong answer through `act`, Check | Its exact feedback text is visible | desktop light |
| reset | Start over | `scene()` equals the initial scene | desktop light |
| keyboard | Tab, Enter, Space, number keys only | Page completes; focus visible on every step | desktop light and dark |
| readability | axe-core per theme | No serious or critical violation, including color contrast in dark (`TEST_A11Y`, `TEST_THEME_UNREADABLE` when text is invisible in one theme only) | light and dark |
| mobile | 390x844 | No horizontal overflow; Check and Continue visible without scrolling the footer away | mobile light |
| explanation | Every explanation step | Renders and advances | desktop light |
| resume | Whole lesson; reload mid-lesson | Same page and state | desktop light, once per lesson |
| visual | Screenshot per phase vs goldens | Within tolerance (moved content compares against `eb8d860`) | desktop light and dark |

Ungraded pages run mount, keyboard, readability, mobile and explanation. Each failure prints code, lesson and page, file and line, and a hint (08 section 3.2 A4).

### 10.3 Syntax's own regression suite

In `syntax/tests/`:

- `tests/unit/reliability/`: `policy.test.ts` (one case per table row in 4.1), `decideStart.test.ts` (fixture journals: attributed, unattributed, hidden, another tab open, Safe Mode died, exit streak, bisect), `visibleState.test.ts`, `migrate.test.ts`, `gc.test.ts`, `compat.test.ts` (one case per row in 7), `globals.test.ts`.
- `tests/fixtures/extensions/faulty/` (08 section 8 item 2) gains: `throwInPatchShared`, `freezeInRender`, `freezeInGrade`, `freezeInMigrate`, `replaceFetch`, `replaceFetchTwice` (two extensions), `hideRail` (global CSS), `removeRail` (DOM), `throwNonError`, `rejectAfterDisable`, `loafHeavy`.
- `tests/e2e/reliability.test.mjs`: one test per acceptance test in section 11, using `window.__syntaxTest.pauseAt(step)` (test builds only) to kill pages at exact install and update steps.
- `tests/corpus/`: on every Syntax pull request, CI builds every official extension (`syntax-official-extensions`) and the pinned community list, then runs the host contract suite and the lesson runner against the pull request's Syntax build. A Syntax change that breaks any of them fails CI with the extension and code named. This is the Syntax version of what Fabric achieves socially with API modules: compatibility is tested, not hoped for (owner question 2 asks whether community failures block or warn).
- Browsers: Chromium, Firefox, WebKit for everything except LoAF tests (Chromium only).

---

## 11. Acceptance tests

Automated unless marked manual. Each names the fixture fault and the exact assertion.

1. **R1 Attribution per site.** For each of render, effect, slot, patch, hook, listener, predicate, command, service, grade, DOM click handler, `setTimeout`, `unhandledrejection`, monkey-patched `fetch`: the incident has the right `extensionId`, `via` and `confidence: certain`. A `reject('string')` with no boundary or step yields `confidence: none` and no automatic action.
2. **R2 No double count in dev.** A render error in a React development build produces exactly one incident.
3. **R3 Policy table.** `policy.test.ts` covers every row; changing a row without changing the test fails.
4. **R4 Freeze during activate.** `freezeOnActivate`, kill page, reopen: the extension is `stopped` with `EXT_START_FROZE`, others active, no Safe Mode, toast copy exact.
5. **R5 Second tab is not a crash.** Tab A open and idle; open tab B: no incident, no Safe Mode, in all three browsers (Web Locks).
6. **R6 Freeze while mounting a screen.** `freezeInRender` deep link: kill, reopen the same URL: stopped card shown, page not mounted, `EXT_FROZE` with `data.step: "render"`.
7. **R7 Hidden death ignored.** A session that set `hidden: true` and then dies yields no incident and no failed-start count.
8. **R8 Safe Mode on true startup failure.** A core-level fixture that kills the page after `ready` and before `stable` twice: third load is Safe Mode with zero extension modules evaluated (top-level flag unset). Pressing "Turn extensions back on" and reloading: normal mode.
9. **R9 Safe Mode persists until acted on.** After automatic Safe Mode, a plain reload stays in Safe Mode.
10. **R10 Recovery page.** Safe Mode start dies before `stable`: next load shows the static recovery page; a deliberately 404ing main chunk also shows it.
11. **R11 Same build retry.** Stop, Turn on again, stop again (same `buildHash`): repeat toast without "Turn on again"; the switch opens the R-J1 dialog. A reinstall of the identical file keeps `count` (hash unchanged). An update to a new build is tried once automatically.
12. **R12 Storm.** `errorStorm`: 20 certain incidents in 10 s stop the extension; 19 do not. Folded events in the store: at most 30.
13. **R13 Likely never acts.** An error attributed only by `screen` is logged and never stops anything.
14. **R14 Install atomicity.** `pauseAt` after files and before records, kill: next start shows nothing installed and GC removes the files (bytes back to baseline).
15. **R15 Install refused on first start failure.** `throwOnActivate` package: no record, no files after GC, toast `INSTALL_START_FAILED`, crash report present.
16. **R16 Dependencies all or nothing.** Course plus required tool where the tool's files fail to write: neither is installed.
17. **R17 Update rollback on activate.** v2 throws in activate: v1 active, `UPDATE_ROLLED_BACK`, v2 in `skippedVersions`, never offered again; v3 is offered.
18. **R18 Migration atomicity.** `throwInMigrate` at step 3 of 3: data rows byte-equal to before, `meta.dataVersion` unchanged, v1 active.
19. **R19 Probation rollback restores data, keeps progress.** v2 migrates data to version 2, the learner completes a lesson and draws, then v2's own screen throws during probation: v1 active, `data` restored to the snapshot, the drawing is in `quarantine` with reason `rolled-back`, the completed lesson is still completed.
20. **R20 Probation ends.** After one clean closed session on v2, the revision before v1 is deleted and v1 stays as `previous`.
21. **R21 Migration waits for other tabs.** Tab B runs v1; tab A applies v2: tab A waits with `UPDATE_WAITING_TABS`; tab B shows `TAB_STALE`; after tab B reloads, tab A migrates within 1 s; tab B never writes version 1 data after migration (assert by a write probe).
22. **R22 Data deletion across tabs.** Delete in tab A while tab B is in the course: tab B leaves within 1 s, deletion completes, tab B shows 08 row 86 copy.
23. **R23 Progress invariants.** The lint rule fails a fixture file that calls `delete` on `progress`. Across the whole e2e run, the marker lesson completion recorded at the start is still present at the end.
24. **R24 Global restore.** `replaceFetch` then disable: `window.fetch` is the original. `replaceFetchTwice` (A then B replace, A disabled): A's restore skipped with `EXT_GLOBAL_RESTORE_SKIPPED`, B's fetch still active.
25. **R25 Probe.** `hideRail`: global CSS removed, toast `CORE_UI_HIDDEN`, rail visible. `removeRail`: extension stopped, rail restored by React re-render.
26. **R26 Compatibility rows.** One fixture per row of section 7 yields the code, the `needs` state and the hint.
27. **R27 LoAF attribution (Chromium).** `loafHeavy` runs 300 ms of work in a click handler: an `EXT_JANK` with the fixture's id appears; if Chromium reports an empty `sourceURL` for blob modules, the test records it and the design falls back to invoke timing only (decision recorded in this file).
28. **R28 Snapshot schema.** `window.__syntax.diagnostics()` validates against the zod schema in every e2e test; `problems[0]` after `throwOnActivate` is `EXT_START_THREW` with a source-mapped file and line.
29. **R29 Doctor.** On fixture projects: two React copies, wrong `syntax`, missing migration step, stopped live extension: each prints the code and hint; `--json` last line is a `cli.result` envelope; exit codes 1 and 3 as specified.
30. **R30 Contract suite catches leaks.** A tool fixture with an unregistered `setInterval` fails C04 with `EXT_LEAK`; the clean fixture passes C01 to C11.
31. **R31 Runner matrix.** A block fixture that is readable only in light theme fails `TEST_THEME_UNREADABLE` in dark; one with a 500 px wide figure fails `TEST_MOBILE_OVERFLOW`; one that grades empty as correct fails `TEST_ACCEPTS_EMPTY`.
32. **R32 Corpus gate.** A deliberate breaking change to a host export in a test branch fails the corpus job naming the official extension and `API_REMOVED`.
33. **R33 Bisect (R3 milestone).** Eight fixtures, one freezes after start: automatic bisect finds it within 4 restarts, everything else back on.
34. **R34 Timing.** Toast within 300 ms of an injected render error; journal writes add under 0.2 ms each (measured over 1,000 commands); Library with a stopped course renders in under 1 s.
35. **R35 Manual, per release.** Kill Safari and Firefox mid-boot and confirm journal attribution; mobile Chrome tab discard produces no toast; owner reads every new message in 9.1.

---

## 12. Alternatives rejected

| Choice | Rejected alternative | Why (ranking order) |
|---|---|---|
| Journal attribution after death | Worker watchdog that detects a frozen main thread | Reliability gain is nil: it cannot stop the loop or show UI, and the journal already names the step. Adds a worker and a protocol. |
| Per-session keys plus Web Locks | One shared journal record (08, 01) | Races between tabs; a second open tab looks like a dead start. |
| Web Locks for liveness | Heartbeat timestamps | Hidden tabs are throttled to about one timer per minute, so heartbeats cannot tell hidden from frozen quickly. |
| Ignore deaths of hidden pages | Count every unfinished session | Mobile browsers discard hidden tabs routinely; counting them would put phones into Safe Mode. |
| Act only on certain attribution | Act on likely attribution too | A wrong automatic stop of a working course is worse than a logged warning. |
| Policy as one pure table | Responses decided at each call site (today) | Drifts; today one site quarantines on any command error, another on any slot error. |
| Never auto-retry the same build | Auto retry after a cooldown | Retry loops produce repeated freezes and toasts for the learner with no new information. |
| Numbered, host-run, atomic migrations | Mods migrate in `activate` with `previousVersion` (02) | Not atomic, not testable alone, easy for small models to get wrong. |
| Snapshot only when the data version changes | Snapshot every update | Same safety (same-version data needs no restore), less storage and time. |
| Progress outside snapshots, monotonic | Roll progress back with data | Would lose real learner progress made during probation. |
| GC of unreachable revisions | Staging markers and commit flags (08 row 25 mechanism) | One rule instead of a marker per operation; also cleans every other kind of leftover. |
| Refuse a fresh install whose first start fails | Keep it installed as stopped | Learners should never get a card that never worked (owner question 1). |
| Long Animation Frames plus invoke timing | Long Tasks API | Long Tasks attribute only to a frame container, never to a script in the same page. |
| Identity watch list for globals | Proxies or wrapping globals | Changes behavior and costs time on every call; identity comparison costs nothing at runtime. |
| Readable codes in one registry | Keep 04 and 05 numeric codes beside 08's | Two registries drift; readable codes need no lookup for agents. |
| Automatic bisect for startup failures | Manual switches only | The journal already judges each start, so automatic bisect costs about 80 lines. Deferred to R3 because switches work. |
| Corpus run in Syntax CI | Rely on extension authors to notice breakage | High compatibility is a stated owner priority; only Syntax CI sees a breaking host change before release. |

---

## 13. Changes to sibling designs

| Design | Change | Why |
|---|---|---|
| 01 section 10.4 | Boot sentinel becomes the per-session journal (5.1) with Web Locks; `unattributedDeaths` is derived from history, not stored. | Races and multi-tab false positives. |
| 01 section 10.5 | `RuntimeHooks.onRuntimeFailure` returns `Response` from `decide()` (adds `inline`, `rollback`), and `source` becomes `IncidentKind`. `decideMode` becomes `decideStart` (5.3). | One policy covers runtime, startup and updates. |
| 01 section 7.3 | Activation slow at 10 s (kept), stopped at 60 s (from 08). | 01 never stops a hung activation. |
| 01 section 7.6 | Rollback is defined by probation (6.3), not only by the first activation. | 08 row 73 needs first-session failures to roll back. |
| 02 section 4.3 | The failure ledger is `reliability/incidents.ts`; `invokeExtension` is named `invokeExtension` (owner: rename plugins to extensions; "mod" stays out of learner copy). | Naming consistency with 01's `ExtensionBoundary`. |
| 02 section 5.1 | Add `data.version` and `data.migrate` to the definition; `previousVersion` remains informational. | 6.4. |
| 02 section 5.17 | Error codes join the single catalogue (9.3). | One registry. |
| 04 section 8, 05 section 6.7 | Codes become readable (9.3); runner matrix fixed (10.2). | One registry, owner's matrix. |
| 05 section 6.13 | `--json` is JSON lines ending with the `CliResult` envelope (9.4); add `syntax doctor` (8.4). | Merge of 05 and 08. |
| 08 rows 30, F3 | "Stopped again" depends on the same `buildHash`, not on a 60 s window. | Simpler and more accurate. |
| 08 section 6.4 | Boot journal layout replaced by 5.2. Subjects list gains `session` and `bisect` (08 already uses `session.crashed`). | Consistency. |

Naming still to settle across designs (not mine to decide): extension id format (01 short ids, 05 `publisher.name`, 08 `syntax:draw`); this file uses 05's `syntax.draw` for extension ids and `syntax.draw:clear` for contributions. The manifest dependency field is `requires`.

---

## 14. Exact files

Core (`syntax`):

```
index.html                                   inline recovery script (about 40 lines), static recovery markup
src/core/messages.ts                         catalogue (08) + repeat copy + codes in 9.1
src/core/events.ts                           event names (08) + session.*, bisect.*, extension.global.changed
src/core/logger.ts                           SyntaxEvent logger (08); initGlobalErrorCapture moves to capture.ts
src/extensions/reliability/
  types.ts                                   Incident, Attribution, Response, ExtensionHealth, Probation
  journal.ts                                 per-session keys, session lock, step brackets, decideStart()
  capture.ts                                 window error and unhandledrejection, boundary de-dup, attribution
  invoke.ts                                  invokeExtension / invokeExtensionAsync with timing and journal steps
  incidents.ts                               in-memory ledger, storm counter, toast de-dup, event emission
  policy.ts                                  decide(incident, health, context) (table 4.1)
  health.ts                                  persisted health transitions, same-build rule
  visibleState.ts                            visibleState()
  present.ts                                 Sonner toasts, inline fallbacks props, Inspect deep links
  compat.ts                                  checkCompatibility()
  globals.ts                                 watch list, attribution, restore on disable
  perf.ts                                    Long Animation Frames observer, EXT_JANK aggregation
  probe.ts                                   health probe (02 section 3.4)
  report.ts                                  crash report and bug report builders (08 sections 6.8, 6.9)
  snapshot.ts                                window.__syntax, diagnostics(), doctor() checks
  bisect.ts                                  (milestone R3)
src/extensions/storage/
  db.ts, installs.ts                         (01) + health, trial, tombstone fields
  migrate.ts                                 data migrations, snapshots, downgrade rule
  courseData.ts                              deleteCourseData(): the only deleter of data and progress
  gc.ts                                      unreachable revisions, tombstones, snapshot and quarantine pruning
  tabs.ts                                    Web Lock helpers, BroadcastChannel
src/ui/SafeModeScreen.tsx                    (08 F10 copy; layout 07)
src/ui/settings/DiagnosticsSection.tsx       crash reports, Copy diagnostics, Export saved data, Find a problem extension
tests/unit/reliability/*.test.ts
tests/fixtures/extensions/faulty/            (08) + faults in 10.3
tests/e2e/reliability.test.mjs
tests/corpus/run.mjs                         official and pinned community extensions against this build
```

Deleted by this design (with 01): `src/extensions/diagnostics.ts`, the boot guard in `src/extensions/store.ts:8-38`, `mods/host.tsx` sentinel and quarantine paths.

SDKs (`syntax-sdks`):

```
packages/test/
  src/contract/*.ts                          C01 to C12
  src/runner/logic.ts                        tier 1
  src/runner/browser.ts                      tier 2 and the matrix
  src/driver.ts                              LessonDriver types (04 section 8.2)
  src/fixtures.ts                            Playwright Test fixtures for tests/*.test.ts (05)
packages/cli/src/commands/doctor.ts          syntax doctor
```

---

## 15. Milestones (each perfected before the next)

| Milestone | Contents | Exit check |
|---|---|---|
| R1 Contain | types, capture, invoke, incidents, policy, health, visibleState, present, journal, decideStart, Safe Mode, recovery page, catalogue entries | R1 to R13, R34 |
| R2 Protect data | install transaction, GC, probation, migrations, snapshots, quarantine, tabs, compat | R14 to R24, R26 |
| R3 Explain | globals, perf, probe, report additions, snapshot, in-browser doctor, `syntax doctor`, bisect | R25, R27 to R29, R33 |
| R4 Prove | `@syntax/test` contract and runner unification, corpus CI | R30 to R32 |

---

## 16. Owner questions

1. **A fresh install that fails on its first start:** undo the install and say "Nothing was changed" (recommended), or keep it as "Stopped after a problem" so the person can inspect it there?
2. **Compatibility gate:** when a Syntax change breaks a community extension in the corpus run, should that block the Syntax release (strongest compatibility promise) or only warn and notify the author? Recommended: block for official extensions, warn for community ones during alpha.
3. **Automatic Safe Mode threshold:** two failed starts in a row (recommended, avoids Safe Mode after one unlucky crash) or one?
4. **Guided search for a broken extension (bisect):** worth building in this phase, or after the core is proven? Recommended: after (milestone R3).

---

## 17. Sources

Code read: `src/extensions/mods/{activation.ts,host.tsx,repository.ts}`, `src/extensions/native/runtime.ts` (activation timeout), `src/extensions/manager.ts` (boot guard use), `src/extensions/store.ts` (boot counter, safe mode parsing), `src/extensions/diagnostics.ts`, `src/core/logger.ts` (global capture), `src/core/ErrorBoundary.tsx`, and a search of `src/` for `BroadcastChannel` and `navigator.locks`.

Designs read: BRIEF sections 0 to 8; 01 sections 1 to 4, 7 to 16; 02 sections 0 to 4, 5.1, 5.11, 5.17, 6.4 to 7.6, 11, 12; 04 sections 6.5 and 8; 05 sections 6.7, 6.8, 6.13, 8.2 to 8.4; 08 in full.

External (searched this session; summaries from search results unless noted):
- VS Code extension bisect: [VS Code blog, "Resolving extension issues with bisect"](https://code.visualstudio.com/blogs/2021/02/16/extension-bisect).
- React error boundary limits: [legacy React docs, Error Boundaries](https://legacy.reactjs.org/docs/error-boundaries.html); React 19 `onCaughtError` and `onUncaughtError` root options were described by secondary sources only (unverified against react.dev), and Syntax is on React 18.
- Long Tasks: [W3C Long Tasks API](https://w3c.github.io/longtasks/), [MDN TaskAttributionTiming](https://developer.mozilla.org/en-US/docs/Web/API/TaskAttributionTiming).
- Long Animation Frames: [W3C LoAF](https://www.w3.org/TR/long-animation-frames/), [MDN PerformanceScriptTiming](https://developer.mozilla.org/en-US/docs/Web/API/PerformanceScriptTiming), [Chrome guidance](https://developer.chrome.com/docs/modern-web-guidance/guides/performance/identify-heavy-scripts).
- Obsidian Restricted mode (formerly Safe mode) blocks all community plugin code; Obsidian has no automatic safe startup, and users recover by editing `community-plugins.json` per forum threads: [Obsidian help, Plugin security](https://obsidian.md/help/plugin-security), [forum request for a safe startup option](https://forum.obsidian.md/t/option-for-safe-startup-or-restricted-launch-if-a-community-plugin-is-preventing-normal-launch/59554). Lesson taken: Syntax must decide Safe Mode automatically, which Obsidian does not.
- Forge crash reports and suspected mods: observed in [Forge forum threads](https://forums.minecraftforge.net/topic/86160-crash-report-doesnt-identify-culprit-mod) (suspects listed with id, version and issue URL, or "NONE"); no official format page found.
- Fabric dependency failures ("Incompatible mods found", hard dependency reasons per mod) and dependency kinds: [Fabric docs, fabric.mod.json](https://docs.fabricmc.net/develop/loader/fabric-mod-json), [Fabric discussion #1878](https://github.com/orgs/FabricMC/discussions/1878). The exact error screen wording was not found in official docs.
- VS Code "Extension host terminated unexpectedly 3 times within the last 5 minutes": seen only in issue and forum reports such as [vscode-remote-release #10902](https://github.com/microsoft/vscode-remote-release/issues/10902); used only as precedent for "stop retrying after repeats".
