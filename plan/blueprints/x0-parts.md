# Blueprint: Parts and slots for mods (Slice X0)

## Purpose

Slice X0 builds the moddable screen foundation for Syntax (Layer 0 and the recovery parts of Layer 2 of the extension system plan) inside `src/site/slots/`. Screens keep their static layouts inline inside versioned `<Part>` wrappers and expose list-driven `<Slot>` areas backed by one typed target map in code. Host styled pieces and a host `<Portal>` let mods look native without global CSS, and broken or looping mods are contained, logged, auto-disabled, or quarantined on the next load.

This slice is not for packaging `.syntax` zip files, service-worker loading, the Add/Manage extension screens, the CLI kit, or MCP tools (those belong to slices X1 through X6).

## Files added

| File | Why it exists |
|---|---|
| `src/site/slots/targets.ts` | Single source of truth for every versioned target (`<screen>.<part>@<major>`). Exports `TargetModels`, `TARGETS` (`as const`), derived union types (`SlotTargetId`, `PartTargetId`, `HideableTargetId`, `TokenTargetId`), `TARGET_ID_PATTERN`, `listTargets()`, and `formatTargetCatalogMarkdown()` so documentation and tools read the live catalog from code. |
| `src/site/slots/Part.tsx` | React runtime primitives: `<Part>`, `<Slot>`, `<ModStatusBar>`, `ModContext`, per-mod error boundary (`ModBoundary`), boot-mark render guard (`GuardedRender`), and wrapper child probe (`WrapChildrenProbe`). Every mod root carries `data-extension="<modId>"`. |
| `src/site/slots/modStatus.css` | Styles for `[data-extension]` layout containment (`contain: layout; position: relative; z-index: 0`), portal overlay container, and calm token-backed `ModStatusBar` notices (safe mode with exit button, crash/runtime/hang faults, and part conflicts). |
| `src/site/slots/ui.tsx` | Host styled pieces exported from one module for mod authors and small models: `CoverFrame`, `Badge`, `IslandCard`, and `Portal` (mounts dialogs and popovers while preserving `data-extension`). |
| `src/site/slots/ui.css` | Styles for `CoverFrame`, `Badge`, `IslandCard`, and demo mod layout built strictly from `--sx-*` tokens in light and dark modes. |
| `src/site/slots/demoMods.tsx` | Dev, Beta, and local-only demo mods activated via `?mods=...` (`demo`, `island`, `wrapper`, `crash`, `loop`, `conflict`). Never loads on Stable. |
| `src/site/slots/index.ts` | Single barrel re-exporting the public mod API, target catalog helpers, and host styled pieces. |
| `src/site/__tests__/parts.test.tsx` | Vitest unit and DOM tests covering the registry, target ID format and catalog generation, unified conflict rule (`replace`, `hide`, `wrap`, `tokens`), auto-disable on render crash, global `error` and `unhandledrejection` handlers, boot-mark stack and 3-second stability heartbeat, safe mode (`?safe=1` and `#/?safe`, sessionStorage latch, exit), `[data-extension]` containment, host UI pieces and `Portal`, and dev-only demo mod gating. |
| `scripts/verify-site-x0.mjs` | Playwright verification script run in both Chromium and Firefox covering crash containment, post-mount loop hang recovery and quarantine, safe mode, fixed-overlay containment, and 1440x900 + 390x844 screenshots. |

## Files modified

