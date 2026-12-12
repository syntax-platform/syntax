# Blueprint: Parts and slots for mods (Slice X0)

## Purpose

Slice X0 builds the moddable screen foundation for Syntax (Layer 0 and the recovery parts of Layer 2 of the extension system plan) inside `src/site/slots/`. Screens keep their static layouts inline inside versioned `<Part>` wrappers and expose list-driven `<Slot>` areas backed by one typed target map in code. Host styled pieces and a host `<Portal>` let mods look native without global CSS, and broken or looping mods are contained, logged, auto-disabled, or quarantined on the next load.

This slice is not for packaging `.syntax` zip files, service-worker loading, the Add/Manage extension screens, `sonner` toast migration (deferred to X1/X2 alongside the loader and Manage screen; X0 uses the inline token-backed `<ModStatusBar>`), the CLI kit, or MCP tools.

## Files added

| File | Why it exists |
|---|---|
| `src/site/slots/targets.ts` | Single source of truth for every versioned target (`<screen>.<part>@<major>`). Exports `TargetModels`, `TARGETS`, derived union types (`SlotTargetId`, `PartTargetId`, `HideableTargetId`, `TokenTargetId`), `TARGET_ID_PATTERN`, and `listTargets()` so documentation and tools read the live catalog from code. |
| `src/site/slots/Part.tsx` | React runtime primitives: `<Part>`, `<Slot>`, `<ModStatusBar>`, `ModContext`, `useCurrentMod`, per-mod error boundary (`ModBoundary`), boot-mark render guard (`GuardedRender`), and unified `<ModHost>`. Every mod root carries `data-extension="<modId>"`. |
| `src/site/slots/modStatus.css` | Styles for `[data-extension]` layout containment (`contain: layout; position: relative; z-index: 0`), portal overlay container, and calm token-backed `ModStatusBar` notices (safe mode with exit button, crash/runtime/hang/invalid faults, and part conflicts). |
| `src/site/slots/ui.tsx` | Host styled pieces exported from one module for mod authors and small models: `CoverFrame`, `Badge`, `IslandCard`, and `Portal` (mounts dialogs and popovers while preserving `data-extension`). |
| `src/site/slots/ui.css` | Styles for `CoverFrame`, `Badge`, and `IslandCard` built strictly from `--sx-*` tokens in light and dark modes. |
| `src/site/slots/demoMods.tsx` | Dev, Beta, and local-only demo mods lazy-loaded only when `?mods=...` is present (`demo`, `island`, `wrapper`, `crash`, `loop`, `conflict`). Kept out of the Stable bundle. |
| `src/site/slots/demoMods.css` | Styles for the lazy-loaded demo mods so demo CSS is never bundled into Stable. |
| `src/site/slots/index.ts` | Public mod API barrel re-exporting target types, contribution helpers, `<Part>`/`<Slot>`/`<ModStatusBar>`, and host styled pieces. |
| `src/site/__tests__/parts.test.tsx` | Vitest unit and DOM tests covering the registry, target ID format and `listTargets()`, unified conflict rule, non-Error throws, crash boot-mark cleanup, global `error`/`unhandledrejection` attribution, deduplicated boot-mark writes, boot-mark stack and 3-second stability heartbeat, safe mode (`?safe=1` and `#/?safe`, sessionStorage latch, exit), `[data-extension]` containment, host UI pieces and `Portal`, and dev-only demo mod gating. |
| `scripts/verify-site-x0.mjs` | Playwright verification script run in both Chromium and Firefox covering crash containment, post-mount loop hang recovery and quarantine, safe mode, fixed-overlay containment, and 1440x900 + 390x844 screenshots. |

## Files modified

