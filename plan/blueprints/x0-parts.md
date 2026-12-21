# Blueprint: Parts and slots for mods (Slice X0)

## Purpose

Slice X0 builds the moddable screen foundation for Syntax (Layer 0 and the recovery parts of Layer 2 of the extension system plan) inside `src/site/slots/`. Screens open versioned spots with `<Part>` and `<Slot>` backed by a single typed target map per screen, core fills Home's islands through the same registry, host styled pieces let small-model mods look native by default, and broken mods are contained, logged, auto-disabled, or quarantined on reload.

This slice is not for packaging `.syntax` zip files, service-worker loading, the Add/Manage extension screens, the CLI kit, or MCP tools (those belong to slices X1 through X6).

## Files added

| File | Why it exists |
|---|---|
| `src/site/slots/targets.ts` | Single source of truth for every moddable target across Home, Library, Frame, and other site screens (`TargetModels`, `TARGETS`, typed subsets `SlotTargetId`, `PartTargetId`, `HideableTargetId`, `TokenTargetId`). |
| `src/site/slots/Part.tsx` | React runtime primitives: `<Part>`, `<Slot>`, `<ModStatusBar>`, per-mod error boundary (`ModBoundary`), and boot-mark render guard (`GuardedRender`). |
| `src/site/slots/modStatus.css` | Calm, token-backed styles for `ModStatusBar` notices (safe mode, crash/hang faults, replacement conflicts) and cover/token wrappers. |
| `src/site/slots/ui.tsx` | Host styled UI primitives exported from one module for mod authors and small models: `CoverFrame`, `Badge`, and `IslandCard`. |
| `src/site/slots/ui.css` | Styles for `CoverFrame`, `Badge`, and `IslandCard` built strictly from `--sx-*` tokens in light and dark modes. |
| `src/site/slots/demoMods.tsx` | Dev/Beta/local-only test extension set activated via `?mods=...` (`demo`, `island`, `wrapper`, `crash`, `loop`, `conflict`). Never loads on Stable. |
| `src/site/slots/index.ts` | Single barrel re-exporting the public mod API and host styled pieces. |
| `src/site/home/homeIslands.tsx` | Registers core's Home islands (`welcome`, `lead`, `course-rows`, `activity`) into `home.islands@1` through the same registry mods use, backed by an internal context so the public `home.islands@1` model stays clean. |
| `src/site/__tests__/parts.test.tsx` | Vitest unit and DOM tests covering registry operations, ordering, replacement conflicts and live switching, auto-disable on crash, boot mark quarantine, safe mode, host UI pieces, Home islands, and dev-only demo mod gating. |
| `scripts/verify-site-x0.mjs` | Playwright Chrome verification script covering crash containment, infinite-loop hang recovery and quarantine, safe mode, and 1440x900 + 390x844 screenshots saved under `/home/tjninja/syntax-web-work/X0/shots/`. |

## Files modified

| File | Why |
|---|---|
| `src/site/slots/registry.ts` | Replace the append-only legacy slot registry with the unified parts-and-slots registry (`defineMod`, `add`, `replace`, `wrap`, `hide`, `tokens`, `registerMod`, conflict resolution, crash auto-disable, boot mark, safe mode). Remove legacy `registerSlot` / `clearSlots` so there is only one system. |
| `src/site/slots/Slot.tsx` | Re-export `Slot` (and `Part`, `ModStatusBar`) from `./Part` or remove duplicate implementation so `<Slot>` always resolves through the unified registry. |
| `src/main.tsx` | Call `initPartsBootGuard()` before mounting React so stuck boot marks are quarantined and `?safe=1` is detected before any mod renders. |
| `src/site/SiteApp.tsx` | Register dev-only demo mods when `?mods=...` is present on Dev/Beta/local builds, and ensure core Home islands are registered. |
| `src/site/frame/SiteFrame.tsx` | Mount `<ModStatusBar />` once inside `<main>` so crash, quarantine, conflict, and safe-mode notices appear on every screen. |
| `src/site/frame/DesktopBar.tsx` | Wrap desktop nav in `<Part id="frame.nav@1">` (one line) and update `frame.bar.end` to `<Slot id="frame.bar.end@1" model={{}} />`. |
| `src/site/frame/PhoneFrame.tsx` | Wrap phone bottom nav in `<Part id="frame.phone-nav@1">` (one line) and update `frame.bar.end` to `<Slot id="frame.bar.end@1" model={{}} />`. |
| `src/site/library/LibraryPage.tsx` | Add `<Part>` on `library.add-button@1`, `library.strip@1`, `library.grid@1`, and `library.card.cover@1`, and `<Slot>` on `library.before-grid@1` and `library.card.badge@1` (matching MU2 Option 1). |
| `src/site/home/HomePage.tsx` | Render Home's islands via `<Slot id="home.islands@1" model={...} />` filled by core through the registry, and update `home.after-lead` / `home.end` to `@1`. |
| `src/site/home/home.css` | Add `.sx-home-islands` layout rule so the islands slot preserves Home's exact spacing on desktop and phone. |
| `src/site/components/CourseCover.tsx` | Update `library.card.badge` slot to `<Slot id="library.card.badge@1" model={{ course }} />`. |
| `src/site/settings/SettingsPage.tsx`, `ExtensionsPage.tsx`, `AddPage.tsx`, `src/site/welcome/WelcomePage.tsx`, `src/site/search/SearchPanel.tsx` | Migrate existing `<Slot name="...">` call sites to typed `<Slot id="...@1" model={...} />`. |
| `src/site/__tests__/frame.test.tsx`, `home.test.tsx`, `library.test.tsx`, `search-welcome.test.tsx`, `settings-area.test.tsx`, `clean-slate.test.tsx` | Migrate slot isolation tests from removed `registerSlot` / `clearSlots` to the unified `defineMod` / `add` / `registerMod` / `resetPartsRegistry` API. |