| File | Why |
|---|---|
| `src/site/slots/registry.ts` | Replace the append-only legacy slot registry with the unified parts-and-slots registry (`defineMod`, `add`, `replace`, `wrap`, `hide`, `tokens`, `registerMod`, unified conflict resolution, crash and runtime-error auto-disable, boot-mark stack and 3-second stability heartbeat, safe mode latch and exit). Remove legacy `registerSlot` / `clearSlots` so there is only one system. |
| `src/site/slots/Slot.tsx` | Re-export `Slot`, `Part`, and `ModStatusBar` from `./Part` so existing imports resolve through the unified registry. |
| `src/main.tsx` | Call `initPartsBootGuard()` synchronously before React mounts so safe mode is latched, stuck boot marks are quarantined, and global error handlers are active before any mod runs. |
| `src/site/SiteApp.tsx` | Register dev-only demo mods when `?mods=...` is present on Dev, Beta, or local builds, and pass safe mode awareness into `SiteFrame`. |
| `src/site/frame/SiteFrame.tsx` | Mount `<ModStatusBar />` once inside `<main>` so safe-mode, crash, runtime-error, quarantine, and conflict notices appear on every screen. |
| `src/site/frame/DesktopBar.tsx` | Wrap desktop navigation inline inside `<Part id="frame.nav@1">` and update `frame.bar.end` to `<Slot id="frame.bar.end@1" model={{}} />`. |
| `src/site/frame/PhoneFrame.tsx` | Wrap phone bottom navigation inline inside `<Part id="frame.phone-nav@1">` and update `frame.bar.end` to `<Slot id="frame.bar.end@1" model={{}} />`. |
| `src/site/library/LibraryPage.tsx` | Wrap inline Library parts in `<Part>` (`library.add-button@1`, `library.strip@1`, `library.grid@1`, `library.card.cover@1`) and update slots (`library.before-grid@1`, `library.card.badge@1`). |
| `src/site/home/HomePage.tsx` | Keep Home's static layout inline inside `<Part>` (`home.welcome@1`, `home.lead@1`, `home.activity@1`), expose `<Slot id="home.islands@1" model={...} />` so mods can add islands, and update `home.after-lead@1` and `home.end@1`. |
| `src/site/home/home.css` | Add `.sx-home-islands` layout rule so added Home islands match Home's vertical spacing. |
| `src/site/components/CourseCover.tsx` | Update `library.card.badge` slot to `<Slot id="library.card.badge@1" model={{ course }} />`. |
| `src/site/settings/SettingsPage.tsx`, `ExtensionsPage.tsx`, `AddPage.tsx`, `src/site/welcome/WelcomePage.tsx`, `src/site/search/SearchPanel.tsx` | Migrate existing `<Slot name="...">` call sites to typed `<Slot id="...@1" model={...} />`. |
| `src/site/__tests__/frame.test.tsx`, `home.test.tsx`, `library.test.tsx`, `search-welcome.test.tsx`, `settings-area.test.tsx`, `clean-slate.test.tsx` | Migrate slot isolation tests from removed `registerSlot` / `clearSlots` to `defineMod` / `add` / `registerMod` / `resetPartsRegistry`. |

## Public API

### Single-source target catalog (`src/site/slots/targets.ts`)

Every target ID follows `<screen>.<part>@<major>` (checked by `TARGET_ID_PATTERN`) and is declared once in `TARGETS` alongside its typed model in `TargetModels`. The union subsets (`SlotTargetId`, `PartTargetId`, `HideableTargetId`, `TokenTargetId`) are derived from `typeof TARGETS` with no separate hand list. Docs and tools read the catalog through `listTargets()` and `formatTargetCatalogMarkdown()`.

### Registry and contribution helpers (`src/site/slots/registry.ts`)