| File | Why |
|---|---|
| `src/site/slots/registry.ts` | Replace the append-only legacy slot registry with the unified parts-and-slots registry (`defineMod`, `add`, `replace`, `wrap`, `hide`, `tokens`, `registerMod`, unified conflict resolution, crash and runtime-error auto-disable, deduplicated boot-mark stack and 3-second stability heartbeat, safe mode latch and exit). Remove legacy `registerSlot` / `clearSlots` and the old `Slot.tsx` shim so there is only one system. |
| `src/main.tsx` | Call `initPartsBootGuard()` synchronously before React mounts so safe mode is latched, stuck boot marks are quarantined, and global error handlers are active before any mod runs. |
| `src/site/SiteApp.tsx` | Lazy-load `demoMods.tsx` via dynamic `import()` only when `channel !== 'stable'` and `?mods=` is present in the initial URL so demo mods stay out of Stable builds. |
| `src/site/frame/SiteFrame.tsx` | Mount `<ModStatusBar hideSafeModeNotice={startedWithoutExtensions} />` once inside `<main>` so safe-mode, crash, runtime-error, quarantine, and conflict notices appear on every screen without duplicating the legacy `startedWithoutExtensions` strip. |
| `src/site/frame/DesktopBar.tsx` | Wrap desktop navigation inline inside `<Part id="frame.nav@1">` and update `frame.bar.end` to `<Slot id="frame.bar.end@1" model={{}} />`. |
| `src/site/frame/PhoneFrame.tsx` | Wrap phone bottom navigation inline inside `<Part id="frame.phone-nav@1">` and update `frame.bar.end` to `<Slot id="frame.bar.end@1" model={{}} />`. |
| `src/site/library/LibraryPage.tsx` | Wrap inline Library parts in `<Part>` (`library.add-button@1`, `library.strip@1`, `library.grid@1`, `library.card.cover@1`) and update slots (`library.before-grid@1`, `library.card.badge@1`). |
| `src/site/home/HomePage.tsx` | Keep Home's static dashboard layout inline inside `<Part>` (`home.welcome@1`, `home.lead@1`, `home.activity@1`), expose `<Slot id="home.islands@1" model={...} />` so mods can add islands, and update `home.after-lead@1` and `home.end@1`. |
| `src/site/home/home.css` | Add `.sx-home-islands` layout rule so added Home islands match Home's vertical spacing. |
| `src/site/components/CourseCover.tsx` | Update `library.card.badge` slot to `<Slot id="library.card.badge@1" model={{ course }} />` imported from `../slots/Part`. |
| `src/site/settings/SettingsPage.tsx`, `ExtensionsPage.tsx`, `AddPage.tsx`, `src/site/welcome/WelcomePage.tsx`, `src/site/search/SearchPanel.tsx` | Migrate existing `<Slot name="...">` call sites to typed `<Slot id="...@1" model={...} />` imported from `../slots/Part`. |
| `src/site/__tests__/frame.test.tsx`, `home.test.tsx`, `library.test.tsx`, `search-welcome.test.tsx`, `settings-area.test.tsx`, `clean-slate.test.tsx` | Migrate slot isolation tests from removed `registerSlot` / `clearSlots` to `defineMod` / `add` / `registerMod` / `resetPartsRegistry`. |

## Public API

### Single-source target catalog (`src/site/slots/targets.ts`)

Every target ID follows `<screen>.<part>@<major>` (checked by `TARGET_ID_PATTERN`) and is declared once in `TARGETS` alongside its typed model in `TargetModels`. The union subsets (`SlotTargetId`, `PartTargetId`, `HideableTargetId`, `TokenTargetId`) are derived directly from the single typed map with no hand list. `listTargets(screen?)` returns the generated catalog.

### Registry and contribution helpers (`src/site/slots/registry.ts`)

- Mod authoring helpers (re-exported by `src/site/slots/index.ts`):
  - `defineMod(def: ModDefinition): ModDefinition` (`{ id, name, version?, contributions }`)
  - `add<T extends SlotTargetId>(target: T, render: ComponentType<TargetModels[T]>, opts?: { order?: number }): AddContribution<T>`
  - `replace<T extends PartTargetId>(target: T, render: ComponentType<TargetModels[T]>): ReplaceContribution<T>`
  - `wrap<T extends PartTargetId>(target: T, render: ComponentType<{ model: TargetModels[T]; children: ReactNode }>, opts?: { order?: number }): WrapContribution<T>`
  - `hide<T extends HideableTargetId>(target: T): HideContribution<T>`
  - `tokens<T extends TokenTargetId>(target: T, tokenMap: TokenMap): TokensContribution<T>`
  - `registerMod(def: ModDefinition): () => void`
  - `unregisterMod(modId: string): void`