## Public API

### Screen target maps (`src/site/slots/targets.ts`)

Every target is versioned (`@1`) and declared once in `TARGETS: Record<TargetId, TargetSpec>`:

- **Home (`HomeTargetModels`)**:
  - `home.islands@1` (slot): `{ courseCount: number; inProgressCount: number; signedIn: boolean; firstName: string | null; offline: boolean; isLoading: boolean; onNavigate: (path: string) => void }`
  - `home.after-lead@1` (slot): `Record<string, never>`
  - `home.end@1` (slot): `Record<string, never>`
- **Library (`LibraryTargetModels`)**:
  - `library.add-button@1` (part, allowHide): `{ onNavigate: (path: string) => void }`
  - `library.strip@1` (part, allowHide, allowTokens): `{ states: readonly LibraryStripState[]; activeState: LibraryStripState; onSelect: (next: LibraryStripState) => void }`
  - `library.before-grid@1` (slot): `{ count: number; total: number; activeState: LibraryStripState; activeSubject: string | null; searchValue: string }`
  - `library.grid@1` (part): `{ count: number; total: number; activeState: LibraryStripState; activeSubject: string | null; searchValue: string }`
  - `library.card.cover@1` (part): `{ course: LibraryCourse; isOffline: boolean; justAdded: boolean }`
  - `library.card.badge@1` (slot): `{ course: CourseCoverCourse }`
- **Frame (`FrameTargetModels`)**:
  - `frame.nav@1` (part, allowTokens): `{ route: RouteState; onNavigate: (path: string) => void; isPhone: boolean }`
  - `frame.phone-nav@1` (part, allowTokens): `{ route: RouteState; onNavigate: (path: string) => void; isPhone: boolean }`
  - `frame.bar.end@1` (slot): `Record<string, never>`
- **Other screens (`OtherScreenTargetModels`)**:
  - `settings.end@1` (slot): `Record<string, never>`
  - `extensions.row.actions@1` (slot): `{ record: SiteExtensionRecord; isBroken: boolean }`
  - `add.end@1` (slot): `Record<string, never>`
  - `welcome.end@1` (slot): `Record<string, never>`
  - `search.results.end@1` (slot): `{ query: string }`

### Registry and contribution helpers (`src/site/slots/registry.ts`)

