> Detailed design spec. Where this file and docs/v1/DECISIONS.md differ, DECISIONS.md wins.

# 02. Extension API Surface

Design lead: API surface subregion. Status: proposal for critique.
Scope: everything an extension (a "mod") can touch and how, the protected core and how it is enforced, the patching and override mechanism, and the compatibility rules. Runtime loading, recovery policy, packaging, authoring tools, and the full block contract belong to sibling designs; this document fixes the interfaces they must meet and says so where it leans on them.

Trade-offs are ranked by functionality, then reliability, then simplicity, then extensibility (BRIEF section 0).

---

## 0. Decisions at a glance

1. **One `ModContext`, grouped by area.** `ctx.library`, `ctx.commands`, `ctx.ui`, `ctx.patch`, `ctx.services` and so on. Every `add`, `on`, `tap`, `provide` returns a disposer, and the host disposes everything when the mod unloads (the Obsidian `Component` model, which the current SDK already copies well).
2. **Five ways to change Syntax, from safest to strongest:** Registries (add things), Slots (add UI into named places), Events (observe), Hooks (intercept behavior), Patches (wrap, modify, or replace core components). This is the Syntax version of Fabric API events plus Mixins.
3. **Core uses the same API it gives mods.** Home sections, the Library card, the lesson controls and the sound player are all registered as surfaces, slots and hooks owned by `syntax`. Mods can also define their own slots, events, hooks, surfaces and services, so a course can be extended by a tool the same way Syntax is.
4. **Three zones.** *Sealed* (never runs mod code: boot, loader, Extensions manager, recovery, account, the header navigation rail), *Guarded* (extensible, but every extension point has a core fallback: Library, Settings, command palette, Home), and *Open* (everything else, including all mod screens and the lesson player).
5. **The absolute guarantee is `#/recovery` and automatic safe mode: zero mod code is loaded.** Inside a normal session the guarantee is strong but not absolute: sealed UI never renders mod code, mod CSS is scoped and layered below sealed CSS, and a host-run **health probe** checks the sealed UI after every activation and backs out the culprit.
6. **Patches compose by default.** `wrap` and `props` patches chain like MixinExtras `@WrapOperation`. Only `replace` is exclusive, like `@Overwrite`, and two overlapping replacements produce a named conflict report. A crashing patch layer falls back to the unpatched component, not to a broken page.
7. **Stable surfaces and internal surfaces.** Stable surfaces have typed, versioned props and a compatibility promise. Every other non-sealed core component is reachable as an *internal surface* (Mixin-style, no promise), and the host marks mods that use them.
8. **Typed everything.** Slot names, events, hooks, surfaces and services are keys of TypeScript maps, not loose strings. Mods extend the maps with module augmentation for their own namespaced points.
9. **Facts are computed by the host, never self-declared.** What a mod changes, which services it uses, whether it uses internal or deprecated API, and course progress summaries are all recorded by the host at the moment they happen.
10. **Versioning:** `@syntax/api` follows semver, starting at `0.1.0` (caret on 0.x pins the minor, so breaking changes in alpha bump the minor). The manifest says `"syntax": "^0.4.0"`. Mod dependencies use Fabric's `requires`, `recommends`, `conflicts`, `breaks`. Services, surfaces and blocks carry their own versions.

---

## 1. What exists today: right and wrong

Read for this section: `syntax-sdks/packages/sdk/src/{types.ts,hostBridge.tsx,manifest.ts,bundle.ts}` and `syntax/src/extensions/{contributions.ts,services.ts,manager.ts,mods/host.tsx,mods/activation.ts,mods/loader.ts}`, plus the shell.

### Right, keep it

| What | Where | Why it is right |
|---|---|---|
| `register*` returns a disposer; one `AbortSignal`; a tracked cleanup set disposed in reverse order | `mods/activation.ts:50-61`, `:136-149` | This is Obsidian's `Component.register` model. It gives automatic cleanup on unload and hot reload. |
| Duplicate contribution IDs throw at registration | `mods/activation.ts:63-72` | Fails loudly and early. |
| Host-provided modules (`react`, `@syntax/ui`, `@syntax/draw`, ...) | `sdk/src/bundle.ts:4-7` | Courses get the live library, so improvements reach every course (BRIEF section 2, Libraries). |
| Error boundary around every slot entry and every screen, with failure reported to the host | `mods/host.tsx:82-90`, `ui/ModScreenPage.tsx:64-73` | Correct isolation unit. |
| Startup interruption detection (a revision key in `sessionStorage` around each activation) | `mods/host.tsx:151-169` | Detects a mod that hangs or crashes the tab during startup without trusting the mod. |
| Atomic per-owner replace of contributions | `contributions.ts:65-83` | The right shape for hot reload. |
| Service registry rejects a second provider and checks the caller's declared range | `services.ts:139-160`, `:197-245` | Better than the mods host, which silently lets the first provider win. |
| Reverse-DNS mod IDs | `sdk/src/manifest.ts:39` | Namespacing like Fabric's `namespace:path`. |
| `devState` preserved across live reloads | `sdk/src/types.ts:96-97` | Good authoring loop. |

### Wrong, fix it

| Problem | Evidence | Consequence | Fix in this design |
|---|---|---|---|
| Only 1 of 7 `STANDARD_SLOTS` is rendered anywhere, and it is rendered *outside* the header | `sdk/src/types.ts:15-23`; `shell/AppShell.tsx:310` renders `SHELL_HEADER_ACTIONS` after `<AppHeader>` | Header buttons appear below the header. Lesson slots do not exist because core has no lesson player. | Every stable slot has an owner, a location, and an acceptance test proving it renders (section 10). |
| Slot names and contexts are untyped strings and `Record<string, unknown>` | `types.ts:48-58`, `hostBridge.tsx:87-93` | Typos fail silently; context shape is a guess. | Typed `SlotMap` (section 5.8). |
| A throwing `when` predicate is swallowed with no report | `hostBridge.tsx:109-117` | Silent bugs. | Predicate errors are reported and attributed (section 4.3). |
| Ordering is a single number; ties are arbitrary; no conflict reporting | `mods/host.tsx:63` | Two mods in one slot have unpredictable order. | One ordering model everywhere: `order`, `before`, `after`, deterministic tiebreak (section 4.1). |
| Services: first registered silently wins, untyped string IDs, no version check | `mods/host.tsx:57-61`, `types.ts:60-71`, `:103` | Cross-compatibility is guesswork. | Typed service tokens, semver checks, cascade on provider loss (section 5.14). |
| `requires` lists mod IDs without version ranges | `manifest.ts:25`, `mods/host.tsx:105-109` | Cannot express "needs number-line 1.2 or later". | Fabric-style dependency kinds with ranges (section 7). |
| Sound cues are lossy: everything except `correct`, `incorrect`, `complete` plays `click` | `mods/host.tsx:37-39`; the original app shipped 19 cue files at `eb8d860:public/assets/sounds/` | `hint`, `continue`, `drag-started` sound wrong in courses. | Full cue vocabulary, one-to-one with files (section 5.10). |
| Any thrown error in a command quarantines the whole mod | `mods/host.tsx:305-315` | One bad button disables a course mid-lesson. | Tiered failure semantics (section 4.3); policy owned by the reliability design. |
| `addStyle` injects unscoped global CSS with no record of what it touches | `mods/activation.ts:116-124` | The de facto patch mechanism is unmanaged and can hide the header. | Mod CSS scoped by default; global CSS is an attributed patch checked by the health probe (sections 3.3, 6.6). |
| No Library entry concept: courses are screens with `kind: 'course'` and a self-reported `completed/total` | `ui/ModLibrary.tsx:9`, `types.ts:25-31` | Library cannot show a course that failed to start, recovery cannot list courses, progress is trusted from the mod. | Static Library metadata in the manifest plus runtime content; host-computed progress (sections 5.4, 5.11). |
| Missing areas: app events, intercept hooks, keyboard shortcuts, settings, Sema, account, panels, override of core UI | whole of `types.ts` | Mods cannot do what the owner wants (Minecraft-level change). | Sections 5 and 6. |
| `storage.set(value, key?)` takes value first | `types.ts:75` | Easy to misuse. | `set(key, value)`. |
| Document store caps (2 MiB per document, 250 per extension) | `src/extensions/documents.ts:9-10` | Artificial caps the owner rejected (BRIEF section 2). | No caps in the API; quota errors from the browser surface as clear errors. |
| Three runtimes each with their own contribution shapes | `src/extensions/{plugos,native,mods}` | Complexity (BRIEF section 3). | One API; the runtime design removes the other two. |

---

## 2. Principles for this subregion

1. **Mods are code, the API is a convenience, not a cage.** A mod can always run arbitrary JavaScript and render arbitrary React. The API exists so that common changes are typed, attributed, ordered, cleaned up, and survive Syntax updates. Anything outside the API works but carries no compatibility promise.
2. **Sanctioned beats raw.** For every legitimate change a mod could make by poking the DOM, there should be a sanctioned path that composes with other mods. When a mod author needs a hook that does not exist, the fix is a new hook in a minor release, not a DOM hack.
3. **Compose by default, exclusive only on request.** Like Fabric's guidance that injectors "chain with one another for compatibility" while overwrites are "inherently incompatible" ([Fabric mixin introduction](https://wiki.fabricmc.net/tutorial:mixin_introduction)).
4. **Every piece of mod output has an owner.** The host always knows which mod rendered, patched, intercepted or registered what, so crashes, conflicts and the Extensions manager can name the mod.
5. **Degrade to core, never to blank.** If a mod's change fails, the user sees the unmodified Syntax UI for that spot, plus a toast naming the mod.
6. **One ordering rule, one disposal rule, one failure rule** for every kind of extension point.

---

## 3. The protected core

### 3.1 Three zones

| Zone | Meaning | Mod code inside? | Examples |
|---|---|---|---|
| **Sealed** | Must work with any set of mods, even broken ones. | Never. Not patchable, no slots, no hooks. | Boot and loader, Extensions manager, recovery and safe mode, account and sync, crash fallback UI, toaster, header navigation rail, reserved shortcuts. |
| **Guarded** | Extensible, but every extension point has a core fallback and a sealed escape. | Yes, inside isolated layers. | Library, Home, Settings, command palette, Profile. |
| **Open** | Mods may change freely. | Yes. | All mod screens and panels, the lesson player and its pages, Sema's speech and look, sounds, Library card art. |

The owner's list ("shell, navigation, accounts and sync, Library, Extensions manager, recovery", BRIEF section 0) maps as follows. Shell frame, navigation rail, account and sync, Extensions manager and recovery are Sealed. Library is Guarded: mods may restyle cards, reorder, annotate and even hide entries, but Library itself, the list of every installed course, and the way to open each one and to reach the Extensions manager always work.

### 3.2 Exact inventory

**Sealed (never runs mod code, never wrapped by `patchable`)**