- `defineMod(def: ModDefinition): ModDefinition` (`{ id, name, version?, sourceUrl?, core?, contributions }`)
- `add<T extends SlotTargetId>(target: T, render: ComponentType<TargetModels[T]>, opts?: { order?: number }): AddContribution<T>`
- `replace<T extends PartTargetId>(target: T, render: ComponentType<TargetModels[T]>): ReplaceContribution<T>`
- `wrap<T extends PartTargetId>(target: T, render: ComponentType<{ model: TargetModels[T]; children: ReactNode }>, opts?: { order?: number }): WrapContribution<T>`
- `hide<T extends HideableTargetId>(target: T): HideContribution<T>`
- `tokens<T extends TokenTargetId>(target: T, tokenMap: TokenMap): TokensContribution<T>`
- `registerMod(def: ModDefinition): () => void`
- `unregisterMod(modId: string): void`
- `reportModCrash(modId, modName, modVersion, target, operation, error): void`
- `reportModRuntimeError(modId, modName, modVersion, source, error): void`
- `reportWrapDroppedChildren(modId, modName, modVersion, target): void`
- `reenableMod(modId: string): void`
- `selectPartWinner(target: PartTargetId, modId: string): void` (also exported as `selectReplacementWinner`)
- `getResolvedPart<T extends PartTargetId>(target: T): ResolvedPart<T>`
- `getResolvedSlot<T extends SlotTargetId>(target: T): ResolvedSlot<T>`
- `getModSystemSnapshot(): ModSystemSnapshot`
- `subscribeMods(listener: () => void): () => void`
- `initPartsBootGuard(urlOverride?: { search?: string; hash?: string }): void`
- `exitSafeMode(): void`
- `isSafeModeUrl(search: string, hash?: string): boolean`
- `pushModInflight(modId, modName, modVersion, target): number`
- `popModInflight(frameId: number): void`
- `attributeErrorToMod(input: { error?: unknown; filename?: string; message?: string }): ModAttribution | null`
- `installGlobalModErrorHandlers(): () => void`
- `resetPartsRegistry(opts?: { includeCore?: boolean }): void`

### Rendering primitives (`src/site/slots/Part.tsx`)

- `Part<T extends PartTargetId>({ id, model, children, className?, asSpan? })`
- `Slot<T extends SlotTargetId>({ id, model, className? })`
- `ModStatusBar({ hideSafeModeNotice? })`
- `ModContext` and `useCurrentMod()`

### Host styled pieces (`src/site/slots/ui.tsx`)

- `CoverFrame({ hue?, className?, style?, children, 'data-testid'? })`
- `Badge({ tone?, className?, children, 'data-testid'? })`
- `IslandCard({ title, subtitle?, badge?, action?, children?, className?, 'data-testid'? })`
- `Portal({ children, modId?, container?, className?, 'data-testid'? })`

### Dev-only demo mods (`src/site/slots/demoMods.tsx`)

- `DEMO_MODS`: `island` (`demo.home-island`), `wrapper` (`demo.library-wrapper`), `crash` (`demo.crash`), `loop` (`demo.loop`), `conflict-a` (`demo.conflict-a`), `conflict-b` (`demo.conflict-b`).
- `parseDemoModKeys(search: string, hash?: string): string[]` (expands `demo` to `['island', 'wrapper']` and `conflict` to `['conflict-a', 'conflict-b']`).
- `installDevDemoMods(channel: SyntaxChannel, urlOverride?: { search?: string; hash?: string }): () => void` (no-op on `stable`).

## Key rules and edge cases

1. **Deterministic ordering for `add` and `wrap`**: Contributions sort by `(order ?? 0)` ascending, then `modId` lexicographically, then registration sequence. Wrappers compose outside-in so the lowest `order` wraps outermost.
2. **One conflict rule for `replace`, `hide`, `wrap`, and `tokens`**:
   - `hide` is treated as an exclusive override alongside `replace`. Any combination of 2 or more active mods claiming `replace` or `hide` on the same part enters one conflict pool where the first registered mod wins by default and the learner can switch live via `ModStatusBar`.
   - When one mod calls `hide` and another calls `wrap` on the same part, they enter the same conflict pool so `hide` cannot silently erase a wrapper. If `hide` wins, the part renders `null` and the user can switch to the wrapper mod; if the wrapper mod wins, the part stays visible with the wrapper active.
   - When multiple mods set the same `--sx-*` token key on a part, first registered wins per key (matching `replace` and `hide`), and colliding mods enter conflict reporting with a live switch.
   - If a `wrap` contribution renders without mounting its `{children}`, `WrapChildrenProbe` emits a `mod.wrap_dropped_children` warning naming the mod and target.