- `defineMod(def: ModDefinition): ModDefinition` (`{ id, name, version?, core?, contributions }`)
- `add<T extends SlotTargetId>(target: T, render: ComponentType<TargetModels[T]>, opts?: { order?: number }): AddContribution<T>`
- `replace<T extends PartTargetId>(target: T, render: ComponentType<TargetModels[T]>): ReplaceContribution<T>`
- `wrap<T extends PartTargetId>(target: T, render: ComponentType<{ model: TargetModels[T]; children: ReactNode }>, opts?: { order?: number }): WrapContribution<T>`
- `hide<T extends HideableTargetId>(target: T): HideContribution<T>`
- `tokens<T extends TokenTargetId>(target: T, tokenMap: TokenMap): TokensContribution<T>`
- `registerMod(def: ModDefinition): () => void`
- `unregisterMod(modId: string): void`
- `reportModCrash(modId: string, modName: string, modVersion: string, target: TargetId, operation: string, error: Error): void`
- `reenableMod(modId: string): void`
- `selectReplacementWinner(target: PartTargetId, modId: string): void`
- `getResolvedPart<T extends PartTargetId>(target: T): ResolvedPart<T>`
- `getResolvedSlot<T extends SlotTargetId>(target: T): ResolvedSlot<T>`
- `getModSystemSnapshot(): ModSystemSnapshot`
- `subscribeMods(listener: () => void): () => void`
- `initPartsBootGuard(urlOverride?: { search?: string; hash?: string }): void`
- `markModInflight(modId: string, modName: string, modVersion: string, target: TargetId): void`
- `clearModInflight(): void`
- `resetPartsRegistry(opts?: { includeCore?: boolean }): void`

### Rendering primitives (`src/site/slots/Part.tsx`)

- `Part<T extends PartTargetId>({ id, model, children, className?, asSpan? })`
- `Slot<T extends SlotTargetId>({ id, model, className? })`
- `ModStatusBar({ hideSafeModeNotice? })`

### Host styled pieces (`src/site/slots/ui.tsx`)

- `CoverFrame({ hue?, className?, style?, children, 'data-testid'? })`
- `Badge({ tone?, className?, children, 'data-testid'? })`
- `IslandCard({ title, subtitle?, badge?, action?, children?, className?, 'data-testid'? })`

### Dev-only demo mods (`src/site/slots/demoMods.tsx`)

- `DEMO_MODS`: `island` (`demo.home-island`), `wrapper` (`demo.library-wrapper`), `crash` (`demo.crash`), `loop` (`demo.loop`), `conflict-a` (`demo.conflict-a`), `conflict-b` (`demo.conflict-b`).
- `parseDemoModKeys(search: string, hash?: string): string[]` (expands `demo` to `['island', 'wrapper']` and `conflict` to `['conflict-a', 'conflict-b']`).
- `installDevDemoMods(channel: SyntaxChannel, urlOverride?: { search?: string; hash?: string }): () => void` (no-op when `channel === 'stable'`).

## Conflict rule, fault isolation, boot mark, and safe mode

1. **Deterministic ordering for `add` and `wrap`**: Contributions are sorted by `(order ?? 0)` ascending, then by `modId` lexicographically, then by registration sequence. Wrappers compose outside-in so the lowest `order` wraps the outermost layer.
2. **Replacement conflicts (`replace`)**: When two or more active mods replace the same `PartTargetId`, the first registered mod wins by default. Both mods remain registered and loaded. `ModStatusBar` shows a notice naming the target, the showing mod, and paused contenders, with a live `"Use <Mod Name>"` button for each contender (`selectReplacementWinner`).
3. **Validation at registration**: `registerMod` validates every contribution against `TARGETS` (known target, `add` only on slots, `replace`/`wrap`/`hide` only on parts, `hide` only where `allowHide` is true, `tokens` only where `allowTokens` is true and only `--sx-*` keys). Invalid mods are disabled immediately with an `invalid-contribution` fault and logged error.
4. **Crash containment and auto-disable**: Every non-core contribution renders inside `<ModBoundary>` and `<GuardedRender>`. On render error, `ModBoundary` clears the inflight mark and calls `reportModCrash`, which adds `modId` to `disabledMods`, stores a `render-crash` fault, emits `mod.render_crash`, and notifies subscribers. The default UI (or `null` for a slot item) is restored immediately across all instances, and `ModStatusBar` displays a plain-English alert naming the mod with a `"Turn back on"` button.
5. **Boot mark and hang quarantine**: Before each non-core contribution renders, `GuardedRender` writes `{ modId, modName, modVersion, target }` to `localStorage` under `syntax.mods.inflight.v1`. After commit, `useEffect` removes the key. If a mod freezes the page in an infinite loop, the key stays behind. On the next load, `initPartsBootGuard()` reads and removes `syntax.mods.inflight.v1`, records the mod in `syntax.mods.quarantine.v1`, adds it to `disabledMods`, creates a `hang-recovery` fault (`"<Mod Name> froze the page and was turned off."`), and logs `mod.hang_recovered`. Quarantined mods stay off across reloads until the learner clicks `"Turn back on"`.
6. **Safe mode**: `?safe=1`, `?safe`, `#/?safe`, or `#/?safe=1` sets `safeMode = true` in `initPartsBootGuard()`. In safe mode, all non-core mods are skipped while `core: true` contributions (such as core Home islands) still render so the site stays fully usable. `ModStatusBar` displays `"Started without extensions (safe mode)."` unless the frame is already showing its safe-mode strip.