| Surface | Files (current or proposed) | Guarantee |
|---|---|---|
| Boot, loader, registries, failure ledger | `src/extensions/**` (the one remaining runtime), `src/main.tsx` | Mod code is called only through guarded entry points (activate, render layers, listeners), each in try/catch or an error boundary. |
| Router frame and reserved routes | `src/shell/AppShell.tsx` (router part) | `/extensions`, `/recovery`, `/settings`, `/profile`, `/library`, `/` and `/mod/*` are owned by core. Mods cannot register these paths. `nav.before` cannot block them. |
| Header navigation rail | split out of `src/shell/AppHeader.tsx` into `src/shell/SealedRail.tsx`: logo, Home, Library, Extensions, Settings links, search button, profile button, theme and sound toggles | Rendered with `data-syntax-sealed="rail"`, its CSS unlayered (section 3.3), checked by the health probe. Mod header actions render in a slot *next to* it, inside the header. |
| Immersive exit control | new, part of the rail | When a mod screen asks for `chrome: 'immersive'` (no header), core still renders a small sealed Back control top-left. |
| Extensions manager | `src/ui/ExtensionsPage.tsx` | Lists every install, its status, failures, what it changes (computed), conflicts, and Disable, Re-enable, Uninstall. |
| Recovery and safe mode | new `src/ui/RecoveryPage.tsx`, `#/recovery` | Page load at `#/recovery` or automatic safe mode loads zero mod modules and zero mod CSS. Shows installs, Library entries (from manifests), Disable, Uninstall, Delete course data, Export logs. |
| Account and sync | `src/core/clerkAuth.tsx`, `clerkSync.ts`, `account.ts`, `src/ui/AccountModal.tsx`, `src/ui/ProfilePopover.tsx` | Mods read a minimal account view (section 5.15) and cannot sign in, sign out or write sync state. |
| Core settings sections | Theme, sound, account, extensions sections of `src/ui/SettingsPage.tsx` | Mod settings appear as their own section under Settings > Extensions. |
| Crash fallback and toaster | `src/core/ErrorBoundary.tsx`, `<Toaster>` in `AppShell.tsx` | Mods call `ctx.notify`; they cannot patch toast rendering. |
| Reserved shortcuts | `Mod+K` (palette), `Escape` (close dialog) | `ctx.keys.bind` throws `ReservedTargetError` for these. |
| Core commands | "Open Extensions", "Open Settings", "Restart in safe mode", "Open Library" | Always present in the palette; there is no hook that filters core commands. |

**Guarded (extensible, with a core fallback)**

| Surface | What mods may do | Sealed fallback |
|---|---|---|
| Library page (`src/ui/LibraryPage.tsx`) | Patch `library.card`, fill `library.header` and `library.card.badges`, tap `library.entries` to sort, group, annotate or hide | Page frame and data path are sealed. If a card layer throws, that card renders with the core card. If `library.entries` hides entries, a sealed line says "3 courses hidden by Focus Mode. Show all". |
| Home (`src/ui/HomePage.tsx`) | Replace `home.page` entirely, patch `home.hero`, fill `home.sections` | If the replacement throws, core Home renders and the replacement is turned off. |
| Settings | Add sections with `ctx.settings.define` | Core sections sealed. |
| Command palette (`src/ui/CommandPalette.tsx`) | Add commands | Core commands sealed and always listed. |
| Profile | Fill `profile.sections` | Account and data-deletion areas sealed. |

**Open:** everything else. In particular the lesson player is Open: a mod can wrap or replace its pages, controls, feedback and completion screens, because the escape (header rail, Back, Library) is sealed.

### 3.3 Enforcement

Each mechanism covers a different realistic failure. Security is not the goal (BRIEF section 0); these target bugs.

1. **No mod code in sealed React trees.** Sealed files may not import `Slot`, `patchable`, `runHook`, or anything that renders mod output. Enforced by an ESLint `no-restricted-imports` override for the sealed file list plus a unit test that fails if a sealed file imports from `src/extensions/points/`. The sealed list lives in one file, `src/extensions/sealed.ts`, so it is reviewable.
2. **Isolated layers for every piece of mod output.** Every slot entry, patch layer, panel, screen and custom page renders inside `<ModLayer owner kind target>`: a React context provider (gives hooks the current mod, for attribution) plus a DOM-less error boundary (no wrapper element, so layout is unchanged). Crash behavior per kind is in section 4.3.
3. **Guarded calls.** Every mod callback (listener, hook handler, predicate, command, service method) is called through `invokeExtension(owner, kind, target, fn)` which catches, attributes, records in the failure ledger, and returns the documented fallback.
4. **Reserved IDs and targets.** Reserved routes, shortcuts, the `syntax` namespace and sealed component IDs throw `ReservedTargetError` with a message naming the reservation, for example: `Route "/extensions" is reserved by Syntax. Use ctx.screens.add({ path: '/my-tool' }) instead.`
5. **CSS scoping and cascade layers.**
   - Mod stylesheets (manifest `styles` and `ctx.styles.add` default) are **scoped to the mod's own roots** at build time by `@syntax/vite-plugin`: each selector `S` becomes `:where([data-syntax-mod-root~="acme.algebra"]) S`. `:where()` adds zero specificity, so a tuned stylesheet like the original 3,543-line `mpm2dBrilliant.css` keeps its exact cascade. `:root`, `html` and `body` selectors map to the root element itself. This is what the brief means by "course styles stay scoped to the course".
   - Core stylesheets are split: patchable core styles go into `@layer syntax.core`; mod styles are loaded into `@layer syntax.mods.<modId>` (the host wraps the text when it loads it); **sealed styles stay unlayered.** By the cascade rules, unlayered normal declarations beat all layered normal declarations regardless of specificity, so no mod rule can restyle the rail by accident, while mods can still override any patchable core style with ordinary specificity. Layered `!important` does beat unlayered styles; `syntax check` warns on `!important` in mod CSS that matches sealed selectors, and the health probe catches the rest.
   - `@scope` was considered instead of build-time prefixing. Its support in all target browsers is **unverified** for this design, and build-time prefixing is deterministic, so prefixing is chosen.
6. **Health probe (host-computed, after every activation, enable, update and live reload).** Section 3.4.
7. **Recovery boots without mods.** `main.tsx` decides before importing the mod runtime: if the hash is `#/recovery` or the startup ledger says the last boot failed (automatic safe mode), the mod runtime module is never imported. This is the one guarantee that holds even if a mod corrupts the DOM or patches globals.

### 3.4 Health probe

Run at the next animation frame plus one idle callback after a mod-affecting change, and once after boot completes.

Checks (all host facts, no mod input):
1. `[data-syntax-sealed="rail"]` exists, has a non-zero bounding box inside the viewport, and computed `display`, `visibility`, `opacity` make it visible.
2. For the center point of each sealed nav link, `document.elementFromPoint` returns the link or a descendant (nothing covers it).
3. `html` and `body` do not have `pointer-events: none`, and `body` is not `overflow: hidden` while no core or mod dialog is open.
4. If the current route is sealed (`/extensions`, `/settings`), its root element is visible.

On failure:
1. Remove all **global** mod CSS (section 6.6) and re-probe. If that fixes it, re-add global CSS mod by mod in activation order until the probe fails, turn off that mod's global CSS, and show: "Algebra Tools hid part of Syntax's navigation. Its custom styles were turned off. [Inspect] [Re-enable]".
2. If removing CSS does not fix it, the cause is DOM manipulation. Disable the most recently activated mod (the probe runs after each activation, so the culprit is known) and toast the same way.
3. If the probe still fails with no mods active, it is a core bug: log it and show the sealed "Restart in safe mode" toast.

---

## 4. The extension model

### 4.1 Five mechanisms

| Mechanism | Use it to | Composes? | Reference analog |
|---|---|---|---|
| **Registries** | Add screens, Library entries, blocks, commands, shortcuts, settings, panels, sounds, document types, services | Yes; IDs are namespaced so they never collide | Fabric registries with `namespace:path`; VS Code contribution points |
| **Slots** | Add UI into a named place | Yes, ordered | VS Code `menus` with `when` and `group@n`; Obsidian `addStatusBarItem` |
| **Events** | Observe something that happened | Yes | Obsidian `Workspace.on('file-open')`; Fabric callback events |
| **Hooks** | Intercept behavior: transform a value (filter), allow or refuse an action (veto), wrap an operation (wrap) | Yes, chained | Fabric `ActionResult` PASS/SUCCESS/FAIL events; MixinExtras `@WrapOperation` |
| **Patches** | Change an existing component: `wrap`, `props`, `replace`; plus global CSS | `wrap` and `props` chain; `replace` is exclusive | Mixin `@Inject` / `@ModifyArg` / `@Overwrite`; MixinExtras `@WrapMethod` |