3. **Validation at registration**: `registerMod` checks every contribution against `TARGETS` (known target, `add` only on slots, `replace`/`wrap`/`hide` only on parts, `hide` only when `allowHide` is true, `tokens` only when `allowTokens` is true and only `--sx-*` keys). Invalid mods are disabled immediately with an `invalid-contribution` fault and error log.
4. **DOM containment and Portal**: Every non-core mod root carries `data-extension="<modId>"` styled with `contain: layout; position: relative; z-index: 0`. There is no opt-in global CSS mode. `<Portal>` mounts dialogs and popovers into `document.body` (or a given container) while keeping `data-extension="<modId>"` and staying below the host top bar z-index so shell navigation remains clickable.
5. **Crash containment and global error attribution**:
   - Every non-core contribution renders inside `<ModBoundary>` and `<GuardedRender>`. On render throw, `ModBoundary` pops its inflight frame and calls `reportModCrash`, auto-disabling the mod, restoring default UI immediately, showing a notice in `ModStatusBar` with `"Turn back on"`, and logging `mod.render_crash`.
   - Global `error` and `unhandledrejection` handlers inspect the active inflight stack, `/ext/<id>/` or `/mods/<id>/` frames, registered `sourceUrl`s, and mod markers. When a runtime error or rejection attributes to an active mod, Syntax auto-disables it, shows a notice, and logs `mod.runtime_error`.
6. **Boot-mark stack and 3-second stability heartbeat**:
   - `pushModInflight` pushes a unique frame onto an in-flight stack and adds the mod to `pendingStability`, persisting both to `localStorage` under `syntax.mods.inflight.v1`.
   - `GuardedRender` wraps the mod component as its parent so the mod's own `useEffect` runs before `GuardedRender`'s `useEffect` calls `popModInflight(frameId)`. Nested mods pop only their own frame ID, never clearing an ancestor's frame.
   - After commit, `pendingStability` stays armed in `localStorage` until a 3-second (`3000 ms`) timer heartbeat fires and proves the main thread stayed responsive (or until a clean `pagehide`/`beforeunload` event fires on normal navigation/reload).
   - If a mod freezes the tab during render, inside a nested `useEffect`, or in a post-mount timer (`setTimeout`/`requestAnimationFrame`), the heartbeat and unload handlers never run. On the next load, `initPartsBootGuard()` reads the persisted boot mark synchronously before any mod runs, quarantines the stuck mod(s) in `syntax.mods.quarantine.v1`, disables them, logs `mod.hang_recovered`, and shows `"<Mod Name> froze the page and was turned off."` with `"Turn back on"`.
7. **Safe mode**:
   - `initPartsBootGuard()` runs synchronously before React mounts and checks both `window.location.search` (`?safe`, `?safe=1`) and `window.location.hash` (`#/?safe`, `#/...?safe=1`), as well as `sessionStorage` (`syntax.mods.safe-mode.v1`).
   - When triggered from the URL, safe mode latches in `sessionStorage` for the tab so navigation does not drop it.
   - All non-core mods are skipped while core screens render inline as normal.
   - `ModStatusBar` shows `"Started without extensions (safe mode)."` with a `"Restart with extensions on"` button that calls `exitSafeMode()`, clearing the sessionStorage latch and URL safe parameter.

## Structured log events (`scope: 'mods'`)

Every log entry uses `src/site/log.ts` and includes `modId`, `modName`, `version`, `target`, `step`, and `cause` where applicable:

| Event | Level | When emitted |
|---|---|---|
| `mod.registered` | `info` | A valid non-core mod is registered (`targets` lists `op:target` pairs). |
| `mod.invalid_contribution` | `error` | Registration rejected due to unknown target, wrong op, non-hideable part, or non-`--sx-*` token. |
| `mod.render_crash` | `error` | A mod threw during render and was auto-disabled. |
| `mod.runtime_error` | `error` | Global `error` or `unhandledrejection` attributed to a mod and auto-disabled it. |
| `mod.hang_recovered` | `error` | `initPartsBootGuard()` found an unclosed inflight stack or unconfirmed stability mark and quarantined the mod. |
| `mod.part_conflict` | `warn` | Multiple active mods conflict on a part (`replace`, `hide`, `wrap`, or colliding `--sx-*` tokens). |
| `mod.wrap_dropped_children` | `warn` | A `wrap` contribution mounted without rendering its `{children}`. |
| `mod.safe_mode` | `info` | Safe mode was activated from the URL or session latch. |
| `mod.safe_mode_exited` | `info` | The user exited safe mode. |