## Structured log events (`scope: 'mods'`)

Every log entry uses `src/site/log.ts` and includes `modId`, `modName`, `version`, `target`, `step`, and `cause` where applicable:

| Event | Level | When emitted |
|---|---|---|
| `mod.registered` | `info` | A valid mod is registered (`targets` lists `op:target` pairs). |
| `mod.invalid_contribution` | `error` | Registration rejected due to unknown target, wrong op, non-hideable part, or non-`--sx-*` token. |
| `mod.render_crash` | `error` | A mod threw during render and was auto-disabled (`error` message included). |
| `mod.hang_recovered` | `error` | `initPartsBootGuard()` found an inflight boot mark and quarantined the mod. |
| `mod.replacement_conflict` | `warn` | Multiple active mods replace the same part (logged once per distinct target/winner/contenders set). |
| `mod.safe_mode` | `info` | Safe mode was activated from the URL. |

## Dependencies

- **Depends on**: React (`useSyncExternalStore`, `Component`, `createContext`), `src/site/log.ts`, `src/site/channel.ts`, `src/site/theme/tokens.css`, `src/site/components/courseCover.css`, and screen model types (`libraryModel`, `CourseCover`, `routeState`, `extensionsData`).
- **May depend on this**: Every screen in `src/site/`, dev demo mods, and future extension slices (X1 loader, X2 Add/Manage screens, X3 `@syntax/kit`).

## Alternatives considered

1. **Keeping the old `registerSlot` registry beside the new `parts` registry**: Rejected. Two registries violate `plan/PROCESS.md` stop sign 8 and double the concepts an author or maintainer must hold. Growing `src/site/slots/` into one typed system keeps one path for every screen.
2. **Declarative screen tree (`tree`) or worker-isolated UI (`worker`)**: Rejected based on the MU2 trial (`MU2/TRIAL.md`). `tree` doubled screen wiring lines and required `NoInfer` workarounds; `worker` was 2.8x slower at 400 courses, flashed default covers asynchronously, and blocked real React components.

## Tests

1. **Vitest (`src/site/__tests__/parts.test.tsx`)**:
   - Registry operations (`add`, `replace`, `wrap`, `hide`, `tokens`) and runtime validation errors.
   - Deterministic `add` / `wrap` ordering by `order` then `modId`.
   - Replacement conflict: first-registered wins, both stay loaded, live switch via `selectReplacementWinner`, warning logged.
   - Auto-disable on render crash: default restored immediately, mod named in `ModStatusBar` and structured `mod.render_crash` log, `"Turn back on"` re-enables.
   - Boot mark quarantine: simulated stuck `syntax.mods.inflight.v1` quarantined on `initPartsBootGuard()`, stays off across subsequent boot, named in `ModStatusBar` and `mod.hang_recovered` log, `"Turn back on"` clears quarantine.
   - Safe mode (`?safe=1` and `#/?safe`): skips third-party mods while keeping core Home islands rendered.
   - Host styled pieces (`CoverFrame`, `Badge`, `IslandCard`) render with expected classes and tokens.
   - Dev-only demo mods: load on `dev`, `beta`, `local` via `?mods=...`, and never load on `stable`.
2. **Playwright in Google Chrome (`scripts/verify-site-x0.mjs`)**:
   - Crash case (`?mods=demo,crash` on Library): native covers restored, filter strip works, crash notice names the mod, structured `mod.render_crash` logged in console.
   - Loop case (`?mods=loop` on Library): live tab freezes (interaction times out), fresh tab / reload recovers cleanly via `localStorage` boot mark, quarantines `Infinite Loop Mod`, renders notice naming it, and keeps the Library interactive.
   - Safe mode (`?safe=1&mods=demo`): demo island and wrapper do not render while core Home and Library stay usable.
   - Screenshots at `1440x900` and `390x844` of Home with demo island, Library with grid wrapper, and Library/Home with crash notice saved to `/home/tjninja/syntax-web-work/X0/shots/`.