- Host runtime, boot guard, and recovery API (imported directly from `src/site/slots/registry.ts`):
  - `MOD_INFLIGHT_STORAGE_KEY`, `MOD_QUARANTINE_STORAGE_KEY`, `MOD_SAFE_MODE_STORAGE_KEY`, `STABILITY_HEARTBEAT_MS`
  - `initPartsBootGuard(urlOverride?: { search?: string; hash?: string }): void`
  - `exitSafeMode(): void`
  - `isSafeModeUrl(search: string, hash?: string): boolean`
  - `pushModInflight(modId, modName, modVersion, target): number`
  - `popModInflight(frameId: number): void`
  - `getInflightModStack(): readonly BootFrame[]`
  - `attributeErrorToMod(input: { error?: unknown; filename?: string; message?: string }): ModAttribution | null`
  - `installGlobalModErrorHandlers(): () => void`
  - `reportModCrash(modId, modName, modVersion, target, operation, error: unknown): void`
  - `reportModRuntimeError(modId, modName, modVersion, source, error: unknown): void`
  - `reportWrapDroppedChildren(modId, modName, modVersion, target): void`
  - `dismissModFault(modId: string): void`
  - `reenableMod(modId: string): void`
  - `selectPartWinner(target: PartTargetId, modId: string): void`
  - `getResolvedPart<T extends PartTargetId>(target: T): ResolvedPart<T>`
  - `getResolvedSlot<T extends SlotTargetId>(target: T): ResolvedSlot<T>`
  - `getModSystemSnapshot(): ModSystemSnapshot`
  - `subscribeMods(listener: () => void): () => void`
  - `resetPartsRegistry(): void`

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

### Dev-only demo mods (`src/site/slots/demoMods.tsx`, lazy-loaded)

- `DEMO_MODS`, `demoHomeIslandMod`, `demoLibraryWrapperMod`, `demoCrashMod`, `demoLoopMod`, `demoConflictAlphaMod`, `demoConflictBetaMod`
- `isDemoModsAllowed(channel: SyntaxChannel): boolean`
- `parseDemoModKeys(search: string, hash?: string): string[]`
- `installDevDemoMods(channel: SyntaxChannel, urlOverride?: { search?: string; hash?: string }): () => void`

## Key rules and edge cases

1. **Deterministic ordering for `add` and `wrap`**: Contributions sort by `(order ?? 0)` ascending, then `modId` lexicographically, then registration sequence. Wrappers compose outside-in so the lowest `order` wraps outermost.
2. **One conflict rule for `replace`, `hide`, and `wrap`**:
   - `hide` is treated as an exclusive override alongside `replace`. Any combination of 2 or more active mods claiming `replace` or `hide` on the same part enters one conflict pool where the first registered mod wins by default and the learner can switch live via `ModStatusBar`.
   - When one mod calls `hide` and another calls `wrap` on the same part, wrappers join the conflict pool so `hide` cannot silently erase a wrapper. When the winner is not `hide`, wrappers stay active and are not listed as paused in `ModStatusBar`.
   - `--sx-*` token overrides follow first-registered-wins per key.
   - If a `wrap` contribution renders without mounting its `{children}`, Syntax emits a `mod.wrap_dropped_children` warning naming the mod and target.
3. **Validation at registration**: `registerMod` checks every contribution against `TARGETS`. Invalid mods are rejected with an `invalid-contribution` fault, logged error, and a `"Dismiss"` action (not `"Turn back on"`).
4. **DOM containment and Portal**: Every mod root carries `data-extension="<modId>"` styled with `contain: layout; position: relative; z-index: 0`. There is no opt-in global CSS mode. `<Portal>` mounts dialogs and popovers into `document.body` (or a given container) while preserving `data-extension="<modId>"` below the host top bar z-index.
5. **Crash containment and global error attribution**:
   - Every mod contribution renders inside `<ModHost>` (`<ModBoundary>` + `<GuardedRender>`). `ModBoundary` accepts any thrown value (`Error`, string, `null`, object), clears that mod from the inflight stack and pending stability window so it is never later misclassified as a freeze, disables the mod, restores default UI immediately, shows a notice in `ModStatusBar` with `"Turn back on"`, and logs `mod.render_crash`.
   - Global `error` and `unhandledrejection` handlers check `/ext/<id>/`, `/mods/<id>/`, `[mod:<id>]`, and the top of `inflightStack` (never loose bare-ID matching against core file paths). React dev render-phase throws are deferred to `ModBoundary`.