## Dependencies

- **Depends on**: React (`useSyncExternalStore`, `Component`, `createContext`, `useContext`), `react-dom` (`createPortal`), `src/site/log.ts`, `src/site/channel.ts`, `src/site/theme/tokens.css`, `src/site/components/courseCover.css`, and screen model types.
- **May depend on this**: Every screen in `src/site/`, dev demo mods, and future extension slices (X1 loader, X2 Add/Manage screens, X3 `@syntax/kit`).

## Alternatives considered

1. **Keeping the old `registerSlot` registry beside the new `parts` registry**: Rejected. Two registries double the concepts an author or maintainer must hold and violate `plan/PROCESS.md` stop sign 8. Growing `src/site/slots/` into one typed system keeps one path for every screen.
2. **Refactoring static Home sections into core plugins (`homeIslands.tsx`)**: Rejected after Council Critic 6.4. Static screens stay inline inside `<Part>` so empty, loading, and error states stay readable and zero extra context plumbing is needed. Home exposes `<Slot id="home.islands@1">` so mods can add islands cleanly.
3. **Declarative screen tree (`tree`) or worker-isolated UI (`worker`)**: Rejected based on the MU2 trial (`MU2/TRIAL.md`). `tree` doubled screen wiring lines and needed `NoInfer` workarounds; `worker` was 2.8x slower at 400 courses, flashed default covers asynchronously, and blocked real React components.

## Tests

1. **Vitest (`src/site/__tests__/parts.test.tsx`)**:
   - Registry operations (`add`, `replace`, `wrap`, `hide`, `tokens`) and runtime validation errors.
   - Versioned target IDs (`<screen>.<part>@<major>`) and single-source catalog helpers (`listTargets`, `formatTargetCatalogMarkdown`).
   - Deterministic `add` / `wrap` ordering by `order` then `modId`.
   - Unified conflict rule: `replace` vs `replace`, `hide` vs `replace`, `hide` vs `wrap`, colliding `--sx-*` tokens, live winner switching, and `wrap` omitting `{children}` warning.
   - Auto-disable on render crash and global `error` / `unhandledrejection` handlers with stack attribution.
   - Boot-mark in-flight stack (nested mods where child pops before parent hangs) and 3-second stability heartbeat (post-mount timer loop quarantined on next load, responsive 3-second window clears boot mark, clean `pagehide` clears pending stability).
   - Safe mode from `?safe=1` and `#/?safe`, `sessionStorage` latch across boot, and `exitSafeMode()` recovery button.
   - `[data-extension]` root attribute and CSS containment, host `<Portal>` keeping `data-extension`, and host styled pieces (`CoverFrame`, `Badge`, `IslandCard`).
   - Dev-only demo mod gating on `dev`, `beta`, `local` and complete block on `stable`.
2. **Playwright in Chromium and Firefox (`scripts/verify-site-x0.mjs`)**:
   - Crash case (`?mods=demo,crash` on Library): native covers restored, filter strip works, crash notice names the mod, structured `mod.render_crash` logged.
   - Post-mount loop case (`?mods=loop` on Library): live tab freezes after mount, reopen recovers via boot mark, quarantines `Infinite Loop Mod`, shows notice naming it, and keeps the Library interactive.
   - Safe mode (`?safe=1` and `#/?safe` with `mods=demo`): mods skipped, sessionStorage latch persists across navigation, clicking `"Restart with extensions on"` exits safe mode.
   - Containment check: a `position: fixed; inset: 0; z-index: 99999` element inside `[data-extension]` does not block clicking the host top bar.
   - Screenshots at `1440x900` and `390x844` saved to `C:/Users/thetj/syntax-next-planning/scratch/X0/shots/`.