Mods use the same five to expose their own extension points (`ctx.ui.defineSlot`, `ctx.events.define`, `ctx.hooks.define`, `ctx.patch.defineSurface`, `defineService`). Fabric API itself is a set of mods built on the loader ([Fabric README](https://github.com/FabricMC/fabric/blob/HEAD/README.md)); Syntax core is likewise the first user of its own API.

### 4.2 One ordering rule

Every contribution to a shared target (slot entries, hook handlers, patch layers, keybindings, event listeners) accepts:

```ts
interface Ordering {
  order?: number               // default 0
  before?: readonly string[]   // mod IDs that must come after this one
  after?: readonly string[]    // mod IDs that must come before this one
}
```

Resolution, identical everywhere:
1. Topologically sort by `before`/`after` constraints (this is Fabric's `addPhaseOrdering`, with mod IDs instead of phase IDs; [Event.java](https://github.com/FabricMC/fabric/blob/1.21.4/fabric-api-base/src/main/java/net/fabricmc/fabric/api/event/Event.java)).
2. Within unconstrained groups, ascending `order`.
3. Ties: core (`syntax`) first, then mods in dependency order (providers before dependents), then by mod ID alphabetically. Deterministic on every device.
4. A constraint cycle is ignored for the edges in the cycle and produces a conflict report entry naming both mods (Fabric logs a warning on cycles too).

"Comes first" means: renders first (left or top) in a slot, runs first in a hook chain, and sits **closest to the core component** in a wrap chain (MixinExtras: "The first to be applied receives an `Operation` representing the vanilla call", [WrapOperation](https://github.com/LlamaLad7/MixinExtras/wiki/WrapOperation)).

### 4.3 Failure semantics (API-facing)

The reliability design owns thresholds and the auto-disable policy. The API guarantees what happens at the failure site:

| Failure | Immediate effect | Recorded as |
|---|---|---|
| `activate` throws or rejects | Mod not active; every registration it made is disposed | `activate` failure |
| Slot entry render throws | That entry renders nothing (shell and Library slots) or a compact error card (page-level slots) | `slot:<id>` |
| Patch layer throws (`wrap`, `props`, `replace`) | That layer is removed for this mount; the next inner layer or the core component renders | `patch:<surface>` |
| Hook handler throws | Skipped for this call; the value passes through unchanged (filter), counts as `pass` (veto), calls `next` (wrap) | `hook:<id>` |
| Event listener throws | Logged; other listeners still run | `event:<id>` |
| Predicate (`when`) throws | Treated as `false` | `when:<target>` |
| Command throws | Toast "Algebra Tools: 'Open formula sheet' failed. [Inspect]" | `command:<id>` |
| Service method throws | Error rethrown to the caller, attributed to the provider | `service:<id>` (provider) |
| Screen or custom page throws | Existing error card with "Turn off" and "Back" | `screen:<id>` |

Every record goes into one failure ledger keyed by mod and revision. The reliability design decides when the ledger turns a mod off (BRIEF: "auto-disable of a crashing extension with a toast ... Inspect and Re-enable"). This replaces the current "any command error quarantines the mod" rule.

---

## 5. The `@syntax/api` public surface

The SDK is one package with one version, organized as below. Each block is a real file in `packages/sdk/src/`. Every exported member carries `@since` (Obsidian's convention, [obsidian.d.ts](https://raw.githubusercontent.com/obsidianmd/obsidian-api/master/obsidian.d.ts)) and, when applicable, `@deprecated` with the replacement. Signatures below are the contract; implementation lives in core.

Host modules (shared single instances, not bundled by mods) become: `react`, `react-dom`, `react-dom/client`, `react/jsx-runtime`, `react/jsx-dev-runtime`, `framer-motion`, `zod`, `@syntax/api`, `@syntax/ui`, `@syntax/ui/math`, `@syntax/draw`, `@syntax/blocks`. Adding `zod` (core already depends on `zod ^4.6.7`) gives blocks and settings one schema library with JSON Schema export for the future MCP tooling.

### 5.1 Lifecycle and context (`mod.ts`)

```ts
import type { ComponentType, ReactNode } from 'react'

/** @since 0.1.0 */
export interface SyntaxMod {
  /** Called once per activation. Register everything here or later; all of it is disposed on unload. */
  activate(ctx: ModContext): void | Promise<void>
}

/** @since 0.1.0 */
export function defineExtension(mod: SyntaxMod): SyntaxMod

/** @since 0.1.0 */
export interface ModContext {
  readonly mod: ModInfo
  readonly api: ApiInfo
  /** Aborted when the mod unloads (disable, update, uninstall, live reload). */
  readonly signal: AbortSignal
  onDispose(cleanup: () => void | Promise<void>): void

  readonly nav: NavApi
  readonly screens: ScreensApi
  readonly library: LibraryApi
  readonly player: PlayerApi
  readonly blocks: BlocksApi
  readonly commands: CommandsApi
  readonly keys: KeysApi
  readonly ui: UiApi
  readonly settings: SettingsApi
  readonly notify: NotifyApi
  readonly sound: SoundApi
  readonly sema: SemaApi
  readonly storage: StorageApi
  readonly documents: DocumentsApi
  readonly progress: ProgressApi
  readonly events: EventsApi
  readonly hooks: HooksApi
  readonly patch: PatchApi
  readonly services: ServicesApi
  readonly account: AccountApi
  readonly theme: ThemeApi
  readonly assets: AssetsApi
  readonly styles: StylesApi
  readonly dom: DomApi
  readonly dev: DevApi
  /** Unstable APIs. Usage is recorded and shown in the compatibility report. */
  readonly experimental: ExperimentalApi
}

/** @since 0.1.0 */
export interface ModInfo {
  readonly id: string                 // "acme.algebra"
  readonly name: string
  readonly version: string
  /** Version of this mod that last activated on this device, or null on first run. Use it to migrate storage. */
  readonly previousVersion: string | null
  readonly channel: 'stable' | 'beta' | 'dev' | 'infra'
  readonly live: boolean              // running from `syntax dev`
}

/** @since 0.1.0 */
export interface ApiInfo {
  readonly version: string            // host SDK version, e.g. "0.4.2"
  /** Feature detection for optional or newer APIs (Obsidian's CHANGELOG recommends checking before calling). */
  has(feature: ApiFeature): boolean
}
export type ApiFeature = 'panels' | 'documents' | 'sema' | 'internal-surfaces' | (string & {})
```

### 5.2 Shared primitives (`primitives.ts`)

```ts
/** `modId:localId`. Local IDs passed to ctx.* are qualified with the calling mod's ID automatically. @since 0.1.0 */
export type QualifiedId = `${string}:${string}`

/** @since 0.1.0 */
export type Disposer = () => void

/** @since 0.1.0 (section 4.2) */
export interface Ordering {
  order?: number
  before?: readonly string[]
  after?: readonly string[]
}

/** Read-only snapshot used by every `when` predicate. Predicates replace VS Code's when-clause strings with typed functions. @since 0.1.0 */
export interface AppState {
  readonly route: RouteInfo
  readonly theme: 'light' | 'dark'
  readonly soundOn: boolean
  readonly signedIn: boolean
  readonly lesson: LessonState | null
  /** Where keyboard focus is, so shortcuts can avoid text inputs. */
  readonly focus: 'page' | 'text-input' | 'palette' | 'dialog'
}
export type When = (state: AppState) => boolean

/** Lucide icon name, package-relative asset path, or a component. @since 0.1.0 */
export type IconRef = string | ComponentType<{ size?: number }>
```

### 5.3 Navigation and screens (`nav.ts`)

```ts
/** @since 0.1.0 */
export interface RouteInfo {
  readonly path: string                     // "/mod/acme.algebra/atlas/unit-2"
  readonly zone: 'sealed' | 'guarded' | 'open'
  readonly screen: QualifiedId | null       // "acme.algebra:atlas" when on a mod screen
  readonly params: Readonly<Record<string, string>>
}

/** @since 0.1.0 */
export interface NavApi {
  go(path: string, opts?: { replace?: boolean }): void
  back(): void
  current(): RouteInfo
  /** "/mod/<modId>/<screenId>/<subpath>" or the screen's custom path. */
  screenPath(screenId: string, subpath?: string): string
  openEntry(entryId: QualifiedId | string): void
  openLesson(entryId: QualifiedId | string, lessonId: string): void
}

/** @since 0.1.0 */
export interface ScreenDef {
  id: string
  title: string
  component: ComponentType<ScreenProps>
  /** Optional top-level path such as "/practice". Reserved paths throw ReservedTargetError; two mods claiming one path is a conflict. */
  path?: `/${string}`
  /** 'shell' keeps the header. 'immersive' hides it; core still shows the sealed Back control. */
  chrome?: 'shell' | 'immersive'
  icon?: IconRef
}
export interface ScreenProps {
  /** Everything after the screen's base path; screens do their own sub-routing. */
  subpath: string
  params: Readonly<Record<string, string>>
}

/** @since 0.1.0 */
export interface ScreensApi {
  add(screen: ScreenDef): Disposer
}
```

Default screen path stays `/mod/:modId/:screenId/*` (continuity with `src/ui/ModScreenPage.tsx` and `mods/activation.ts:31-33`), now with a sub-path so courses can deep link.

### 5.4 Library (`library.ts`)

Static display metadata lives in the manifest so the Library, recovery and Profile can show an entry **without running the mod** (and can show "failed to start" for a broken course). Runtime code attaches what it opens.

Manifest fragment (API-relevant fields only; packaging owns the full manifest):

```json
{
  "library": [
    {
      "id": "algebra-1",
      "kind": "course",
      "title": "Algebra 1",
      "summary": "Equations, graphs and functions, one idea at a time.",
      "cover": "assets/cover.svg",
      "accent": "#5b6cff",
      "recommends": ["syntax.draw"]
    }
  ]
}
```

```ts
/** @since 0.1.0 */
export interface LibraryEntryDef {
  id: string
  /** Display fields may be omitted when the manifest declares this entry. */
  kind?: 'course' | 'tool'
  title?: string
  summary?: string
  cover?: string
  accent?: string
  tags?: readonly string[]
  /** What opening the entry does: play a course in the core player, or open a screen. */
  open: { course: CourseDef | (() => Promise<CourseDef | { default: CourseDef }>) } | { screen: string }
  /** The base card for this entry. Other mods' patches on `library.card` still apply on top of it. */
  card?: ComponentType<LibraryCardProps>
}

/** What everyone (core, mods, hooks) sees for an entry. Host-computed. @since 0.1.0 */
export interface LibraryEntryView {
  readonly id: QualifiedId
  readonly ownerId: string
  readonly kind: 'course' | 'tool'
  readonly title: string
  readonly summary?: string
  readonly coverUrl?: string
  readonly accent?: string
  readonly tags: readonly string[]
  readonly status: 'ready' | 'starting' | 'failed' | 'disabled'
  /** Computed by the host from lesson records and the course outline; never reported by the mod. */
  readonly progress: ProgressSummary | null
  readonly recommends: readonly string[]
}

/** @since 0.1.0 */
export interface LibraryApi {
  add(entry: LibraryEntryDef): Disposer
  list(): readonly LibraryEntryView[]
  subscribe(listener: () => void): Disposer
}
```

### 5.5 Courses and the lesson player (`player.ts`)

The player is core. The content model (page kinds, block nodes, explanations) is owned by the Content and Blocks design; the shapes here are the minimum API contract that design must satisfy. Content is serializable data with qualified block references (Perseus- and H5P-style), and any page may drop to arbitrary code.

```ts
/** @since 0.1.0 */
export function defineCourse(course: CourseDef): CourseDef
export function defineLesson(lesson: LessonDef): LessonDef

export interface CourseDef {
  id: string
  title: string
  chapters: readonly ChapterDef[]
}
export interface ChapterDef { id: string; title: string; lessons: readonly LessonRef[] }
export interface LessonRef {
  id: string
  title: string
  kind?: 'lesson' | 'practice' | 'check'
  load: () => Promise<LessonDef | { default: LessonDef }>
}
export interface LessonDef {
  id: string
  /** Content version, for progress migration (see H5P upgrades). */
  version: string
  title: string
  pages: readonly PageDef[]
}
export type PageDef = BlocksPage | CustomPage
export interface BlocksPage { id: string; kind: 'blocks'; blocks: readonly BlockNode[]; draw?: boolean }
/** Arbitrary code: any React component, optionally graded through the same protocol as blocks. */
export interface CustomPage {
  id: string
  kind: 'custom'
  component: ComponentType<CustomPageProps>
  draw?: boolean
}
export interface CustomPageProps { lesson: LessonState; player: PlayerControls }

/** A serializable reference to a block. @since 0.1.0 */
export interface BlockNode<P = unknown> {
  block: QualifiedId        // "syntax:multiple-choice", "acme.number-line:number-line"
  v: number                 // block props major version
  props: P
  key?: string
}

/** Live state the player exposes to slots, hooks and custom pages. @since 0.1.0 */
export interface LessonState {
  readonly entryId: QualifiedId
  readonly lessonId: string
  readonly lessonVersion: string
  readonly pageIndex: number
  readonly pageCount: number
  readonly pageId: string
  readonly status: 'idle' | 'answering' | 'correct' | 'incorrect' | 'revealed' | 'complete'
}

/** Inside a lesson (custom pages, lesson slots, patches on lesson surfaces). @since 0.1.0 */
export interface PlayerControls {
  check(): void
  reveal(): void
  reset(): void
  next(): void
  previous(): void
  /** Custom pages report their own result through the same path blocks use. */
  report(result: GradeResult): void
  setCanContinue(can: boolean): void
}

/** @since 0.1.0 */
export interface PlayerApi {
  /** The lesson currently open, if any. */
  current(): LessonState | null
  subscribe(listener: () => void): Disposer
}
```

Player extension points: slots `lesson.header.actions`, `lesson.toolbar`, `lesson.page.below`, `lesson.workspace`, `lesson.completion.actions`; surfaces `lesson.page`, `lesson.controls`, `lesson.feedback`, `lesson.explanation`, `lesson.completion`; hooks `lesson.content`, `problem.grade`, `player.continue`, `xp.award`; events `lesson.*`, `page.shown`, `problem.*` (all listed in 5.8, 5.12, 5.13).

### 5.6 Blocks (`blocks.ts`)

The full block contract (scene description, action schema, tutor hints, accessibility notes) belongs to the Content and Blocks design. The API surface fixes identity, versioning, registration and cross-mod resolution.

```ts
import type { ZodType } from 'zod'

/** @since 0.1.0 */
export interface BlockDef<P, A = unknown> {
  id: string                 // qualified as "<modId>:<id>"
  /** Props contract major version. Content written for v1 keeps working via `migrate` when v2 ships. */
  version: number
  title: string
  schema: ZodType<P>
  component: ComponentType<BlockProps<P, A>>
  /** Pure, render-free grading (Perseus separates perseus-score from rendering). */
  grade?: (props: P, answer: A) => GradeResult
  solution?: (props: P) => A
  describe?: (props: P, answer: A | undefined) => string
  /** Upgrades from older majors, keyed by the version being upgraded from (H5P upgrades.js). */
  migrate?: Readonly<Record<number, (props: unknown) => unknown>>
}
export interface BlockProps<P, A> {
  props: P
  answer: A | undefined
  onAnswer(answer: A): void
  status: LessonState['status']
}
export interface GradeResult { correct: boolean; feedback?: string; partial?: number }

/** Typed constructor for authors. `block(MultipleChoice, {...})` returns a BlockNode with the right id and v. @since 0.1.0 */
export function block<P>(def: BlockDef<P> | BlockRef<P>, props: P): BlockNode<P>

/** A type-only handle for a block defined by another mod (no code import needed). @since 0.1.0 */
export interface BlockRef<P> { readonly id: QualifiedId; readonly version: number; readonly __props?: P }
export function blockRef<P>(id: QualifiedId, version: number): BlockRef<P>

/** @since 0.1.0 */
export interface BlocksApi {
  register<P, A>(def: BlockDef<P, A>): Disposer
  /** Resolve for rendering a block inside a mod's own screen. */
  get(id: QualifiedId): RegisteredBlock | undefined
}
export interface RegisteredBlock {
  readonly id: QualifiedId
  readonly ownerId: string
  readonly version: number
  readonly title: string
}

/** Render any registered block anywhere (a tool's screen, a custom page). @since 0.1.0 */
export function BlockView(props: { node: BlockNode; onResult?: (r: GradeResult) => void }): ReactNode
```

Resolution rules: a `BlockNode` resolves by `block` ID in the host registry. Blocks from `@syntax/blocks` are pre-registered by core under `syntax:`. If `node.v` is older than the registered `version`, `migrate` runs in order; if newer, the node renders a placeholder: "This problem needs a newer version of Number Line (1.x installed). [Update]". If the block is missing, the placeholder names the providing mod and offers Install.

### 5.7 Commands and keyboard shortcuts (`commands.ts`)

```ts
/** @since 0.1.0 */
export interface CommandDef {
  id: string
  title: string
  /** Palette group heading. Defaults to the mod name. */
  category?: string
  icon?: IconRef
  keywords?: readonly string[]
  /** Shorthand for ctx.keys.bind({ key, command: id }). */
  shortcut?: KeyChord | readonly KeyChord[]
  /** Listed and runnable only when true (VS Code `enablement`, as a typed predicate). */
  when?: When
  run(args?: unknown): void | Promise<void>
}

/** "Mod" is Ctrl on Windows and Linux, Cmd on macOS. Examples: "Mod+Shift+D", "Alt+ArrowRight". @since 0.1.0 */
export type KeyChord = string

/** @since 0.1.0 */
export interface CommandsApi {
  add(command: CommandDef): Disposer
  /** Run any command, including another mod's ("acme.draw:toggle"), for cross-compatibility. */
  run(id: QualifiedId | string, args?: unknown): Promise<void>
  list(): readonly CommandView[]
}
export interface CommandView { id: QualifiedId; ownerId: string; title: string; category: string; shortcut: readonly KeyChord[] }

/** @since 0.1.0 */
export interface KeysApi {
  bind(binding: { key: KeyChord; command: QualifiedId | string; when?: When } & Ordering): Disposer
}
```

The palette (cmdk) shows mod commands grouped by `category`, with the mod's icon as attribution. Shortcuts are dispatched by one core keydown listener (today `AppShell.tsx:140` handles only `Mod+K`); bindings with `focus === 'text-input'` are skipped unless `when` opts in. Two enabled bindings for the same chord whose `when` both pass at keypress time are a runtime conflict: the ordering rule picks the first, and the conflict report names both. A shortcut editor in Settings is deferred (it is extensibility, ranked last); the conflict report ships now.

### 5.8 UI slots and panels (`ui.ts`)

```ts
/** Stable slots. Mods add their own via module augmentation (see defineSlot). @since 0.1.0 */
export interface SlotMap {
  'shell.header.actions': {}                                        // inside the header, left of the sealed rail's right group
  'home.sections': {}                                               // between Home hero and Library preview
  'library.header': {}                                              // above the course grid
  'library.card.badges': { entry: LibraryEntryView }                // corner badges on each card
  'library.card.menu': { entry: LibraryEntryView }                  // items in each card's overflow menu
  'course.details': { entry: LibraryEntryView }                     // course details panel (recommended tools live here)
  'lesson.header.actions': { lesson: LessonState }
  'lesson.toolbar': { lesson: LessonState; player: PlayerControls }
  'lesson.page.below': { lesson: LessonState }
  'lesson.workspace': { lesson: LessonState }                       // mode 'single': the split-view workspace (drawing)
  'lesson.completion.actions': { lesson: LessonState; result: LessonResult }
  'profile.sections': {}
}
export type SlotId = keyof SlotMap

/** @since 0.1.0 */
export interface SlotEntry<C> extends Ordering {
  id: string
  component: ComponentType<{ context: C }>
  when?: (context: C, state: AppState) => boolean
}

/** A handle to a slot defined by a mod (cross-compatibility). @since 0.1.0 */
export interface SlotHandle<C> { readonly id: QualifiedId; readonly mode: 'list' | 'single'; readonly __ctx?: C }

/** @since 0.1.0 */
export interface PanelDef {
  id: string
  title: string
  icon: IconRef
  component: ComponentType<{ close(): void }>
  /** Where the toggle button appears. The panel opens as a right split view on any open-zone screen. */
  toggle?: 'header' | 'lesson-toolbar' | 'none'
  when?: When
  defaultWidth?: number
}

/** @since 0.1.0 */
export interface UiApi {
  slot<K extends SlotId>(slot: K, entry: SlotEntry<SlotMap[K]>): Disposer
  slot<C>(slot: SlotHandle<C>, entry: SlotEntry<C>): Disposer
  defineSlot<C>(id: string, opts?: { mode?: 'list' | 'single' }): SlotHandle<C>
  panel(panel: PanelDef): Disposer
  openPanel(id: QualifiedId | string): void
  closePanel(id: QualifiedId | string): void
}

/** Render a slot (core uses the same component). @since 0.1.0 */
export function Slot<K extends SlotId>(props: { name: K; context: SlotMap[K]; className?: string }): ReactNode
export function Slot<C>(props: { name: SlotHandle<C>; context: C; className?: string }): ReactNode
```

Slot modes: `list` slots render every passing entry in order. `single` slots (`lesson.workspace`) show one entry at a time; if several pass, the host renders a small sealed switcher (tabs with mod icons) and remembers the user's choice per slot. This is how `@syntax/draw` and a hypothetical graphing-calculator tool coexist in the lesson workspace.

Panels generalize the original drawing toggle (a top-right button opening a split view, BRIEF section 2) so any tool can offer a side workspace on any screen.

### 5.9 Settings (`settings.ts`)

```ts
import type { ZodObject, ZodRawShape, infer as Infer } from 'zod'

/** @since 0.1.0 */
export interface SettingsApi {
  /**
   * Declares this mod's settings. Core renders a form under Settings > Extensions > <mod name>,
   * generated from the schema (labels from .describe(), like Raycast preferences and H5P semantics.json).
   * `page` replaces the generated form with a custom component.
   */
  define<S extends ZodRawShape>(def: {
    schema: ZodObject<S>
    page?: ComponentType<{ settings: SettingsHandle<Infer<ZodObject<S>>> }>
    /** Synced across devices with the account (default true). Large or device-specific values: false. */
    sync?: boolean
  }): SettingsHandle<Infer<ZodObject<S>>>
}

/** @since 0.1.0 */
export interface SettingsHandle<T> {
  get(): T
  set(patch: Partial<T>): Promise<void>
  subscribe(listener: (value: T) => void): Disposer
}
```

Invalid stored values (after a schema change) are reset field by field to defaults, with a dev-mode warning, instead of throwing.

### 5.10 Notifications, sounds, Sema (`feedback.ts`)

```ts
/** @since 0.1.0 */
export interface NotifyApi {
  /** Sonner toast, top-right on desktop. The host adds the mod name as attribution. Same `id` replaces, not stacks. */
  toast(toast: {
    message: string
    description?: string
    kind?: 'info' | 'success' | 'warning' | 'error'
    action?: { label: string; run(): void }
    id?: string
    durationMs?: number
  }): string
  dismiss(id: string): void
}

/** One-to-one with the files in public/assets/sounds/. @since 0.1.0 */
export type SoundCue =
  | 'lightweight-choice' | 'toggle-on' | 'toggle-off'
  | 'correct' | 'incorrect' | 'hint' | 'continue'
  | 'drag-started' | 'drag-released' | 'highlight-node'
  | 'lesson-complete' | 'course-complete' | 'skill-check-failed'
  | 'xp-tally-1' | 'xp-tally-2' | 'xp-tally-3' | 'xp-tally-4' | 'xp-tally-5' | 'xp-tally-final'
  /** @deprecated since 0.1.0, use 'lightweight-choice' */ | 'click'
  /** @deprecated since 0.1.0, use 'lesson-complete' */ | 'complete'

/** @since 0.1.0 */
export interface SoundApi {
  /** Respects the user's sound toggle. Passes through the `sound.play` hook (sound packs). */
  play(cue: SoundCue | QualifiedId): void
  /** Adds a custom cue "<modId>:<id>" from a package asset. */
  register(sound: { id: string; src: string }): Disposer
  readonly enabled: boolean
}

/** @since 0.1.0 */
export interface SemaApi {
  /** A short speech bubble from the mascot. Queued; the same text within 2 seconds is dropped. Passes through `sema.say`. */
  say(text: string, opts?: { expression?: SemaExpression; durationMs?: number }): void
  react(reaction: 'correct' | 'incorrect' | 'celebrate' | 'think' | 'wave'): void
}
/** Mirrors SEMA_EXPRESSIONS in src/mascot. */
export type SemaExpression = string
```

### 5.11 Storage, documents, progress (`data.ts`)

All local (IndexedDB), per mod and per channel, kept on uninstall, deletable per course at the bottom of Profile (settled decisions, BRIEF section 2). Settings are the only synced mod data.

```ts
/** @since 0.1.0 */
export interface StorageApi {
  get<T>(key: string): Promise<T | undefined>
  set<T>(key: string, value: T): Promise<void>
  delete(key: string): Promise<void>
  keys(): Promise<readonly string[]>
  clear(): Promise<void>
  subscribe(key: string, listener: (value: unknown) => void): Disposer
}

/** User-visible saved work (drawings, notes) that appears under "Saved documents" in Library. @since 0.1.0 */
export interface DocumentsApi {
  registerType(type: { id: string; title: string; icon?: IconRef; open: { screen: string } | { panel: string } }): Disposer
  create<T>(input: { type: string; title: string; data: T }): Promise<DocumentView<T>>
  get<T>(id: string): Promise<DocumentView<T> | undefined>
  update<T>(id: string, patch: { title?: string; data?: T }): Promise<void>
  list(filter?: { type?: string }): Promise<readonly DocumentView[]>
  delete(id: string): Promise<void>
}
export interface DocumentView<T = unknown> { id: string; type: QualifiedId; title: string; data: T; updatedAt: number }

/** @since 0.1.0 */
export interface ProgressApi {
  /** Courses played by the core player are recorded automatically. Custom screens report here. */
  recordLesson(entryId: string, lessonId: string, result: { status: 'started' | 'completed'; score?: number; xp?: number }): Promise<void>
  get(entryId: string): Promise<CourseProgressRecord>
  /** Host-computed: completed lessons over lessons in the outline, plus the resume target. */
  summary(entryId: string): Promise<ProgressSummary | null>
  reset(entryId: string): Promise<void>
}
export interface CourseProgressRecord {
  lessons: Readonly<Record<string, { status: 'started' | 'completed'; score?: number; xp?: number; version: string; at: number }>>
}
export interface ProgressSummary { completed: number; total: number; resume?: { lessonId: string } }
```

The current `ModProgressStore.set({completed, total})` (`types.ts:80-84`) is removed: a summary is a fact the host computes, not a claim the mod makes (BRIEF section 2: "compute facts in the host").

### 5.12 Events and hooks (`events.ts`, `hooks.ts`)

```ts
/** Events the app emits. Observe only. @since 0.1.0 */
export interface AppEventMap {
  'app.ready': {}
  'route.changed': { route: RouteInfo; previous: RouteInfo | null }
  'theme.changed': { theme: 'light' | 'dark' }
  'sound.toggled': { enabled: boolean }
  'account.changed': { signedIn: boolean }
  'mod.activated': { id: string; version: string }
  'mod.deactivated': { id: string; reason: 'disabled' | 'updated' | 'uninstalled' | 'failed' | 'reload' }
  'library.opened': {}
  'course.opened': { entryId: QualifiedId }
  'lesson.started': { lesson: LessonState }
  'page.shown': { lesson: LessonState }
  'problem.checked': { lesson: LessonState; block: QualifiedId | null; result: GradeResult; attempt: number }
  'problem.revealed': { lesson: LessonState; block: QualifiedId | null }
  'lesson.completed': { lesson: LessonState; result: LessonResult }
  'course.completed': { entryId: QualifiedId }
  'document.saved': { id: string; type: QualifiedId }
}
export interface LessonResult { correct: number; total: number; xp: number; durationMs: number }

/** @since 0.1.0 */
export interface EventsApi {
  on<K extends keyof AppEventMap>(name: K, listener: (event: AppEventMap[K]) => void, opts?: { once?: boolean }): Disposer
  /** A mod's own event, e.g. "acme.algebra:unit-unlocked", for other mods to observe. */
  define<P>(name: string): EventHandle<P>
}
export interface EventHandle<P> {
  readonly id: QualifiedId
  emit(payload: P): void
  on(listener: (payload: P) => void, opts?: { once?: boolean }): Disposer
}
```

Hooks come in three kinds, borrowed from Fabric's `ActionResult` events ([tutorial:events](https://wiki.fabricmc.net/tutorial:events)) and MixinExtras wrappers:

```ts
/** filter: value in, value out, chained in order. */
export interface FilterHook<V, C = {}> { kind: 'filter'; handler: (value: V, context: C) => V }
/** veto: first non-'pass' verdict wins (Fabric PASS / SUCCESS / FAIL). */
export type Verdict = 'pass' | 'allow' | 'deny' | { redirect: string }
export interface VetoHook<E> { kind: 'veto'; handler: (event: E) => Verdict }
/** wrap: call next() to continue the chain (MixinExtras @WrapOperation). */
export interface WrapHook<C, R> { kind: 'wrap'; handler: (context: C, next: (context: C) => R) => R }

/** Stable hooks. Handlers are synchronous so they can run during render. @since 0.1.0 */
export interface HookMap {
  /** Sealed destinations (/extensions, /recovery, /settings, /library) ignore 'deny' and redirects. */
  'nav.before': VetoHook<{ from: RouteInfo; to: string }>
  /** Sort, group, annotate or hide. Hiding shows a sealed "N hidden by <mod>. Show all" line. */
  'library.entries': FilterHook<readonly LibraryEntryView[]>
  /** Change lesson content before it plays (a "hard mode" or accessibility mod). */
  'lesson.content': FilterHook<LessonDef, { entryId: QualifiedId }>
  'problem.grade': WrapHook<{ block: QualifiedId | null; props: unknown; answer: unknown; lesson: LessonState }, GradeResult>
  /** Return 'deny' to block Continue (for example "draw your work first"). */
  'player.continue': VetoHook<{ lesson: LessonState }>
  'xp.award': FilterHook<number, { lesson: LessonState; reason: 'problem' | 'lesson' }>
  /** Return null to mute this cue, or another cue to swap it (sound packs). */
  'sound.play': FilterHook<SoundCue | QualifiedId | null>
  'sema.say': FilterHook<{ text: string; expression?: SemaExpression } | null>
}

/** @since 0.1.0 */
export interface HooksApi {
  tap<K extends keyof HookMap>(name: K, handler: HookMap[K]['handler'], opts?: Ordering & { when?: When }): Disposer
  /** A mod's own hook point (cross-compatibility). */
  defineFilter<V, C = {}>(id: string): HookPoint<FilterHook<V, C>>
  defineVeto<E>(id: string): HookPoint<VetoHook<E>>
  defineWrap<C, R>(id: string): HookPoint<WrapHook<C, R>>
}
export interface HookPoint<H extends { handler: unknown }> {
  readonly id: QualifiedId
  tap(handler: H['handler'], opts?: Ordering & { when?: When }): Disposer
  /** Run the chain. Defined only for the owning mod's code paths, but callable by anyone. */
  run: H extends FilterHook<infer V, infer C> ? (value: V, context: C) => V
     : H extends VetoHook<infer E> ? (event: E) => Verdict
     : H extends WrapHook<infer C, infer R> ? (context: C, base: (context: C) => R) => R
     : never
}
```

Hook chains reuse the array-backed invoker idea from Fabric's `EventFactory.createArrayBacked` ([EventFactory.java](https://github.com/FabricMC/fabric/blob/1.21.4/fabric-api-base/src/main/java/net/fabricmc/fabric/api/event/EventFactory.java)): zero handlers costs nothing, one handler is called directly, and the composed chain is rebuilt only when handlers change, not on every call.

### 5.13 Patches and surfaces (`patch.ts`)

```ts
/** Stable surfaces: typed props, versioned, covered by the deprecation policy. @since 0.1.0 */
export interface SurfaceMap {
  'home.page':          { version: 1; props: { onNavigate(path: string): void } }
  'home.hero':          { version: 1; props: { greeting: string; continueEntry: LibraryEntryView | null } }
  'library.card':       { version: 1; props: LibraryCardProps }
  'library.empty':      { version: 1; props: {} }
  'course.details':     { version: 1; props: { entry: LibraryEntryView; course: CourseDef | null } }
  'lesson.page':        { version: 1; props: { lesson: LessonState; page: PageDef; children: ReactNode } }
  'lesson.controls':    { version: 1; props: { lesson: LessonState; player: PlayerControls; canContinue: boolean } }
  'lesson.feedback':    { version: 1; props: { lesson: LessonState; result: GradeResult } }
  'lesson.explanation': { version: 1; props: { lesson: LessonState; children: ReactNode } }
  'lesson.completion':  { version: 1; props: { lesson: LessonState; result: LessonResult; onExit(): void } }
  'shell.sema':         { version: 1; props: { expression: SemaExpression; speaking: string | null } }
}
export interface LibraryCardProps { entry: LibraryEntryView; onOpen(): void; layout: 'grid' | 'row' | 'hero' }
export type SurfaceId = keyof SurfaceMap
export type SurfaceProps<K extends SurfaceId> = SurfaceMap[K]['props']

/** Any other non-sealed core component, by its generated ID. No compatibility promise. @since 0.1.0 */
export interface InternalSurface { readonly internal: string }
export function internal(id: string): InternalSurface      // e.g. internal('ui/LibraryPage#DocumentRow')

/** Wrap: render Original (or not) around your own UI. May use hooks. */
export type Wrapper<P> = (props: P, Original: ComponentType<P>) => ReactNode

/** @since 0.1.0 */
export interface PatchOptions<P> extends Ordering {
  /** Shown in conflict reports and the Extensions manager (Mixin asks overwrite authors to document why). */
  reason?: string
  /** Default false: a missing target skips the patch with a warning. True: activation fails (Mixin `require`). */
  required?: boolean
  /** Apply only for some props, e.g. only to your own Library card. */
  when?: (props: P) => boolean
}
export interface ReplaceOptions<P> extends PatchOptions<P> {
  /** Higher wins when two replacements apply to the same render. Default 0. */
  priority?: number
}

/** @since 0.1.0 */
export interface PatchApi {
  wrap<K extends SurfaceId>(surface: K, wrapper: Wrapper<SurfaceProps<K>>, opts?: PatchOptions<SurfaceProps<K>>): Disposer
  props<K extends SurfaceId>(surface: K, map: (props: SurfaceProps<K>) => SurfaceProps<K>, opts?: PatchOptions<SurfaceProps<K>>): Disposer
  replace<K extends SurfaceId>(surface: K, component: ComponentType<SurfaceProps<K>>, opts?: ReplaceOptions<SurfaceProps<K>>): Disposer

  wrap(surface: InternalSurface, wrapper: Wrapper<any>, opts?: PatchOptions<any>): Disposer
  props(surface: InternalSurface, map: (props: any) => any, opts?: PatchOptions<any>): Disposer
  replace(surface: InternalSurface, component: ComponentType<any>, opts?: ReplaceOptions<any>): Disposer

  /** Make one of your own components patchable by other mods under "<modId>:<id>". */
  defineSurface<P>(id: string, component: ComponentType<P>, opts?: { version?: number }): ComponentType<P>
}
```

Section 6 explains composition and conflicts.

### 5.14 Services (`services.ts`)

```ts
/** A typed, versioned handle. Publish it from a types-only package or copy the one-line definition. @since 0.1.0 */
export interface ServiceToken<T> { readonly id: QualifiedId; readonly version: string; readonly __type?: T }
export function defineService<T>(id: QualifiedId, version: string): ServiceToken<T>

/** @since 0.1.0 */
export interface ServicesApi {
  /** One provider per service ID. A second provider is a conflict (section 6.5). Methods are wrapped so throws are attributed to the provider. */
  provide<T extends object>(token: ServiceToken<T>, impl: T): Disposer
  /**
   * Required: returns the implementation or throws ServiceUnavailableError, which fails activation
   * with a message naming the service, the range, and who provides what.
   * Range defaults to "^<token.version>" (the version this mod was compiled against).
   * If the provider later unloads, this mod is unloaded too and restarted when the provider returns.
   */
  require<T extends object>(token: ServiceToken<T>, range?: string): T
  /** Optional: a live handle; never throws. */
  optional<T extends object>(token: ServiceToken<T>, range?: string): ServiceHandle<T>
}

/** @since 0.1.0 */
export interface ServiceHandle<T> {
  readonly available: boolean
  readonly api: T | undefined
  readonly version: string | undefined
  readonly providerId: string | undefined
  subscribe(listener: () => void): Disposer
}
```

Why runtime tokens rather than manifest `services.requires` (the PlugOS model in `src/extensions/services.ts:116-125`): the host already activates mods in dependency order (mod-level `requires`, section 7.2), so by the time a consumer calls `require`, its provider is active. Recording `require` and `optional` calls gives the host the true service graph as a computed fact, without the author repeating it in JSON.

### 5.15 Account, theme, assets, styles, DOM helpers, dev (`env.ts`)

```ts
/** Read-only. Mods cannot sign in, sign out, or touch sync. @since 0.1.0 */
export interface AccountApi {
  get(): AccountView
  subscribe(listener: (account: AccountView) => void): Disposer
}
export interface AccountView {
  readonly signedIn: boolean
  /** Stable per user and per mod (a hash of the account ID and the mod ID), so mods can key data without seeing the real ID. */
  readonly userKey: string | null
  readonly displayName: string | null
  readonly avatarUrl: string | null
}

/** No theme system yet. Mods read the mode and the stable token names; only a future theme system will set them app-wide. @since 0.1.0 */
export interface ThemeApi {
  readonly mode: 'light' | 'dark'
  subscribe(listener: (mode: 'light' | 'dark') => void): Disposer
  /** Current computed value of a documented token. */
  token(name: ThemeToken): string
}
/** The documented subset of @syntax/ui custom properties (packages/ui/src/styles). Grows by minor releases. */
export type ThemeToken =
  | '--sx-ui-text' | '--sx-ui-muted' | '--sx-ui-tertiary'
  | '--sx-ui-card-bg' | '--sx-ui-surface-subtle'
  | '--sx-ui-border' | '--sx-ui-border-strong'
  | '--sx-ui-accent' | '--sx-ui-accent-fill'
  | '--sx-ui-success' | '--sx-ui-danger' | '--sx-ui-warning'
  | '--sx-ui-radius' | '--sx-ui-font-body'

export interface AssetsApi { url(path: string): string }

/** @since 0.1.0 */
export interface StylesApi {
  /** Default scope 'mod': applies only inside this mod's roots. 'global' is a patch (section 6.6). */
  add(css: string, opts?: { id?: string; scope?: 'mod' | 'global'; reason?: string }): Disposer
}

/** Obsidian Component helpers: tracked and cleaned up on unload. @since 0.1.0 */
export interface DomApi {
  on<K extends keyof WindowEventMap>(target: Window, type: K, listener: (e: WindowEventMap[K]) => void, opts?: AddEventListenerOptions): Disposer
  on<K extends keyof DocumentEventMap>(target: Document, type: K, listener: (e: DocumentEventMap[K]) => void, opts?: AddEventListenerOptions): Disposer
  on(target: EventTarget, type: string, listener: EventListener, opts?: AddEventListenerOptions): Disposer
  interval(fn: () => void, ms: number): Disposer
  timeout(fn: () => void, ms: number): Disposer
  frame(fn: (time: number) => void): Disposer
}

export interface DevApi {
  /** In-memory state kept across live reloads from `syntax dev`. */
  readonly state: Record<string, unknown>
  log(...args: unknown[]): void
}

/** Starts empty. New APIs land here first, then move to stable in a minor release. */
export interface ExperimentalApi {}
```

### 5.16 React hooks and components (`react.ts`)

Every piece of mod UI renders inside `<ModLayer>`, so these hooks know which mod is calling and attribute accordingly.

```ts
/** @since 0.1.0 */
export function useMod(): ModContext
export function useAppState(): AppState
export function useRoute(): RouteInfo
export function useTheme(): 'light' | 'dark'
export function useSettings<T>(handle: SettingsHandle<T>): T
export function useStorage<T>(key: string, initial: T): [T, (next: T) => Promise<void>]
export function useService<T extends object>(token: ServiceToken<T>, range?: string): ServiceHandle<T>
export function useAccount(): AccountView
export function useProgress(entryId: QualifiedId | string): ProgressSummary | null
export function useAppEvent<K extends keyof AppEventMap>(name: K, listener: (e: AppEventMap[K]) => void): void
export function useLesson(): { lesson: LessonState; player: PlayerControls } | null
export function ModLink(props: { to: string; children: ReactNode; className?: string }): ReactNode
// plus Slot and BlockView from 5.8 and 5.6
```

### 5.17 Errors (`errors.ts`)

```ts
/** @since 0.1.0 */
export class SyntaxModError extends Error { readonly code: SyntaxModErrorCode; readonly modId: string | null; readonly hint?: string }
export type SyntaxModErrorCode =
  | 'RESERVED_TARGET'        // route, shortcut, namespace or sealed component
  | 'DUPLICATE_ID'
  | 'SERVICE_UNAVAILABLE'
  | 'SERVICE_CONFLICT'
  | 'TARGET_MISSING'         // required patch target not found
  | 'API_UNAVAILABLE'        // ctx.api.has(...) was false and the call was made anyway
  | 'DISPOSED'               // registration after unload
export class ReservedTargetError extends SyntaxModError {}
export class ServiceUnavailableError extends SyntaxModError {}
```

Every message is plain English with a fix hint, for example:
`"acme.geometry-course" needs service "syntax.draw:canvas" ^2.0.0, but Draw 1.4.0 provides 1.4.0. Update Draw, or loosen the range in ctx.services.require(DrawCanvas, '^1.4.0').`

---

## 6. Patching in depth

### 6.1 Surfaces: how core components become patchable

Core marks a component patchable at its definition:

```ts
// src/ui/library/LibraryCard.tsx (core)
export const LibraryCard = patchable('library.card', 1, function LibraryCard(props: LibraryCardProps) { ... })
```

`patchable(id, version, Base)` returns a component that reads the patch registry for `id` through one `useSyncExternalStore` subscription. With no patches it renders `Base` directly. With patches it builds the chain once per registry change (not per render).

**Internal surfaces.** A small core Vite plugin (`src/build/patchablePlugin.ts`) wraps every exported function component in `src/ui/**`, `src/shell/**` and `src/lessons/**` that is not in the sealed list, using the ID `<folder>/<File>#<ExportName>`, for example `ui/LibraryPage#DocumentRow`. This is the Syntax equivalent of a Mixin targeting a vanilla class: total reach, zero promise. It is what makes "change almost anything" true without core having to predict every need.

### 6.2 Composition

For one render of a surface:

1. **Base.** The core component, unless a `replace` applies (6.3). For `library.card`, an entry's own `card` (5.4) is the base for that entry.
2. **Props patches** run in ordering order, each receiving the previous result (Mixin `@ModifyArg` analog).
3. **Wrap patches** compose in ordering order: the first sits closest to the base, the last is outermost. Each receives `Original`, which is the next inner layer. A wrapper may render `Original` zero, one or several times.
4. Each layer is inside its own DOM-less error boundary with its owner's `ModLayer`. If a layer throws, the boundary renders that layer's `Original` instead, records the failure, and the rest of the chain still works. Degrading one step inward is the "fall back to core" rule.

`when` predicates are evaluated per render, so a patch can target only some props (only your own course's card, only lessons of one course).

### 6.3 Replacements and conflicts

`replace` is exclusive per render. For each render, the host collects replacements whose `when` passes:

- None: core base.
- One: that component is the base; wraps and props patches from all mods still apply around it.
- Several: the highest `priority` wins, ties broken by the ordering rule. The host records a **runtime conflict** (once per pair per session) because the overlap is real, not hypothetical.

At registration time the host also records a **potential conflict** when two replacements on the same surface both have no `when`. This mirrors Mixin, where two overwrites of one method conflict, "The mixin with the highest defined priority will win", and a warning is generated ([Overwriting Methods](https://github.com/SpongePowered/Mixin/wiki/Introduction-to-Mixins---Overwriting-Methods)). Syntax improves on Mixin by detecting actual overlap with `when`, so per-entry replacements from different courses never report false conflicts.

The user can override the winner in the Extensions manager ("Use Cozy Cards for Library cards instead of Minimal Library"); the choice is stored per surface and synced with preferences.

### 6.4 Version checks on surfaces

Stable patches bind to the surface version current when the mod was built (the vite plugin records it). If core bumps `library.card` to version 2, a version-1 patch:
- is skipped with "Minimal Library's Library card change targets an older Syntax and was skipped. [Inspect]" if the props changed incompatibly (core lists breaking surface bumps in `SURFACE_BREAKS`), or
- keeps applying if core declares v2 compatible with v1 props (additive change; no bump needed in that case anyway).

Internal surfaces have no versions. A missing internal target skips the patch (or fails activation if `required: true`). A changed internal component may make the wrapper throw, which falls back per 6.2.

### 6.5 Conflict report

One report, computed by the host, shown in the Extensions manager per mod and as a whole, and printed by `syntax dev`:

```
Conflicts (2)

1. Library card is replaced by two extensions
   Cozy Cards (cozy.cards)            priority 0   "Illustrated cards like the original Library"
   Minimal Library (min.library)      priority 0   "Compact list layout"
   Overlap: seen on 14 cards this session.
   Active: Cozy Cards (installed first). [Use Minimal Library instead]

2. Shortcut Mod+Shift+D is bound twice
   Draw: Toggle drawing (syntax.draw)
   Desmos Bridge: Open graph (acme.desmos)
   Active: Draw (core-provided). [Change in Settings > Extensions]
```

Other entries in the report: a second provider for a service (the second one's `provide` throws `SERVICE_CONFLICT`, the mod stays active without that service), two screens claiming one top-level path, ordering cycles, manifest `conflicts` matches (warning) and `breaks` matches (the later-enabled mod refuses to enable, naming the other).

### 6.6 CSS patches

Global CSS is the bluntest patch. It is allowed (functionality first) but explicit and attributed:

- `ctx.styles.add(css, { scope: 'global', reason })` or a manifest stylesheet marked `"scope": "global"`.
- Loaded into `@layer syntax.mods.<modId>`, so it beats patchable core styles but not sealed ones (3.3).
- Listed in the Extensions manager under "Changes" as "Global styles: 2 stylesheets".
- Checked by the health probe; the first thing removed when the probe fails.

### 6.7 What is deliberately not patchable

- Sealed components (3.2).
- Arbitrary core functions. ES module bindings are immutable from outside the bundle, so patching a core function requires core to route its calls through a registry, which is exactly what a hook is. Instead of a generic `around(object, method)` (monkey-around style), every behavior worth patching becomes a typed hook. Mods that need a missing hook request it; adding hooks is a minor release.

---

## 7. Compatibility and versioning

### 7.1 API version

- `@syntax/api` is the API. Its version is the API version, exported as `SYNTAX_API_VERSION` and readable as `ctx.api.version`.
- **Alpha and beta: `0.x`.** Caret ranges on `0.x` pin the minor (`^0.4.0` means `>=0.4.0 <0.5.0`), so breaking changes bump the minor and additions bump the patch. The owner allows breaking changes during alpha and beta (BRIEF section 2).
- **Stable: `1.0.0` and later.** Breaking changes only in majors.
- The manifest declares `"syntax": "^0.4.0"` (the version the mod was built against, written by the build tool from the installed SDK, so authors do not hand-edit it). Range syntax follows Fabric's version ranges (`^`, `~`, `>=`, space-separated AND; [fabric.mod.json spec](https://wiki.fabricmc.net/documentation:fabric_mod_json_spec)). The current parser accepts only `^x.y.z` and exact versions (`manifest.ts:41`, `:60-72`); it is extended.

### 7.2 What a mod declares (manifest, API-relevant fields)

```json
{
  "id": "acme.algebra",
  "version": "1.3.0",
  "syntax": "^0.4.0",
  "hostLibraries": { "@syntax/ui": "^0.6.0", "@syntax/blocks": "^0.2.0" },
  "dependencies": {
    "requires":   { "acme.number-line": "^1.2.0" },
    "recommends": { "syntax.draw": "^0.3.0" },
    "conflicts":  { "old.algebra-helper": "*" },
    "breaks":     { "acme.algebra-legacy": "<1.0.0" }
  },
  "library": [ { "id": "algebra-1", "kind": "course", "title": "Algebra 1", "cover": "assets/cover.svg" } ]
}
```

| Field | Meaning | Who writes it |
|---|---|---|
| `syntax` | Host API range | Build tool, from the SDK version used |
| `hostLibraries` | Ranges for host-provided libraries actually imported | Build tool, from the bundle's imports and installed versions |
| `requires` | Must be installed and enabled; activated first. Hard failure otherwise (Fabric `depends`). Course-embedded tools are `requires` entries that ship in the same package (format owned by packaging). | Author |
| `recommends` | Install suggestion and soft warning (Fabric `recommends`). Shown on course details. | Author |
| `conflicts` | Both may run; warning shown (Fabric `conflicts`) | Author |
| `breaks` | Refuse to enable together (Fabric `breaks`) | Author |
| `library` | Static Library entry metadata (5.4) | Author |

Everything else (services used and provided, surfaces patched, slots filled, internal or experimental or deprecated API used) is **recorded by the host at runtime**, never declared.

### 7.3 Load-time checks

At install and at every boot, in order, with exact messages:

1. `syntax` range: "Algebra 1 needs Syntax API ^0.5.0. This Syntax provides 0.4.2. It will start after the next Syntax update."
2. `hostLibraries`: "Algebra 1 was built for @syntax/ui ^0.7.0; this Syntax ships 0.6.3."
3. `requires` installed, enabled, version satisfied; `breaks` absent.
4. Activation in dependency order (providers first), as `mods/host.tsx:160-171` already does, now with ranges.

A mod failing 1 or 2 stays installed and shows "Needs update"; the auto-updater (packaging) tries a compatible version first.

### 7.4 Deprecation policy

- **Every** public member has `@since`. Deprecated members have `@deprecated since X, use Y`.
- Deprecated members keep working for at least **two minor releases and 60 days** during 0.x, and until the next major after 1.0.
- Calling a deprecated member records it once per mod per session: a console warning in dev builds, a line in the mod's compatibility report, and a `syntax check` warning at build time (the types already flag it).
- After 1.0, the host carries a compatibility shim for the previous major (`src/extensions/compat/v<N-1>.ts`) for six months, so a major bump does not break installed mods overnight.

### 7.5 Stability levels

| Level | Where | Promise |
|---|---|---|
| Stable | Everything in sections 5.1 to 5.17 except `experimental` | Semver and the deprecation policy |
| Experimental | `ctx.experimental.*` | May change in any minor. Allowed on every channel (functionality first), recorded, and shown as "Uses experimental API" in the compatibility report. This mirrors VS Code proposed APIs, which are "subject to change" ([using proposed API](https://code.visualstudio.com/api/advanced-topics/using-proposed-api)), but without VS Code's Insiders-only restriction. |
| Internal | `internal('...')` surfaces, raw DOM, global CSS | None. Shown as "Uses Syntax internals; may break on any Syntax update". |

### 7.6 Compatibility report (per mod, host-computed)

Shown in the Extensions manager under the mod, and emitted by `syntax dev` and the future MCP test tools:

```
Algebra Tools 2.1.0
  API: built for ^0.4.0, running on 0.4.2. Compatible.
  Changes: Library card (wrap), Header (1 button), Lesson toolbar (1 item), Shortcut Mod+Shift+F
  Uses: service syntax.draw:canvas ^1.0.0 (Draw 1.4.0)
  Internal surfaces: ui/LibraryPage#DocumentRow
  Deprecated calls: ctx.sound.play('click') -> use 'lightweight-choice'
  Failures this session: none
```

This replaces any self-declared `touchesCore` flag (BRIEF section 2) with facts.

---

## 8. Worked examples

All examples assume `import { defineExtension, defineCourse, defineLesson, block, ... } from '@syntax/api'`.

### 8.1 A course

```ts
// src/index.ts
import { defineExtension } from '@syntax/api'
import { course } from './course'

export default defineExtension({
  activate(ctx) {
    // Display metadata comes from manifest.json "library"; we attach what opening it does.
    ctx.library.add({ id: 'algebra-1', open: { course: () => import('./course').then(m => m.course) } })
  },
})
```

```ts
// src/course.ts
import { defineCourse } from '@syntax/api'
export const course = defineCourse({
  id: 'algebra-1',
  title: 'Algebra 1',
  chapters: [{
    id: 'linear', title: 'Linear equations',
    lessons: [
      { id: 'balance', title: 'Keeping balance', load: () => import('./lessons/balance') },
      { id: 'slope', title: 'What slope means', load: () => import('./lessons/slope') },
    ],
  }],
})
```

```ts
// src/lessons/balance.ts
import { defineLesson, block } from '@syntax/api'
import { MultipleChoice, Text } from '@syntax/blocks'
import { BalanceScale } from '../pages/BalanceScale'

export default defineLesson({
  id: 'balance', version: '1.0.0', title: 'Keeping balance',
  pages: [
    { id: 'intro', kind: 'blocks', blocks: [block(Text, { markdown: 'An equation is a balance.' })] },
    { id: 'q1', kind: 'blocks', draw: true, blocks: [
      block(MultipleChoice, {
        prompt: 'Which move keeps $2x + 3 = 11$ balanced?',
        options: [{ id: 'a', label: 'Subtract 3 from both sides' }, { id: 'b', label: 'Subtract 3 from the left' }],
        correct: ['a'],
        explanation: [{ text: 'Whatever you do to one side, do to the other.' }],
      }),
    ]},
    // Arbitrary code when a block does not exist yet:
    { id: 'play', kind: 'custom', component: BalanceScale },
  ],
})
```

Library shows the card from manifest metadata before the code loads; progress is computed by the host from lesson completions; `syntax.draw` is recommended on the course details.

### 8.2 A tool that adds a screen, a command and a shortcut

```ts
export default defineExtension({
  activate(ctx) {
    const settings = ctx.settings.define({
      schema: z.object({ dailyGoal: z.number().int().min(1).default(20).describe('Cards per day') }),
    })

    ctx.screens.add({ id: 'review', title: 'Flashcards', icon: 'layers', component: ReviewScreen })

    ctx.commands.add({
      id: 'start-review',
      title: 'Start flashcard review',
      keywords: ['spaced repetition', 'cards'],
      shortcut: 'Mod+Shift+R',
      run: () => ctx.nav.go(ctx.nav.screenPath('review')),
    })

    ctx.ui.slot('shell.header.actions', {
      id: 'due-badge',
      component: () => <DueBadge goal={useSettings(settings).dailyGoal} />,
    })

    ctx.events.on('lesson.completed', ({ lesson }) => {
      void ctx.storage.set(`queued:${lesson.lessonId}`, Date.now())
    })
  },
})
```

### 8.3 A tool that adds a block used by courses

Provider, `acme.number-line`:

```ts
// packages/number-line/src/block.ts (also published as a types-only entry)
import { blockRef } from '@syntax/api'
export interface NumberLineProps { min: number; max: number; target: number; step?: number }
export const NumberLine = blockRef<NumberLineProps>('acme.number-line:number-line', 1)
```

```ts
// acme.number-line mod entry
export default defineExtension({
  activate(ctx) {
    ctx.blocks.register<NumberLineProps, number>({
      id: 'number-line', version: 1, title: 'Number line',
      schema: z.object({ min: z.number(), max: z.number(), target: z.number(), step: z.number().optional() }),
      component: NumberLineView,
      grade: (p, answer) => ({ correct: Math.abs(answer - p.target) < (p.step ?? 1) / 2 }),
      solution: p => p.target,
      describe: (p, a) => `Number line from ${p.min} to ${p.max}; marker at ${a ?? 'none'}.`,
    })
  },
})
```

Consumer course: manifest `"requires": { "acme.number-line": "^1.0.0" }`, then:

```ts
import { NumberLine } from '@acme/number-line/block'   // types-only; no runtime code is bundled
block(NumberLine, { min: -5, max: 5, target: 3 })
```

The course is activated after `acme.number-line`. If the user disables the tool, the course is unloaded with it ("Disabling Number Line will also turn off Algebra 1"), because the dependency is hard.

### 8.4 A mod that changes the Library card

Add a streak flame to every course card without replacing anything (composes with every other card mod):

```ts
ctx.patch.wrap('library.card', (props, Original) => (
  <div className="streak-card">
    <Original {...props} />
    {useStreak(props.entry.id) > 0 && <span className="streak-flame">{useStreak(props.entry.id)}</span>}
  </div>
), { reason: 'Show study streaks on course cards' })
```

Replace the card entirely (exclusive):

```ts
ctx.patch.replace('library.card', CozyCard, {
  reason: 'Illustrated cards like the original Library',
  when: props => props.entry.kind === 'course',
})
```

A course that only wants its own card uses `ctx.library.add({ ..., card: MyCard })`, which never conflicts with anyone.

### 8.5 Two mods touching the same slot and surface

`syntax.draw` and `acme.desmos` both fill `shell.header.actions` and `lesson.workspace`:

```ts
// syntax.draw
ctx.ui.slot('shell.header.actions', { id: 'toggle', component: DrawToggle, order: 10 })
ctx.ui.slot('lesson.workspace', { id: 'canvas', component: DrawCanvas })

// acme.desmos
ctx.ui.slot('shell.header.actions', { id: 'graph', component: GraphButton, order: 10, after: ['syntax.draw'] })
ctx.ui.slot('lesson.workspace', { id: 'graph', component: GraphPanel, when: ({ lesson }) => lesson.entryId.startsWith('acme.') })
```

Result: header shows Draw then Graph (the `after` constraint, not luck). In an `acme.` course lesson, the single `lesson.workspace` slot shows a sealed two-tab switcher (Draw, Graph) and remembers the user's pick; elsewhere only Draw passes `when`. No conflict is reported because list slots and single slots with a switcher are designed for coexistence. If both had registered `Mod+Shift+D`, the conflict report would list it (6.5).

### 8.6 Cross-mod extension of a course

A course exposes a slot and a hook so tools can extend it:

```ts
// acme.algebra
const ProblemFooter = ctx.ui.defineSlot<{ lessonId: string }>('problem-footer')
const HintPolicy = ctx.hooks.defineFilter<number, { lessonId: string }>('max-hints')
```

```ts
// acme.tutor (declares "recommends" or "requires" on acme.algebra)
ctx.ui.slot(slotRef<{ lessonId: string }>('acme.algebra:problem-footer'), { id: 'ask', component: AskTutor })
ctx.hooks.tap(...)  // via hookRef('acme.algebra:max-hints')
```

(`slotRef`, `hookRef`, `eventRef`, `surfaceRef` are type-only handle helpers like `blockRef`; omitted from section 5 for brevity, same shape.)

---

## 9. Alternatives rejected

| Alternative | Why rejected |
|---|---|
| **All contributions static in the manifest** (VS Code `contributes`) | Duplicates code in JSON and cannot express typed components or predicates. Only what must be known without running code is static: identity, compatibility, dependencies, Library metadata. VS Code itself relaxed activation-event duplication in 1.74 ([activation events](https://code.visualstudio.com/api/references/activation-events)). |
| **Lazy activation per contribution** | Adds a second lifecycle for little gain at Syntax's scale. All enabled mods activate at boot, Obsidian style. Lesson content is still lazy via `load()`. |
| **Generic `around(object, method)` monkey patching of core** (monkey-around) | Core functions are ES module bindings and cannot be reached; exposing mutable objects for patching would be a registry anyway, without types or attribution. Typed hooks instead (6.7). monkey-around's out-of-order uninstall idea is reused inside the patch registry. |
| **Only stable surfaces, no internal surfaces** | Fails "change almost anything". Internal surfaces give Mixin reach with an explicit no-promise label. |
| **Auto-wrap every component, including inner ones** | Unstable IDs, DevTools noise, cost. Only exported components in non-sealed folders. |
| **Shadow DOM for mod UI** | That is V1's "web pages in boxes" (BRIEF section 3). Mods share the host's styles and React tree. |
| **Shadow DOM for the sealed shell** | Would protect sealed UI from all mod CSS, but moves the owner's tuned header CSS into a shadow root, with real risk of degrading it. Cascade layers plus build-time scoping plus the health probe cover realistic bugs. Kept as the fallback if acceptance test API-07 shows gaps. |
| **String when-clauses** (VS Code) | A small expression language to learn and parse. Typed predicates over `AppState` are simpler and checked by TypeScript. |
| **Untyped event names** (Obsidian `Events.on(name: string)`) | Typos fail silently. Typed maps plus augmentation. |
| **Manifest-declared services** (`services.requires` in the PlugOS runtime) | Duplicated declarations; runtime `require`/`optional` gives the host the real graph. |
| **Split SDK into many versioned modules** (Fabric's `fabric-*-api-v1` modules) | Fabric needs it for hundreds of modules maintained by many people; Syntax has one team. One package, one version, plus per-surface, per-block and per-service versions where independence matters. |
| **Trusting mod-reported progress summaries** (`progress.set({completed,total})`) | Self-declared facts (BRIEF). Host computes from records and outline. |
| **Quarantine the whole mod on any error** (current `runModCommand`) | Disables a course mid-lesson for a recoverable bug. Tiered semantics (4.3). |
| **First provider silently wins** (current mods host) | Hidden nondeterminism. Explicit conflict. |
| **Account write access for mods** | Could break sync, which is sealed. Read-only view only. |

---

## 10. Acceptance tests

IDs are referenced by the master plan. Each is automated unless marked manual. "Fixture mod" means a mod under `tests/fixtures/mods/`.

**Protected core**

- **API-01** Loading `#/recovery` with 5 enabled fixture mods imports zero mod modules and zero mod stylesheets (assert via loader spy and `performance.getEntriesByType('resource')`). The page lists all 5 installs and every manifest Library entry, and Disable and Uninstall work.
- **API-02** A fixture mod whose `activate` runs `document.querySelector('[data-syntax-sealed="rail"]').style.display = 'none'` triggers the health probe within 1 second; the mod is turned off; a toast names it; the rail is visible again after a re-render.
- **API-03** A fixture mod with scoped CSS `* { display: none !important }` hides only its own screen content; the header, Library and Extensions page are unaffected.
- **API-04** A fixture mod with global CSS `.sx-header { opacity: 0 }` (normal declaration) has no visible effect on the rail (unlayered sealed CSS wins); with `!important` it fails the probe, its global CSS is removed, and a toast names it.
- **API-05** `ctx.screens.add({ path: '/extensions' })`, `ctx.keys.bind({ key: 'Mod+K' })` and `ctx.commands.add({ id: 'syntax:x' })` each throw `ReservedTargetError` with a hint.
- **API-06** A `nav.before` handler returning `'deny'` for every route cannot block navigation to `/extensions`, `/settings`, `/library` or `/recovery`.
- **API-07** Unit test: no file in the sealed list imports from `src/extensions/points/` or calls `patchable`; ESLint passes with the sealed override.

**Isolation and degradation**

- **API-10** A `library.card` wrap that throws for one entry: that card renders the core card, all other cards render with the wrap, one ledger record is written, and Library remains interactive.
- **API-11** A `replace` on `home.page` that throws: core Home renders; the replacement is skipped for the session.
- **API-12** A `library.entries` filter that hides every entry: Library shows the sealed line "N courses hidden by <mod>. Show all", and Show all lists every entry.
- **API-13** A hook handler that throws on `problem.grade`: grading still returns the block's own result.
- **API-14** A command that throws shows an attributed toast and does not disable the mod on first failure (threshold behavior is tested in the reliability design).
- **API-15** A slot entry whose `when` throws is hidden and a `when:` record is written (fixes `hostBridge.tsx:109-117`).

**Lifecycle**

- **API-20** After disabling each fixture mod, every registry count (screens, entries, blocks, commands, bindings, slots, hooks, patches, services, styles, DOM listeners) returns to its value before the mod was enabled.
- **API-21** 50 consecutive live reloads of a fixture mod leave no growth in registry counts or attached window listeners, and `ctx.dev.state` survives.
- **API-22** `ctx.mod.previousVersion` is `null` on first activation and the old version after an update.

**Ordering and conflicts**

- **API-30** Two mods in `shell.header.actions` with equal `order` render in the same order on two fresh profiles; `after: ['syntax.draw']` puts the entry after Draw regardless of install order.
- **API-31** A `before`/`after` cycle between two mods renders both, deterministically, and adds one conflict report entry.
- **API-32** Two `replace` patches without `when` on `library.card` produce one potential-conflict entry; the higher `priority` renders; "Use X instead" switches the winner and persists across reload.
- **API-33** Two `replace` patches with disjoint `when` produce no runtime conflict over a full Library render.
- **API-34** A second `provide` for the same service ID throws `SERVICE_CONFLICT`; the first provider keeps serving.
- **API-35** Two bindings for one chord with passing `when` produce a conflict report entry; the first by ordering runs.
- **API-36** Wrap order: with wraps from mods A (`order: 0`) and B (`order: 10`), the DOM shows B's markup outside A's outside the core card.

**Compatibility**

- **API-40** A mod built for `^0.5.0` on host `0.4.2` installs, shows "Needs update", does not activate, and the message matches 7.3.
- **API-41** A required service with an unsatisfied range fails activation with the exact message format of 5.17.
- **API-42** Disabling a provider unloads mods that `require` its service and restarts them when it is re-enabled; mods that use `optional` stay active and their handle flips `available`.
- **API-43** Calling a deprecated member logs once per session per mod and appears in the compatibility report.
- **API-44** A stable patch built against `library.card@1` is skipped with the documented message when the host lists `library.card` in `SURFACE_BREAKS` for v2.
- **API-45** A patch on a missing internal surface is skipped with a warning; with `required: true` activation fails with `TARGET_MISSING`.
- **API-46** The compatibility report lists every surface patched, slot filled, service used, internal surface and experimental API used by a fixture mod that uses all of them, with no manifest declaration of any.

**Coverage of every stable point**

- **API-50** For every key of `SlotMap`, `SurfaceMap`, `HookMap` and `AppEventMap`, a generated test mounts the relevant page with a fixture contribution and asserts it renders, applies or fires. Adding a key without a test fails CI. (This is the test that would have caught the six dead `STANDARD_SLOTS`.)
- **API-51** Every `SoundCue` plays the file of the same name from `public/assets/sounds/`; deprecated aliases play their replacements.
- **API-52** Performance: Library with 200 entries and no patches renders within 5% of the same page with `patchable` removed; with 3 wraps per card, within 20%.

**Manual**

- **API-60** The owner installs the Library card example (8.4) and confirms the original Library look is preserved when no card mods are installed.

---

## 11. Interfaces this design assumes from sibling designs

| Sibling | What this design needs from it |
|---|---|
| Runtime and loading | One runtime; activation in dependency order; per-mod CSS wrapped into `@layer syntax.mods.<id>`; `main.tsx` decides recovery or safe mode before importing the runtime; `ModLayer` and `invokeExtension` primitives. |
| Reliability and recovery | Failure ledger policy (thresholds, auto-disable, toast with Inspect and Re-enable); safe-mode trigger; uses the health probe as an input. |
| Packaging and distribution | Manifest fields in 7.2 (`syntax`, `hostLibraries`, `dependencies`, `library`); embedded required tools; the auto-updater honoring `syntax` ranges. |
| Authoring tools | `@syntax/vite-plugin` writes `syntax` and `hostLibraries`, records surface versions, scopes CSS with `:where()`; `syntax check` warns on deprecated and internal API and on `!important` against sealed selectors; `syntax dev` prints the compatibility and conflict reports. |
| Content and blocks | The full block contract (scene description, action schema, hints, accessibility), page kinds beyond `blocks` and `custom`, and `@syntax/blocks` pre-registered under `syntax:`. The `BlockNode`, `BlockDef`, `GradeResult` and `LessonDef` shapes here are the minimum it must satisfy. |

---

## 12. Owner questions

1. **Internal surfaces.** Are you comfortable with mods patching any non-sealed core component (Mixin-style, with a "may break on any Syntax update" label), or should mods be limited to the named stable surfaces? Recommended: allow, labeled.
2. **Header navigation.** Should mods be able to add top-level tabs next to Home and Library in the header, or only action buttons beside the rail? Recommended: buttons only for now; it protects your header design.
3. **Account fields.** Is display name, avatar and a per-mod anonymous user key enough for mods, or should mods see the account email? Recommended: no email.
4. **Library hiding.** Should a mod be allowed to hide courses from Library (with the sealed "N hidden. Show all" line), or only reorder and annotate? Recommended: allow hiding with the line.

---

## 13. Sources

Code (read for this design):
- `syntax-sdks/packages/sdk/src/types.ts`, `hostBridge.tsx`, `manifest.ts`, `bundle.ts`, `index.ts`
- `syntax/src/extensions/contributions.ts`, `services.ts`, `manager.ts` (outline), `documents.ts:9-10`, `mods\host.tsx`, `mods\activation.ts`, `mods\loader.ts`
- `syntax/src/shell/AppShell.tsx` (routes 312-456, slot at 310, `Mod+K` at 140), `src\ui\ModScreenPage.tsx`, `src\ui\ModLibrary.tsx`, `src\ui\CommandPalette.tsx:20-51`, `src\core\ErrorBoundary.tsx`, `src\core\prefs.ts`, `src\services\uiSounds.ts`, `package.json` (zod 4.6.7, cmdk 1.1.1, sonner 2.0.7)
- `git show eb8d860:src/mpm2d/pageTypes.ts`, `eb8d860:src/lessons/types.ts`, `eb8d860:src/lessons/LessonPlayer.tsx:30`, `eb8d860:public/assets/sounds/` (19 cue files)
- `syntax-sdks/packages/ui/src/styles` (custom property names in 5.15)

External (read through a fetch agent; quotes verified on the page unless noted):
- Fabric: [Event.java 1.21.4](https://github.com/FabricMC/fabric/blob/1.21.4/fabric-api-base/src/main/java/net/fabricmc/fabric/api/event/Event.java) (`register(phase, listener)`, `addPhaseOrdering`, `DEFAULT_PHASE`); [EventFactory.java 1.21.4](https://github.com/FabricMC/fabric/blob/1.21.4/fabric-api-base/src/main/java/net/fabricmc/fabric/api/event/EventFactory.java) (`createArrayBacked`, `createWithPhases`); [tutorial:events](https://wiki.fabricmc.net/tutorial:events) (ActionResult PASS, SUCCESS, FAIL); [fabric.mod.json spec](https://wiki.fabricmc.net/documentation:fabric_mod_json_spec) (`depends`, `recommends`, `suggests`, `conflicts`, `breaks`, version ranges); [Fabric README](https://github.com/FabricMC/fabric/blob/HEAD/README.md) (modular API). The README has no deprecation policy; not verified elsewhere.
- Mixin: [Overwriting Methods](https://github.com/SpongePowered/Mixin/wiki/Introduction-to-Mixins---Overwriting-Methods); [Callback Injectors](https://github.com/SpongePowered/Mixin/wiki/Advanced-Mixin-Usage---Callback-Injectors) (`@Inject`, `cancellable`, `require`); [Injection Point Reference](https://github.com/SpongePowered/Mixin/wiki/Injection-Point-Reference); [Mixin javadoc](https://jenkins.liteloader.com/view/Other/job/Mixin/javadoc/org/spongepowered/asm/mixin/Mixin.html) (priority default 1000). Note: the overwrite page says the highest priority wins while the javadoc says lower priority applies first; the exact Mixin winner rule is **unverified**, and Syntax defines its own rule (6.3). [Fabric mixin introduction](https://wiki.fabricmc.net/tutorial:mixin_introduction), [Fabric mixin injects](https://wiki.fabricmc.net/tutorial:mixin_injects); MixinExtras [WrapOperation](https://github.com/LlamaLad7/MixinExtras/wiki/WrapOperation) and [WrapMethod](https://github.com/LlamaLad7/MixinExtras/wiki/WrapMethod).
- Obsidian: [obsidian.d.ts](https://raw.githubusercontent.com/obsidianmd/obsidian-api/master/obsidian.d.ts) (Workspace events and `Menu.addItem` read verbatim; `Component`, `Plugin`, `Command`, `PluginManifest` signatures from a partial read, **verify before quoting**), [README](https://github.com/obsidianmd/obsidian-api/blob/master/README.md), [CHANGELOG](https://raw.githubusercontent.com/obsidianmd/obsidian-api/master/CHANGELOG.md) (feature detection advice); [monkey-around](https://github.com/pjeby/monkey-around) (stacking wrappers, out-of-order uninstall).
- VS Code: [contribution points](https://code.visualstudio.com/api/references/contribution-points) (menu `group@n` ordering from a summary, **unverified verbatim**); [when clause contexts](https://code.visualstudio.com/api/references/when-clause-contexts); [using proposed API](https://code.visualstudio.com/api/advanced-topics/using-proposed-api); [activation events](https://code.visualstudio.com/api/references/activation-events). The `engines.vscode` section of the publishing page was not readable; not relied on.
- Raycast: [manifest](https://developers.raycast.com/information/manifest) (command modes, typed preferences).
- Figma: [plugin manifest](https://developers.figma.com/docs/plugins/manifest/) (`api` version is not auto-upgraded so authors can test; `documentAccess`, `permissions`). The `figma.apiVersion` page returned 404.
- CSS cascade layers: the rule that unlayered normal declarations beat layered ones and layered `!important` beats unlayered `!important` is from the CSS Cascade Level 5 specification as I know it; **not re-read for this design**, and API-04 verifies it in the real browser.