6. **Deduplicated boot-mark stack and 3-second stability heartbeat**:
   - `pushModInflight` pushes a unique frame onto the in-memory stack and adds the mod to `pendingStability`, deduplicating persisted `inflight` entries by `modId` and skipping `localStorage.setItem` when the serialized boot mark is unchanged (so 50 or 400 card renders perform at most 2 storage writes).
   - After commit, `pendingStability` stays armed until a 3-second (`3000 ms`) timer heartbeat fires (or a clean `pagehide`/`beforeunload` event fires on normal navigation/reload).
   - If a mod freezes the tab during render, inside a nested `useEffect`, or in a post-mount timer, the next load's `initPartsBootGuard()` quarantines the stuck mod(s) in `syntax.mods.quarantine.v1`, disables them, logs `mod.hang_recovered`, and shows `"<Mod Name> froze the page and was turned off."` with `"Turn back on"`.
7. **Safe mode**:
   - `initPartsBootGuard()` runs synchronously before React mounts and checks `?safe`, `?safe=1`, `#/?safe`, `#/...?safe=1`, and `sessionStorage` (`syntax.mods.safe-mode.v1`).
   - Safe mode latches in `sessionStorage` for the tab and shows `"Started without extensions (safe mode)."` with a `"Restart with extensions on"` button (`exitSafeMode()`).

## Structured log events (`scope: 'mods'`)

| Event | Level | When emitted |
|---|---|---|
| `mod.registered` | `info` | A valid mod is registered (`targets` lists `op:target` pairs). |
| `mod.invalid_contribution` | `error` | Registration rejected due to unknown target, wrong op, non-hideable part, or non-`--sx-*` token. |
| `mod.render_crash` | `error` | A mod threw during render and was auto-disabled. |
| `mod.runtime_error` | `error` | Global `error` or `unhandledrejection` attributed to a mod and auto-disabled it. |
| `mod.hang_recovered` | `error` | `initPartsBootGuard()` found an unclosed inflight stack or unconfirmed stability mark and quarantined the mod. |
| `mod.part_conflict` | `warn` | Multiple active mods conflict on a part (`replace`, `hide`, or `wrap` vs `hide`). |
| `mod.wrap_dropped_children` | `warn` | A `wrap` contribution mounted without rendering its `{children}`. |
| `mod.safe_mode` | `info` | Safe mode was activated from the URL or session latch. |
| `mod.safe_mode_exited` | `info` | The user exited safe mode. |

## Dependencies

- **Depends on**: React (`useSyncExternalStore`, `Component`, `createContext`, `useContext`), `react-dom` (`createPortal`), `src/site/log.ts`, `src/site/channel.ts`, `src/site/theme/tokens.css`, `src/site/components/courseCover.css`, and screen model types.
- **May depend on this**: Every screen in `src/site/`, lazy-loaded dev demo mods, and future extension slices (X1 loader, X2 Add/Manage screens, X3 `@syntax/kit`).

## Alternatives considered

1. **Keeping the old `registerSlot` registry beside the new `parts` registry**: Rejected. Two registries violate `plan/PROCESS.md` stop sign 8. Growing `src/site/slots/` into one typed system keeps one path for every screen.
2. **Refactoring static Home sections into core plugins**: Rejected after Council Critic 6.4. Static screens stay inline inside `<Part>` while Home exposes `<Slot id="home.islands@1">` so mods can add islands cleanly.
3. **Declarative screen tree (`tree`) or worker-isolated UI (`worker`)**: Rejected based on `MU2/TRIAL.md`.

## Tests

1. **Vitest (`src/site/__tests__/parts.test.tsx`)**: Registry ops, target ID format and `listTargets()`, conflict rules (including `replace` + `hide` + `wrap` paused label), `invalid-contribution` Dismiss button, render crash boot-mark cleanup, non-Error throws (`null` and strings), global `error`/`unhandledrejection` attribution (inflight stack and no loose ID match), deduplicated `localStorage` writes on 50 modded covers, boot-mark stack and 3-second stability heartbeat, safe mode both URL forms + latch + exit, `[data-extension]` and `<Portal>`, host styled pieces, and dev-only demo mod gating.
2. **Playwright in Chromium and Firefox (`scripts/verify-site-x0.mjs`)**: Crash containment, post-mount loop freeze + quarantine recovery on reopen, safe mode + latch + exit, fixed-overlay containment, and 1440x900 + 390x844 screenshots.
