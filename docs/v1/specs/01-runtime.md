> Detailed design spec. Where this file and docs/v1/DECISIONS.md differ, DECISIONS.md wins.

# 01: Runtime and Loading

Design lead: runtime and loading. Status: proposal for critique.
Scope: how extension code gets from an installed package into the running app and becomes live. This covers module format and loading, host-provided shared modules, registries and namespaced IDs, lifecycle and entrypoints, embedded extensions, dev hot reload, and the startup sequence with its failure hooks.

Ranking used for every trade-off: functionality, then reliability, then simplicity, then extensibility.

---

## 1. Summary of decisions

1. **One loader, no service worker, no runtime import maps.** Extensions are built as ordinary ES modules (Vite/Rollup output, code splitting allowed). The host reads the files from IndexedDB, rewrites module specifiers with `es-module-lexer`, and turns every JS and CSS file into a blob URL. Relative imports point at sibling blob URLs. Host module imports (`react`, `@syntax/api`, `@syntax/ui`...) are rewritten to the host's own module URLs. Dynamic `import()` goes through a tiny host resolver. Media assets get blob URLs lazily. The same pipeline runs for installed packages and for `syntax dev` (dev only differs in where the bytes come from).
2. **The host owns `@syntax/api` and the shared libraries.** Like Obsidian's `obsidian` module, the npm package `@syntax/api` is types only. Its implementation lives in core and is exposed as a host module, so there is no "SDK copy versus host" skew and no bridge object. `react`, `react-dom`, `@syntax/ui`, `@syntax/ui/math`, `@syntax/draw`, `@syntax/blocks` and a few more are host modules too: one copy, live updates on every reload.
3. **Versions are computed facts.** The build records which host module versions it compiled against; at install the host independently lexes the bundle to find which host modules it really imports and whether it smuggles its own React. Mismatches produce warnings and precise crash attribution, not refusals (except a hard API major break).
4. **Registries with `namespace:path` IDs.** One generic `Registry<T>` class backs every registry (`syntax:screen`, `syntax:command`, `syntax:course`, `syntax:block`, `syntax:tool`, `syntax:slot`, `syntax:setting`, `syntax:service`) and extensions can create their own. Every registration is owned by a `Scope` (the Obsidian `Component` pattern) and disappears when the extension stops. Duplicates fail loudly and deterministically.
5. **Eager activation, lazy code.** Every enabled extension activates at startup (Obsidian model, so command palette, Library and slots are complete), but registrations carry lazy loaders (`load: () => import('./LessonView')`), so heavy code loads on first use. No VS Code style activation events.
6. **Fabric-style dependencies:** `requires` (hard), `recommends` (warning), `breaks` (hard), plus `embeds` for extensions shipped inside a course. Deterministic topological load order. Hard dependencies can also be imported as ES modules (`import { x } from 'ext:geometry-kit'`).
7. **Startup never blocks core.** The shell, Library, account, Extensions manager and recovery render before any extension code runs. Extensions start after first paint, with a persistent boot sentinel so a crash or freeze is pinned on the extension that caused it, and a safe-mode decision made before any extension code executes.
8. **Delete** the PlugOS runtime, the v2 native runtime, the v3 service worker and the v3 dual-path loader. Keep about 300 lines of v3 ideas (IndexedDB revision swap, lexer rewrite, CSS `url()` rewrite, asset resolver, cleanup tracking, serial queue, loopback dev connection).

---

## 2. What exists today and what to keep

### 2.1 Current state (read from the code)

- Three runtimes boot side by side: `src/shell/AppShell.tsx:181-184` calls `extensionManager.boot`, `bootNativeDev` and `bootMods`. About 8,400 lines in `src/extensions`.
- **v3 mods loader** (`src/extensions/mods/loader.ts`) has two paths:
  - Service worker path: registers `public/mod-sw.js`, waits up to 1,500 ms for `controllerchange` (`loader.ts:26-55`), then imports `__mods/<revision>/index.js` served from IndexedDB by the worker, including HTTP Range support for video (`mod-sw.js:39-64`).
  - Blob fallback (`loader.ts:93-160`): rewrites relative specifiers to fake absolute URLs under `__mod_blob/<uuid>/`, then injects a **second import map at runtime** mapping those URLs to blob URLs (`loader.ts:150-154`).
  - `createModLoader` picks one path per mod (`loader.ts:162-167`).
- **v3 activation** (`activation.ts`) has a good cleanup core: an `AbortController`, a `Set` of cleanups disposed in reverse order with each failure logged (`activation.ts:50-61, 136-149`), per-mod maps with duplicate checks (`activation.ts:63-72`).
- **v3 host** (`host.tsx`) has a serial operation queue (`host.tsx:41-45`), a startup sentinel in `sessionStorage` that quarantines the mod that was starting when the page died (`host.tsx:151-170`), quarantine on failure, and the loopback-only `syntax dev` connection over Server-Sent Events (`host.tsx:253-295`). Hot swap activates the new revision **before** disposing the old one (`host.tsx:102-124`).
- **v3 repository** (`repository.ts`): one IndexedDB database with `records` and `assets` stores, assets keyed `[revision, path]`, and compare-and-swap on revision so an install or delete never clobbers a concurrent change (`repository.ts:77-121`). This is solid.
- **Host modules** (`syntax-host-modules.ts`): a Vite plugin emits one shim chunk per shared specifier (`__host/0.js`...) from the host's own build graph, so the shim and the app share one React instance, and injects a static import map into `index.html` (`syntax-host-modules.ts:34-65`). The list is `HOST_MODULES` in the SDK (`syntax-sdks/packages/sdk/src/bundle.ts:4-7`).
- **SDK bridge**: `@syntax/api` ships real runtime code (`hostBridge.tsx`) and the host injects behavior with `bindSyntaxSdkHost` (`host.tsx:76-91`). The SDK version an extension bundles and the host's version can drift.
- **v2 native runtime** (`src/extensions/native/runtime.ts`): CommonJS evaluated with `new Function('require', 'module', 'exports', ...)` and a host `require` (`runtime.ts:59-75`), scoped CSS with `@scope` plus a brace-balance validator (`runtime.ts:110-188`), and embedded extensions whose setup runs only after the previous version's cleanup (`runtime.ts:451-454`).

### 2.2 Problems with the v3 approach

1. **Two loading paths double the bug surface.** Hard reload (Shift+Reload) loads the page without a controlling service worker, so the same user randomly lands on the blob path. The e2e test (`tests/e2e/mpm2d-v3.test.mjs:55-84`) has to run every case twice, `allow` and `block`.
2. **The blob path depends on multiple import maps added after modules have loaded.** The es-module-shims README support table lists "Multiple Import Maps" as Chrome 135+, Safari 18.4+, and **not supported in Firefox**. MDN warns that "some browser versions allow only a single import map declaration, which must appear before any module is loaded." The test suite only runs Chromium (no Firefox or WebKit in `tests/`). Inference, not verified by a Firefox run: on Firefox the blob path fails, so Firefox users without service worker control cannot load courses.
3. **The service worker adds lifecycle risk** (registration timing, the 1.5 s wait, stale workers across deploys, scope bugs on channel subpaths) for a benefit (real URLs) that blob URLs give us anyway. Blob URLs support media seeking natively, so the Range code is unnecessary.
4. **Hot swap overlaps old and new.** Activating the new revision before disposing the old one only works because every mod has private maps. With shared global registries (needed for `namespace:path` and cross-extension features) the overlap would cause duplicate-ID errors on every reload.
5. **Index-named host shims** (`__host/0.js`) change meaning when the list order changes.
6. **The SDK bridge** means each extension carries its own copy of SDK runtime code, which defeats "live library updates" for anything inside `@syntax/api`.

### 2.3 Keep, adapt, delete

| Current code | Verdict | Where it goes |
|---|---|---|
| `mods/repository.ts` transaction helper, `[revision, path]` keys, revision compare-and-swap | **Keep, adapt** | `src/extensions/storage/db.ts`, `storage/installs.ts` |
| `mods/loader.ts` lexer rewrite, CSS `url()` rewrite, asset resolver symbol (`loader.ts:12-18, 91-149`) | **Keep core, remove import map and SW path, add topological blob order and dynamic import resolver** | `runtime/loader.ts`, `runtime/assets.ts` |
| `mods/activation.ts` cleanup tracking, abort signal, reverse-order disposal | **Keep idea, generalize** into `Scope` | `runtime/scope.ts`, `runtime/activation.ts` |
| `mods/host.tsx` serial queue, quarantine, startup sentinel, loopback SSE dev connection, `devState` | **Keep ideas, rewrite** | `runtime/runtime.ts`, `runtime/startup.ts`, `runtime/dev.ts` |
| `mods/host.tsx` new-before-old hot swap | **Delete**, replace with dispose-then-activate with rollback | `runtime/runtime.ts` |
| `mods/package.ts` `packagePath`, MIME table | **Keep** (packaging lead owns unzip) | shared with packaging |
| `syntax-host-modules.ts` shim chunks from the host graph | **Keep, adapt**: stable names, versions table, `@syntax/api` virtual module, no import map | `vite/syntaxHostModules.ts` |
| `public/mod-sw.js` | **Delete**, after a two-release self-unregistering stub (see 10.2) | |
| `@syntax/api` `hostBridge.tsx`, `bindSyntaxSdkHost` | **Delete**. `@syntax/api` becomes types only; runtime lives in core | |
| `native/runtime.ts` `@scope` style mounting and validator | **Reuse the idea** in `runtime/styles.ts` (policy owned by the API lead) | |
| `native/runtime.ts` embedded staging order | **Reuse the rule** (embedded setup after previous cleanup) | `runtime/runtime.ts` |
| Everything else in `native/` (`api.ts`, `host.ts`, `devHost.ts`, `devPolicy.ts`, `autoUpdater.ts`, `package.ts`, `repository.ts`, `manifest.ts`, `sdkApi.ts`, `sdk-types.d.ts`, `courseToolWrapper.tsx`) | **Delete** (move `playSyntaxSound` to `src/core/sound.ts`; packaging lead may mine `autoUpdater.ts`) | |
| `plugos/` (whole folder), `manager.ts`, `store.ts`, `contributions.ts`, `services.ts`, `documents.ts`, `ExtensionViewFrame.tsx`, `ExtensionPage.tsx`, `manifest.ts`, `catalog.ts`, `public/sdk/syntax-view-v1.*` | **Delete** (`catalog.ts` goes to the distribution lead; `diagnostics.ts` bug report builder may be mined by the reliability lead; `store.ts` safe-mode URL parsing moves into `runtime/startup.ts`) | |
| `tests/e2e/mods-v3`, `native-*`, `extensions.test.mjs` | **Delete** with the code; replaced by the tests in section 12 | |

---

## 3. File layout inside core

```
syntax/
  vite/
    syntaxHostModules.ts          (moved from ./syntax-host-modules.ts) emits host module chunks
                                  and the virtual module "virtual:syntax/host-modules"
  src/extensions/
    index.ts                      the only import surface for the rest of core:
                                  startExtensions(), useExtensionState(), extensionActions
    api/                          implementation of @syntax/api (owned by the API surface lead)
      index.ts                    the module exposed to extensions as "@syntax/api"
    runtime/
      ids.ts                      ExtensionId and Identifier rules, parse/format helpers
      scope.ts                    Scope and Disposable (Obsidian Component equivalent)
      registry.ts                 Registry<T>, RegistryHub, batching, overrides
      builtinRegistries.ts        declares the syntax:* registries and RegistryTypes
      manifest.ts                 runtime view of the manifest + zod schema (shared with packaging)
      semver.ts                   range parsing and matching (thin wrapper over the "semver" package)
      hostModules.ts              host module table, compatibility check
      analyze.ts                  install-time facts: imports, bundled React, cycles, diagnostics
      loader.ts                   files -> rewritten blob module graph -> import()
      assets.ts                   lazy asset URLs, CSS url() rewrite, global resolvers
      styles.ts                   stylesheet mounting and scoping (policy from the API lead)
      resolve.ts                  dependency and version resolution -> LoadPlan
      activation.ts               activate/deactivate one extension inside a Scope
      runtime.ts                  ExtensionRuntime: state machine, serial queue, enable,
                                  disable, reload, cascade, rollback
      startup.ts                  boot sequence, boot sentinel, safe-mode decision, hooks
      attribution.ts              module URL -> owner map, stack parsing, error routing hook
      dev.ts                      syntax dev connection, hot reload, dev leak detector
      state.ts                    zustand store read by the UI (statuses, diagnostics, phase)
    storage/
      db.ts                       IndexedDB open, upgrade, transaction helper
      installs.ts                 install records and package files (revision swap)
    ExtensionBoundary.tsx         wraps every extension-owned React subtree: owner context,
                                  error boundary, attribution
```

Rules: nothing outside `src/extensions/` imports from `runtime/` or `storage/` directly; it uses `src/extensions/index.ts`. Core UI pages (Library, Extensions manager) read `state.ts` through `useExtensionState()` and render installs from IndexedDB records even when no extension code has run.

---

## 4. Module format and loading

### 4.1 Package contents (runtime view)

The packaging lead owns the archive format. The runtime needs only this, after unpacking:

```
manifest.json            runtime fields in section 7.1
index.js                 entry chunk (ES module, default export = defineExtension(...))
chunks/*.js              split chunks (static and dynamic)
*.css                    stylesheets listed in manifest.styles
assets/**                images, video, audio, fonts, wasm, json, workers
*.js.map                 optional source maps (kept, used for crash reports)
extensions/<id>/...      optional embedded extensions, each a full package (section 8.4)
```

Stored in IndexedDB exactly as v3 does: store `files`, key `[revision, path]`, value `Blob` with the right MIME type. IndexedDB keeps Blobs disk-backed in Chromium and Firefox, so reading a 300 MB video record returns a handle, not bytes.

### 4.2 Build requirements (enforced by `@syntax/vite`, checked again at install)

- Output: ES modules, `target: 'es2022'`, entry `index.js`, Rollup automatic chunking, `modulePreload: false`, `assetsInlineLimit: 0` (v3 settings in `syntax-sdks/packages/vite-plugin/src/index.ts:30-48` are correct; keep them).
- Externals: exactly the host module specifiers (section 5) plus `ext:*`.
- No `manualChunks` (see 4.4 on cycles).
- Asset references from JS go through the resolver (keep v3 `renderBuiltUrl`, rename the symbol to `syntax.extension.asset`).
- Web workers are bundled self-contained (`worker.format: 'es'`, `inlineDynamicImports: true`, no externals), because import maps and our rewriting do not reach inside workers.
- The build writes `manifest.built` (section 7.1) from what it actually compiled.

### 4.3 The loader pipeline (`runtime/loader.ts`)

Input: a `PackageFiles` source (IndexedDB for installs, HTTP fetch for dev), the manifest, the host module table, and the entry URLs of already-loaded dependencies.

1. **Read code.** Read every `.js` and `.css` file as text. Media stays as Blob handles.
2. **Lex.** Parse each JS file with `es-module-lexer` (already a dependency, `package.json:29`). For each import:
   - Relative static import (`./chunks/a.js`): must resolve inside the package. Recorded as a graph edge.
   - Host module (`react`, `@syntax/ui`): rewritten to the host's absolute module URL from the host module table.
   - `ext:<id>`: rewritten to the entry blob URL of that already-loaded dependency. It must be listed in `requires`.
   - Dynamic `import(...)`, literal or computed: the `import(` token is replaced with `globalThis[Symbol.for("syntax.extension.import")](import.meta.url,` so the host resolves the specifier at call time (relative to the importing file, host module, `ext:`, or absolute URL passed through). This removes the v3 restriction "Unsupported dynamic import" (`loader.ts:136`) and breaks every cycle that involves a dynamic edge.
   - Any other bare specifier: load error `EXT_UNKNOWN_IMPORT` with the hint "Syntax does not provide 'lodash'. Bundle it into your extension, or ask for it to become a host module."
   - `//# sourceMappingURL=x.js.map`: rewritten to the map's blob URL (installs) or the dev server URL (dev) so DevTools and crash reports get original sources.
3. **Order.** Topologically sort the static relative edges. Create blob URLs leaves first, so every importer is written after its dependencies have URLs. A static cycle is a load error `EXT_CHUNK_CYCLE` naming the files. Rollup's automatic chunking should never produce one (reasoning: two chunks that statically import each other would have identical sets of dependent entries, so Rollup puts them in one chunk; unverified for Rollup's small-chunk merging, hence the build check and this error).
4. **Register ownership.** Every created URL is recorded in `attribution.ts` as owned by the extension (for crash attribution and the asset resolver).
5. **CSS.** For each stylesheet, rewrite relative `url()` to asset URLs (keep `loader.ts:91-128`), then hand the text to `styles.ts`.
6. **Import.** `await import(entryUrl)`. Evaluation errors are attributed (`phase: 'evaluate'`). A link error like "does not provide an export named X" from a host module is translated into `EXT_MISSING_HOST_EXPORT` with the compiled and current versions (section 5.4).
7. **Dispose.** On deactivate, revoke every blob URL created for this activation and clear its attribution entries.

Each activation gets fresh URLs, so module top-level state is re-evaluated on every enable or reload (matches Obsidian, which re-evaluates `main.js`). Known cost: browsers never evict module map entries, so each reload keeps the old module records alive until page reload. This matters only for long dev sessions (section 9.3).

### 4.4 Assets (`runtime/assets.ts`)

- `asset(path)` returns a blob URL created on first request and cached for the activation. A course with 2,000 images creates URLs only for what is shown.
- In dev, media assets resolve straight to the dev server (`http://127.0.0.1:<port>/__syntax/r/<rev>/<path>`) instead of being copied into blobs.
- Video and audio work with blob URLs, including seeking; no Range handling needed.
- `fetch(ctx.asset('data/problems.json'))` works. WASM works when the Blob type is `application/wasm` (the MIME table in `package.ts:4-11` already has it).
- Not supported: multi-file HTML documents in iframes that use relative links. This is the one case where a service worker would be truly required. Workaround for authors: bundle the HTML or use `srcdoc`. Recorded as a known limitation.

### 4.5 Interfaces

```ts
// runtime/loader.ts
export interface PackageFiles {
  paths(): Iterable<string>
  blob(path: string): Blob | undefined          // installs: IndexedDB handle
  text(path: string): Promise<string>           // code files
  mediaUrl?(path: string): string               // dev only: direct dev server URL
}

export interface ModuleGraph {
  readonly owner: ExtensionId
  readonly entryUrl: string
  readonly stylesheets: readonly { path: string; css: string }[]
  asset(path: string): string
  import(): Promise<ExtensionModule>
  dispose(): void                                // revokes URLs, clears attribution
}

export function prepareModuleGraph(input: {
  owner: ExtensionId
  manifest: ExtensionManifest
  files: PackageFiles
  host: HostModuleTable
  dependencyEntry(id: ExtensionId): string       // throws if not loaded
}): Promise<ModuleGraph>

// runtime/analyze.ts, run at install and on every dev build
export interface InstallFacts {
  hostImports: string[]                          // host specifiers actually imported
  extensionImports: ExtensionId[]                // ext:* specifiers actually imported
  computedDynamicImports: number
  bundlesReact: boolean                          // React internals found in a chunk
  bundlesSyntaxLibrary: string[]                 // e.g. ["@syntax/ui"] if a copy was bundled
  chunkCycle?: string[]
  files: number
  bytes: number
}
export function analyzePackage(files: PackageFiles, manifest: ExtensionManifest): Promise<{
  facts: InstallFacts
  diagnostics: Diagnostic[]
}>
```

`bundlesReact: true` is an install error ("This extension bundles its own copy of React, which breaks hooks. Rebuild with @syntax/vite."). A bundled Syntax library is a warning ("It will not get Syntax library updates.").

---

## 5. Host-provided shared modules

### 5.1 How they are provided

`vite/syntaxHostModules.ts` (adapted from `syntax-host-modules.ts`) emits one chunk per host module from the host's own Rollup graph, so `react` inside the shim is the same instance the shell uses. Changes from v3:

- Stable, readable, hashed names: `assets/host/react-[hash].js`, `assets/host/syntax-ui-[hash].js`.
- A virtual module `virtual:syntax/host-modules` exports the table the loader uses:

```ts
// runtime/hostModules.ts
export interface HostModule {
  specifier: string        // "@syntax/ui"
  version: string          // from the package.json the host was built with
  url: string              // absolute URL of the shim chunk
}
export type HostModuleTable = ReadonlyMap<string, HostModule>
export const SYNTAX_API_VERSION: string   // version of @syntax/api implemented by this host
```

- **No import map.** The loader rewrites specifiers itself, so the import map in `index.html` (`syntax-host-modules.ts:58-63`) is removed. This removes our dependency on import map browser support entirely and turns "unknown import" into an install-time error with a hint.
- Library stylesheets (`@syntax/ui/math`, `@syntax/draw`) keep loading from the shim with top-level await (`syntax-host-modules.ts:18-31`), so they arrive only when an extension uses them.
- In Vite dev mode the plugin keeps `optimizeDeps.include` for all host modules (as v3 does at line 39) so shims and app share the pre-bundled copies.

### 5.2 The host module list (V1)

| Specifier | Source | Notes |
|---|---|---|
| `react`, `react/jsx-runtime`, `react/jsx-dev-runtime` | host dependency | React version is fixed by the host (18.3.1 today) |
| `react-dom`, `react-dom/client` | host dependency | |
| `@syntax/api` | **core** `src/extensions/api/index.ts` | npm package is types only, like `obsidian` |
| `@syntax/ui`, `@syntax/ui/math` | `syntax-sdks` packages | |
| `@syntax/draw` | `syntax-sdks` | |
| `@syntax/blocks` (and its declared subpaths) | `syntax-sdks` (new) | |
| `framer-motion` | host dependency | already shared in v3; keeps one animation runtime |

Adding a host module is a minor `@syntax/api` release. Removing one is a major release. Everything not on the list is bundled by the extension. `katex`, `mathlive` and similar stay internal to the libraries that use them unless the content lead needs them public.

### 5.3 Why `@syntax/api` is host code

The Obsidian sample plugin marks `obsidian` external and the `obsidian-api` repository ships only `obsidian.d.ts`; the app supplies the implementation at runtime (read: `github.com/obsidianmd/obsidian-api` README, `obsidian-sample-plugin/esbuild.config.mjs`). Doing the same:

- removes `bindSyntaxSdkHost` and the bridge state,
- guarantees every extension talks to the current implementation,
- lets the API lead change internals without rebuilding any extension.

The `@syntax/api` npm package contains `index.d.ts`, the `defineExtension` identity helper's types, and a runtime stub that throws "This module only runs inside Syntax." if imported in Node or Storybook (Storybook gets a mock host from the authoring lead).

### 5.4 Versions: how they are expressed and checked

- The extension never hand-writes library versions. `@syntax/vite` records what it compiled against in `manifest.built.modules`, for example `{ "@syntax/api": "1.3.0", "@syntax/ui": "0.6.2", "react": "18.3.1" }`, and sets `manifest.syntax` to `^<major.minor of @syntax/api>`.
- At install and at startup the host compares, for each host module the bundle **actually imports** (from `InstallFacts.hostImports`, not from the manifest):

| Situation | Result |
|---|---|
| Same major (or same minor for `0.x`), host newer or equal | OK |
| Host older than compiled within the same major (Stable host, extension built against Dev libraries) | Warning `EXT_HOST_OLDER`: "Built for @syntax/ui 0.7, this Syntax has 0.6. Some features may be missing." Activates. |
| Different major (or different minor for `0.x`) for a library or React | Warning `EXT_LIBRARY_MAJOR`. Activates. If activation or rendering later fails, the failure report leads with "Built for @syntax/ui 0.4, running 0.6." |
| `@syntax/api` major mismatch with `manifest.syntax`, after `@syntax/api` reaches 1.0 | Hard block `EXT_API_INCOMPATIBLE` with "Ask the author to rebuild for Syntax API 2." Before 1.0, a minor mismatch is a warning, because breaking changes are allowed in alpha and refusing to run would hide courses for no gain. |
| Import of an export the host module no longer has | Load failure `EXT_MISSING_HOST_EXPORT` naming the export and both versions |

Why soft by default: functionality first. Most breaking changes touch a few exports, and a failed load is already contained and attributed. Module Federation's shared singletons behave the same way, warning rather than failing on mismatch (read: `module-federation.io/configure/shared`: "a higher version will be loaded if the versions are inconsistent. A warning will be given for the party with the lower version"). Host libraries should prefer deprecation shims over removal, the way Fabric API keeps deprecated modules.

---

## 6. Registries and namespaced IDs

### 6.1 IDs (`runtime/ids.ts`)

```ts
export type ExtensionId = string & { readonly __extensionId: unique symbol }
export type Identifier = `${string}:${string}` & { readonly __identifier: unique symbol }
export type Owner = ExtensionId | 'syntax'

export const EXTENSION_ID = /^[a-z][a-z0-9-]{1,63}$/          // e.g. "analytic-geometry"
export const ID_PATH = /^[a-z0-9][a-z0-9_./-]{0,127}$/         // e.g. "lesson/slope-intro"
export const RESERVED_NAMESPACES = ['syntax', 'core', 'ext', 'extension', 'test', 'dev']

export function parseIdentifier(value: string, defaultNamespace?: Owner): Identifier
export function formatIdentifier(namespace: Owner, path: string): Identifier
```

- Extension IDs follow Fabric's short style (Fabric `id` is `^[a-z][a-z0-9-_]{1,63}$`, read on the `fabric_mod_json_spec` wiki page) rather than v3's reverse-DNS (`acme.my-course`), because the ID is also the namespace and `analytic-geometry:lesson/slope` reads better than `acme.analytic-geometry:lesson/slope`. Uniqueness is enforced by the community catalog (distribution lead). If the packaging lead keeps reverse-DNS, only the regex changes.
- Inside an extension, short IDs are auto-namespaced: `ctx.registry('syntax:screen').register('home', ...)` registers `analytic-geometry:home`.
- An extension may only register in its own namespace. Writing into another namespace is only possible through `override` (6.4).
- Bad IDs throw `RegistrationError` with a fix hint: `"Lesson 2" is not a valid ID path. Use lowercase letters, digits, "-", "_", "." or "/", for example "lesson-2".`

### 6.2 Scope (`runtime/scope.ts`)

The Obsidian `Component` pattern: `register(cb)`, `registerEvent`, `registerDomEvent`, `registerInterval`, `addChild`/`removeChild`, all undone on unload (read: `obsidian.d.ts`, partially as a summary; mark exact wording unverified).

```ts
export interface Disposable { dispose(): void | Promise<void> }
export type Cleanup = Disposable | (() => void | Promise<void>)

export interface CleanupFailure { owner: Owner; label?: string; error: unknown }

export class Scope {
  constructor(owner: Owner, label?: string, parent?: Scope)
  readonly owner: Owner
  readonly signal: AbortSignal              // aborted when the scope starts disposing
  get disposed(): boolean
  /** Adds a cleanup. Returns a function that runs it early and forgets it. Throws if disposed. */
  add(cleanup: Cleanup, label?: string): () => void
  /** A child scope disposed before its parent's own cleanups. */
  child(label?: string): Scope
  /** Children first, then cleanups in reverse order. Never throws; reports failures. */
  dispose(): Promise<CleanupFailure[]>
}
```

Every registry entry, style element, timer, listener, React root and child scope created through the API is added to the extension's root scope or a child of it. A cleanup that throws is logged and attributed; the rest still run (same as v3 `activation.ts:139-147`).

### 6.3 Registry (`runtime/registry.ts`)

```ts
export interface RegistryEntry<T> {
  readonly id: Identifier
  readonly owner: Owner
  readonly value: T
  readonly order: number          // default 0
  readonly seq: number            // global registration counter, for stable tie-breaks
  readonly overriddenBy?: Owner
}

export interface RegistryOptions<T> {
  /** Runs on every register/override. Throw RegistrationError with a hint to reject. */
  validate?(value: unknown, id: Identifier): T
  /** Default true. Core registries that protect the shell set false. */
  allowOverride?: boolean
}

export interface Registry<T> {
  readonly key: Identifier                        // "syntax:screen"
  get(id: Identifier): T | undefined              // effective value (override wins)
  entry(id: Identifier): RegistryEntry<T> | undefined
  entries(): readonly RegistryEntry<T>[]          // sorted by order, then seq
  subscribe(listener: () => void): () => void     // useSyncExternalStore compatible
  getVersion(): number
}

export interface Registration { readonly id: Identifier; dispose(): void }

/** What an extension sees: bound to its owner and root scope. */
export interface OwnedRegistry<T> extends Registry<T> {
  register(path: string, value: T, options?: { order?: number }): Registration
  override(id: Identifier | string, value: T): Registration
}

export interface RegistryHub {
  get<K extends keyof RegistryTypes>(key: K): Registry<RegistryTypes[K]>
  get<T>(key: Identifier): Registry<T>             // throws UNKNOWN_REGISTRY with a hint
  create<T>(owner: Owner, scope: Scope, path: string, options?: RegistryOptions<T>): Registry<T>
  bind<T>(registry: Registry<T>, owner: Owner, scope: Scope): OwnedRegistry<T>
  /** Defers change notifications until fn settles; used around each activation. */
  batch<R>(fn: () => Promise<R>): Promise<R>
  ownedBy(owner: Owner): { registry: Identifier; id: Identifier }[]
}

/** Declaration-merged map from registry key to value type. Extensions augment it. */
export interface RegistryTypes {}
```

### 6.4 Rules

- **Duplicates:** registering an ID that exists throws `DUPLICATE_ID`: `analytic-geometry:home is already registered by analytic-geometry (screen). IDs must be unique within a registry.` Since IDs are namespaced by owner, a duplicate is always a bug inside one extension (usually a leak across hot reloads), never a cross-extension collision.
- **Overrides** (the "change almost anything" escape hatch, short of patching code): `override(id, value)` replaces the effective value of another owner's entry while the overriding extension runs, and reverts automatically on its dispose. At most one override per entry: a second one throws `OVERRIDE_CONFLICT` naming both extensions, attributed to the later one, the way mixin conflicts name both mods. Registries that protect core (for example `syntax:screen` entries owned by `syntax` for Library, Extensions and recovery) set `allowOverride: false`.
- **Ordering:** `order` then `seq`. `seq` follows the deterministic load order (section 8.3), so the same set of extensions always produces the same order.
- **Timing:** registration is allowed any time while the owning scope is alive (Obsidian model), not only during activate. Minecraft freezes registries after init; we do not need to, because every consumer subscribes and re-renders.
- **Batching:** all changes made during one `activate()` are flushed as a single notification after it resolves. Fixes v3's refresh per registration (`activation.ts:67`).
- **Validation:** each built-in registry validates values with a zod schema owned by the API lead, failing at registration time with a hint, so authors and agents see the problem when it happens, not at render.

### 6.5 Built-in registries (`runtime/builtinRegistries.ts`)

The runtime defines the keys and mechanics. The API surface lead and content lead own the value types.

| Key | Holds | Typical consumer |
|---|---|---|
| `syntax:screen` | full-page routes, `/#/x/<namespace>/<path>` | shell router |
| `syntax:command` | command palette actions | `CommandPalette` |
| `syntax:course` | course descriptors (title, cover, chapter and lesson tree with lazy lesson loaders, progress provider) | Library, course player |
| `syntax:block` | lesson block types (component loader + machine-readable contract) | lesson player, test runner |
| `syntax:tool` | workspace tools (for example `@syntax/draw` split view toggle) | lesson player chrome |
| `syntax:slot` | UI contributions into named host slots (value includes `slot: Identifier`) | `<Slot name>` |
| `syntax:setting` | settings sections | Settings page |
| `syntax:service` | versioned objects other extensions call (`{ version, api }`) | `ctx.extension()` / services |
| `syntax:registry` | the registries themselves, including extension-created ones | diagnostics, tooling |

Extensions create their own registries with `ctx.createRegistry<T>('graph-kind')`, giving `math-kit:graph-kind`, which other extensions register into (Fabric custom entrypoints and Minecraft mod registries, generalized). The registry and every entry in it are removed when the creating extension stops; entries other owners put in it are dropped with it and those owners are notified through a `registry-removed` diagnostic.

---

## 7. Lifecycle and entrypoints

### 7.1 Manifest fields the runtime reads

The packaging lead owns the full schema; these are the runtime's requirements.

```ts
export interface ExtensionManifest {
  id: ExtensionId
  name: string
  version: string                                   // semver
  kind: 'course' | 'tool'
  entry: string                                     // "index.js", written by the build
  styles?: string[]                                 // written by the build
  syntax: string                                    // "^1.3.0", written by the build
  requires?: Record<string, string>                  // id -> semver range, hard
  recommends?: Record<string, string>               // soft, warning + UI suggestion
  breaks?: Record<string, string>                   // hard if the other is present in range
  embeds?: Record<string, string>                   // id -> package folder, e.g. "extensions/geometry-kit"
  built: {
    tool: string                                    // "@syntax/vite 1.0.2"
    modules: Record<string, string>                 // host module versions compiled against
  }
}
```

Fabric's semantics, read on the `fabric_mod_json_spec` wiki: `depends` "a failure to match causes a hard failure", `recommends` "soft failure (warning)", `breaks` "a successful match causes a hard failure", `conflicts` "soft failure", `suggests` metadata only. We keep `requires`, `recommends`, `breaks`; drop `conflicts` and `suggests` (YAGNI; `recommends` covers the course details "recommended tools" need). Version ranges use npm semver syntax (`^`, `~`, `>=`, `||`), which is close to Fabric's and familiar to authors.

### 7.2 Entrypoint

One entry module per extension, default export:

```ts
// @syntax/api (types; implementation in core)
export interface ExtensionDefinition {
  activate(ctx: ExtensionContext): void | Promise<void>
  /** Optional. Everything registered through ctx is cleaned up automatically anyway. */
  deactivate?(ctx: ExtensionContext): void | Promise<void>
}
export function defineExtension(definition: ExtensionDefinition): ExtensionDefinition

/** Runtime-owned part of the context. The API surface lead adds storage, progress,
 *  navigation, sound, toast and the rest. */
export interface ExtensionContext {
  readonly id: ExtensionId
  readonly version: string
  readonly manifest: Readonly<ExtensionManifest>
  readonly signal: AbortSignal
  readonly scope: Scope
  /** In-memory state kept across dev hot reloads; empty in production. */
  readonly devState: Record<string, unknown>

  registry<K extends keyof RegistryTypes>(key: K): OwnedRegistry<RegistryTypes[K]>
  registry<T>(key: Identifier | string): OwnedRegistry<T>
  createRegistry<T>(path: string, options?: RegistryOptions<T>): Registry<T>

  register(cleanup: Cleanup): () => void
  registerEvent<K extends keyof WindowEventMap>(target: Window, type: K,
    listener: (event: WindowEventMap[K]) => void, options?: AddEventListenerOptions): () => void
  registerEvent(target: EventTarget, type: string,
    listener: EventListenerOrEventListenerObject, options?: AddEventListenerOptions): () => void
  registerInterval(fn: () => void, ms: number): () => void
  registerTimeout(fn: () => void, ms: number): () => void

  asset(path: string): string
  /** Exports of another running extension's entry module (for optional dependencies). */
  extension<T = unknown>(id: string): T | undefined
  /** Runs after every extension in this startup has activated (Obsidian onLayoutReady). */
  onReady(callback: () => void | Promise<void>): void
  readonly log: { info(...a: unknown[]): void; warn(...a: unknown[]): void; error(...a: unknown[]): void }
}
```

Why a single entry and not Fabric's `main`/`client`/`server` list: Syntax has one environment (the browser). Additional entrypoints add ordering questions with no use case. Lazy code is expressed through lazy values in registrations, for example:

```ts
export default defineExtension({
  activate(ctx) {
    ctx.registry('syntax:course').register('mpm2d', {
      title: 'Analytic Geometry',
      cover: ctx.asset('assets/cover.webp'),
      chapters: () => import('./course/chapters'),   // loaded when the course opens
    })
  },
})
```

### 7.3 Activation of one extension (`runtime/activation.ts`)

```
create root Scope(owner)
registryHub.batch(async () => {
  mount stylesheets (tracked in scope)
  module = await graph.import()                 phase "evaluate"
  validate module.default has activate()
  await withTimeout(module.default.activate(ctx), 10 s)   phase "activate"
})
on success: status active, flush registry changes once
on failure: await scope.dispose(); graph.dispose(); status failed(phase, error)
```

The activate timeout does not kill anything (we cannot); after 10 s the extension is marked `slow`, its dependents keep waiting, and independent extensions proceed. If it later resolves, it becomes active; if it rejects, it fails normally.

### 7.4 Deactivation

```
status stopping
await module.default.deactivate?.(ctx)          errors logged, never block
failures = await scope.dispose()                registrations, styles, timers, listeners, child scopes
graph.dispose()                                 revoke URLs, clear attribution
React subtrees owned by the extension unmount because their registry entries vanished
status disabled (or failed, if this was a quarantine)
```

### 7.5 State machine

```ts
export type FailurePhase = 'resolve' | 'load' | 'evaluate' | 'activate' | 'runtime' | 'deactivate'

export interface Diagnostic {
  code: string                       // "EXT_DEPENDS_MISSING"
  severity: 'error' | 'warning' | 'info'
  message: string                    // plain English, no jargon
  hint?: string                      // what to do
  related?: ExtensionId[]
}

export type ExtensionStatus =
  | { state: 'disabled' }
  | { state: 'blocked'; diagnostics: Diagnostic[] }             // resolution failed
  | { state: 'waiting'; on: ExtensionId[] }
  | { state: 'loading' }
  | { state: 'activating'; slow?: true }
  | { state: 'active'; since: number; warnings: Diagnostic[] }
  | { state: 'stopping' }
  | { state: 'failed'; phase: FailurePhase; error: SerializedError; diagnostics: Diagnostic[] }
```

`disabled -> waiting -> loading -> activating -> active -> stopping -> disabled`, with `failed` reachable from `loading`, `activating` and `active`. All transitions go through one serial queue in `runtime.ts` (kept from v3 `host.tsx:41-45`), so install, enable, disable, reload, dev builds and cloud sync never interleave.

### 7.6 Operations

```ts
export interface ExtensionRuntime {
  start(mode: 'normal' | 'safe'): Promise<BootReport>
  enable(id: ExtensionId): Promise<void>      // also enables required embedded extensions
  disable(id: ExtensionId): Promise<void>     // cascades to dependents (UI confirms first)
  reload(id: ExtensionId): Promise<void>      // dependents reload too
  installed(record: InstallRecord): Promise<void>   // called by packaging after a write
  uninstalled(id: ExtensionId): Promise<void>
  reportFailure(id: ExtensionId, phase: FailurePhase, error: unknown): Promise<void>
  status(id: ExtensionId): ExtensionStatus
}
```

- **Reload and update use dispose-then-activate**, never overlap (fixes 2.2 item 4). Dependents are disposed first in reverse topological order, then the target, then everything is activated in order (an `ext:` import binds to the old module instance, so dependents must re-link).
- **Update rollback:** an update keeps the previous revision's files until the new revision has activated successfully once (`InstallRecord.previous`). If the new one fails to load or activate, the runtime reactivates the previous revision and reports `EXT_UPDATE_ROLLED_BACK`. In dev there is no rollback; the error is shown and the old version stays stopped, because rollback in dev hides the bug the author is fixing.
- **Disable cascades:** disabling `geometry-kit` stops every extension that requires it; the UI lists them before confirming.

---

## 8. Dependencies, load order and embedded extensions

### 8.1 Install record

```ts
export interface InstallRecord {
  id: ExtensionId
  revision: string                       // uuid, keys the files in IndexedDB
  manifest: ExtensionManifest
  facts: InstallFacts                     // computed by analyzePackage at install
  source: { kind: 'catalog' | 'url' | 'file' | 'embedded'; url?: string; embeddedIn?: ExtensionId }
  enabled: boolean
  embeddedBy: ExtensionId[]               // courses that ship this extension
  previous?: { revision: string; manifest: ExtensionManifest }
  failure?: { phase: FailurePhase; message: string; at: number; revision: string }
  installedAt: number
}
```

### 8.2 Resolution (`runtime/resolve.ts`)

```ts
export interface LoadPlan {
  order: ExtensionId[]                                    // deterministic activation order
  statuses: Map<ExtensionId, ExtensionStatus>             // blocked ones carry diagnostics
  warnings: Map<ExtensionId, Diagnostic[]>
}
export function resolve(records: readonly InstallRecord[], host: HostModuleTable): LoadPlan
```

Algorithm:

1. Candidates: enabled records, plus embedded records enabled because an enabled course embeds them.
2. One version per ID: if an ID exists as a standalone install and inside one or more courses, pick the highest version that satisfies every enabled extension's `requires` range for it; if none satisfies all, pick the highest and let the range check below report the conflict. (Fabric nests jars via `jars`; how it deduplicates was not stated on the pages read, so this rule is our own.)
3. Checks per candidate, each producing a diagnostic:
   - `requires` missing: `EXT_DEPENDS_MISSING` "Analytic Geometry needs Geometry Kit 1.x, which is not installed." Hint: Install.
   - `requires` out of range: `EXT_DEPENDS_VERSION` "needs Geometry Kit ^1.2.0, but 1.0.4 is installed." Hint: Update.
   - `breaks` matched: `EXT_BREAKS` on the declaring extension, naming the other.
   - host API incompatible: `EXT_API_INCOMPATIBLE` (5.4).
   - `ext:` import of an ID not in `requires`: `EXT_UNDECLARED_DEPENDENCY` (computed from `facts.extensionImports`, so authors cannot forget to declare).
   - `recommends` missing or out of range: warning only.
4. Fixpoint: a blocked extension removes itself; dependents become blocked with `EXT_DEPENDENCY_BLOCKED` "Geometry Kit could not start, so Analytic Geometry cannot either." Repeat until stable.
5. Order: topological over `requires` edges, plus `recommends` edges when both are present and they do not create a cycle. Ties broken by ID alphabetically, so order is reproducible. A `requires` cycle blocks every member with `EXT_DEPENDENCY_CYCLE` listing the cycle.

### 8.3 Load order guarantees (documented for authors)

- Core registrations (owner `syntax`) exist before any extension evaluates.
- A dependency is active before its dependents' modules are even fetched (needed for `ext:` rewriting).
- `onReady` callbacks run after every extension in the startup has activated or failed.
- Nothing else about order is promised. This matches Fabric's position that "the order in which entrypoints are called is mostly undefined" while still giving us the dependency guarantee.

### 8.4 Embedded extensions

A course that needs an extension to function ships it inside its package and declares it explicitly:

```json
{
  "id": "analytic-geometry",
  "requires": { "geometry-kit": "^1.2.0" },
  "embeds":  { "geometry-kit": "extensions/geometry-kit" }
}
```

and uses it explicitly in code:

```ts
import { GraphCanvas } from 'ext:geometry-kit'
```

Runtime rules:

- At install, the packaging lead's installer writes each embedded folder as its own `InstallRecord` with `source.kind: 'embedded'` and adds the course to `embeddedBy`. From then on it is a normal extension: own scope, own registries, own failure handling.
- `embeds` must be a subset of `requires` (validated at install), so "required" is always explicit.
- An embedded extension is enabled whenever any course embedding it is enabled. It cannot be disabled on its own while an embedder is enabled; the manager shows "Required by Analytic Geometry".
- Deduplication by 8.2 step 2. A standalone install of a newer compatible version wins over the embedded copy.
- Uninstalling a course removes embedded records whose `embeddedBy` becomes empty and that were never installed standalone.
- Optional tools are never embedded; they appear in `recommends` and the course reads them at runtime with `ctx.extension('draw')`.

---

## 9. Development: hot reload without leaks

### 9.1 Protocol between `syntax dev` and Syntax

The authoring lead owns the CLI. The runtime defines what it consumes:

- The author opens Syntax with the local development connection route (or the CLI opens it). Only `http://127.0.0.1` and `http://localhost` origins are accepted (keep v3 `host.tsx:255-257`).
- `GET /__syntax/events` (Server-Sent Events):
  - `build` `{ "revision": 12, "manifest": {...}, "files": ["index.js", "chunks/a.js", ...] }`
  - `build-error` `{ "message": "...", "errors": [{ "file": "src/lesson.tsx", "line": 4, "column": 7, "text": "..." }] }`
- `GET /__syntax/r/<revision>/<path>`: file bytes.

### 9.2 Reload sequence

1. Fetch code files of the new revision over HTTP into a `PackageFiles` source (media stays on the dev server).
2. Run `analyzePackage`; show diagnostics in the dev overlay.
3. In the queue: dispose dependents, dispose the extension (full scope disposal), activate the new revision with the same `devState` object, re-activate dependents.
4. Keep the current route. If the route was a screen of this extension and it still exists, React re-mounts it.
5. On failure show the error overlay with the attributed stack; no rollback.

There is one loader for dev and production; dev differs only in the `PackageFiles` source and media URLs. That is deliberate: what the author tests is what students run.

Vite HMR with React Fast Refresh was rejected for V1: it needs the dev server's refresh runtime to share the host's React and module graph, which is fragile across origins, while a full extension reload of a small entry chunk takes a few hundred milliseconds. Revisit if authors find state loss painful despite `devState`.

### 9.3 Leak detection (dev only)

With full code access an extension can bypass `ctx.register*`. In dev, `runtime/dev.ts` wraps `EventTarget.prototype.addEventListener`, `setInterval`, `setTimeout`, `requestAnimationFrame`, `MutationObserver`, `ResizeObserver` and `Node.prototype.appendChild` on `document.head`. Each call is attributed by stack (section 10.3). After a reload, anything still attributed to the old revision is reported in the overlay:

> Leaked after reload: 2 listeners on window ("resize", added at src/graph.tsx:42). Use ctx.registerEvent so Syntax can remove it for you.

Production does not wrap anything (overhead and risk). Module records from old revisions remain in memory (browsers never evict the module map). The dev overlay shows the reload count and suggests a page reload after 50 reloads; acceptance test 12.9 measures the real growth.

---

## 10. Startup sequence and failure hooks

### 10.1 Sequence

| Step | What happens | On failure |
|---|---|---|
| 0. `index.html` | theme script (unchanged), no import map | n/a |
| 1. `main.tsx` | `initGlobalErrorCapture()`, render shell (`AppShell`) | app-level boundary (existing `SyntaxErrorBoundary scope="app"`) |
| 2. Shell renders | Library and Extensions manager render installs from IndexedDB records as cards with a "starting" state; no extension code involved | IndexedDB unavailable: Library shows built-in content and a notice "Installed courses could not be read on this device." Core keeps working |
| 3. Decide mode (`startup.ts`), still before any extension code | `safe` if URL has `?safe` or the route is `#/recovery`, or the boot sentinel says the last two boots died without attribution, else `normal` | n/a |
| 4. Legacy cleanup | unregister any service worker whose script is `mod-sw.js` (10.2) | logged, ignored |
| 5. Read and resolve | read all `InstallRecord`s, run `resolve()` | blocked extensions get diagnostics; others continue |
| 6. Load (parallel, independent of order) | `prepareModuleGraph` for each planned extension whose dependencies are loaded | per-extension `failed(load)`; dependents `blocked` |
| 7. Activate (serial, plan order) | sentinel `activating:<id>`, `activate()` with 10 s slow mark | per-extension `failed(activate)`, scope disposed, toast, dependents blocked |
| 8. Ready | flush, run `onReady` callbacks, sentinel `running:<bootId>` | `onReady` errors are attributed runtime failures |
| 9. Settle | after 10 s without an unattributed fatal error, clear the sentinel | n/a |
| 10. After start | restore dev connection, packaging lead's update check, cloud sync installs | each is an ordinary queued operation |

Step 2 to step 6 start after first paint (`requestAnimationFrame` then a macrotask), so a slow or broken extension can never delay the shell.

A deep link to an extension screen during startup renders a placeholder until that extension is `active`, or an error card with Inspect and Re-enable if it `failed`.

### 10.2 Retiring the v3 service worker

Browsers keep running an installed worker if its script later 404s. So for two releases `public/mod-sw.js` becomes:

```js
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', event => event.waitUntil(
  self.registration.unregister().then(() => self.clients.matchAll()).then(clients => clients.forEach(c => c.navigate(c.url)))
))
```

and `startup.ts` also calls `navigator.serviceWorker.getRegistrations()` and unregisters any registration whose script URL ends in `mod-sw.js`. Then the file is deleted.

### 10.3 Attribution (`runtime/attribution.ts`)

Every blob URL (and dev URL) belongs to exactly one extension, so any stack trace can be mapped to an owner:

```ts
export function ownerOfUrl(url: string): ExtensionId | undefined
export function ownerOfError(error: unknown): ExtensionId | undefined   // scans error.stack frames
```

Uses: `window.onerror` and `unhandledrejection` routing, dev leak detection, crash reports naming the extension (Fabric-style). `ExtensionBoundary.tsx` wraps every extension-owned React subtree (screens, slots, blocks, tools) with owner context and an error boundary, so render errors are attributed even without a stack match.

### 10.4 Boot sentinel

Stored in `localStorage` under `channelStateKey('syntax.extensions.boot.v1')`, not `sessionStorage` (v3 `host.tsx:31` and the old `store.ts:8` used `sessionStorage`, which is lost when a frozen tab is closed and reopened, the most common way users escape a hang):

```ts
interface BootSentinel {
  bootId: string
  phase: 'activating' | 'running'
  current?: ExtensionId          // set during activating
  unattributedDeaths: number     // consecutive boots that died in "running" with no owner
}
```

- Boot found `phase: 'activating', current: X`: X is marked `failed(activate)` with "Syntax stopped responding while starting X," and skipped. Others start normally.
- Boot found `phase: 'running'` (died after activation, cause unknown): increment `unattributedDeaths`. At 2, the next boot is `safe`.

### 10.5 Hooks for the reliability lead

The runtime calls these; the reliability lead implements policy (auto-disable, toast with Inspect and Re-enable, safe mode UI, bug reports):

```ts
export interface RuntimeHooks {
  decideMode(input: { url: URL; sentinel: BootSentinel | undefined }): 'normal' | 'safe'
  onStatus(id: ExtensionId, status: ExtensionStatus): void
  /** Return what to do with an extension that failed after it was active. */
  onRuntimeFailure(id: ExtensionId, error: unknown, source: 'render' | 'error-event' | 'rejection' | 'command'): 'disable' | 'keep'
  onCleanupFailures(id: ExtensionId, failures: CleanupFailure[]): void
  onBootComplete(report: BootReport): void
}

export interface BootReport {
  bootId: string
  mode: 'normal' | 'safe'
  durationMs: number
  extensions: { id: ExtensionId; version: string; status: ExtensionStatus['state']; loadMs?: number; activateMs?: number }[]
}
```

### 10.6 The core boundary (what extensions cannot break)

Extensions run in the same JavaScript realm with full access, so the boundary is enforced by **ordering and recovery**, not by sandboxing:

1. Core routes (shell, navigation, account, Library, Extensions manager, `#/recovery`) never depend on extension activation to render, and their `syntax:screen` entries set `allowOverride: false`.
2. No extension code runs before step 3 decides the mode, so `?safe` and `#/recovery` always work, even if an extension wipes the DOM on load.
3. Every extension UI subtree is inside `ExtensionBoundary`.
4. Extension stylesheets are scoped (10.7), so a course cannot restyle the shell by accident.
5. A freeze during activation is pinned on the extension by the sentinel; a freeze later trips safe mode after two boots.

Deliberate patching of core internals (the Mixin equivalent) is the API surface lead's decision; the runtime only guarantees that recovery stays reachable.

### 10.7 Stylesheets (`runtime/styles.ts`)

Policy belongs to the API surface lead; the runtime provides the mechanism. Proposal:

- Course and tool CSS is scoped **by the host at load time** (computed, not trusted): parse with `new CSSStyleSheet().replace()`, hoist name-defining at-rules (`@keyframes`, `@font-face`, `@property`), wrap everything else in `@scope ([data-syntax-ext~="<id>"])`. `@scope` is Baseline since Firefox 146 (December 2025, web.dev "New to the web platform in December"); Chrome and Safari shipped earlier. `@scope` does not change selector specificity, so tuned CSS keeps its cascade.
- Rules whose subject is `:root` are rewritten to `:scope`. The original `mpm2dBrilliant.css` (3,578 lines at `eb8d860`) has 46 rules starting with `:root`, including `:root[data-theme='dark'] .br-plan-shell`. Whether ancestor compounds like `:root[data-theme='dark']` still match inside `@scope` must be verified by acceptance test 12.11 before this proposal is accepted.
- `ExtensionBoundary` sets `data-syntax-ext` on the subtree root.
- Every `<style>` element is tracked by the extension scope and removed on dispose.

---

## 11. Alternatives rejected

| Alternative | Why rejected (in ranking order) |
|---|---|
| **Keep the service worker virtual file system** (v3 primary path) | Reliability: not in control after Shift+Reload, lifecycle and stale-worker bugs, a second loading path to test. Functionality gain (real URLs for relative iframe documents) is a rare case with workarounds. |
| **Runtime-injected import maps per extension** (v3 blob path) | Firefox does not support multiple import maps (es-module-shims README table); Chrome needs 135+, Safari 18.4+. A later map cannot remap already-resolved specifiers (MDN, HTML spec "resolved module set"), which breaks reloads. |
| **Static import map in `index.html` for host modules** (v3) | Works, but loader rewriting gives the same result without any import map dependency and turns unknown imports into install-time errors. One mechanism instead of two. |
| **es-module-shims in shim mode** | Polyfilling is "on average 1.4x - 1.5x slower than native module loading" (README) and adds a dependency to solve problems our rewriting already avoids. |
| **CommonJS with `new Function` and a host `require`** (Obsidian, v2) | Functionality: no native code splitting, so large courses must load all code up front or we write a chunk runtime. Rollup and Vite emit ES modules natively. Benefit (re-evaluable, garbage-collectable) matters only for dev reloads. |
| **Single-file bundles only** (`inlineDynamicImports`) | Simpler loader (no topological order), but big courses would parse every lesson at startup. Supporting chunks costs about 40 lines. |
| **Module Federation runtime** | Built for independently deployed remote apps with version negotiation of shared packages; we have one host that owns a single version of each shared module. Large runtime, little gain. |
| **Lazy activation events** (VS Code) | Registries would be incomplete until activation (Library, palette, slots), and declared contributions are self-declared data. Lazy values inside registrations give the startup benefit without those costs. |
| **Iframe or worker isolation** (v1 PlugOS) | Explicitly rejected by the owner: extensions felt like web pages in boxes. |
| **Per-extension private registries** (v3 maps) | No cross-extension IDs, no overrides, no global ordering; hides duplicate bugs. |
| **Reverse-DNS extension IDs** | Fine for uniqueness but makes every `namespace:path` long. Catalog enforces uniqueness instead. |
| **Hard refusal on any library version mismatch** | Hides courses after every alpha library release; failures are already contained and attributed. |

---

## 12. Acceptance tests

All run in Playwright against Chromium, Firefox and WebKit (the current suite is Chromium only), using fixture packages built by the real `@syntax/vite`.

1. **Cross-browser load.** A fixture course with 3 static chunks, 2 dynamic chunks, a computed `import()`, CSS with `url()` assets, a 50 MB video and a WASM file installs, activates and renders in all three browsers. The video seeks to 80% within 1 s.
2. **No service worker, no import map.** After startup, `navigator.serviceWorker.getRegistrations()` is empty and `document.querySelectorAll('script[type=importmap]').length === 0`. Hard reload behaves identically to normal reload.
3. **Single React.** A fixture renders a hook-using component inside a host `@syntax/ui` component; no "Invalid hook call". A fixture that bundles React is rejected at install with `EXT_BUNDLES_REACT`.
4. **Live library update.** Build the host with `@syntax/ui` button color A, install a course, rebuild the host with color B, reload: the course button shows B without reinstalling.
5. **Unknown import.** A fixture importing `lodash` fails install with `EXT_UNKNOWN_IMPORT` and the hint text.
6. **Missing host export.** A fixture built against a library export that the host removed fails with `EXT_MISSING_HOST_EXPORT` naming the export and both versions; other extensions still activate.
7. **Clean disable.** A fixture registers a screen, command, slot, block, an own registry, a window listener via `ctx.registerEvent`, an interval and a style. After disable: every registry has zero entries owned by it, no `<style data-syntax-ext>` remains, the interval stops firing, and all blob URLs it created are revoked (fetch fails).
8. **Duplicate and override.** Registering the same ID twice throws `DUPLICATE_ID` with the owner. Two extensions overriding the same entry: the second fails with `OVERRIDE_CONFLICT` naming both; disabling the first restores the original value.
9. **Hot reload.** 100 consecutive dev rebuilds of a fixture: registry entry counts stay constant, the leak detector reports zero leaks for a clean fixture and exactly the planted leak for a leaky fixture, `devState` survives, the route is preserved, and JS heap growth is measured and recorded (threshold set from the first run).
10. **Dependencies.** Fixtures A depends on B `^1.0.0`: with B missing, A is `blocked` with `EXT_DEPENDS_MISSING`; with B 2.0.0, `EXT_DEPENDS_VERSION`; with B failing in `activate`, A is `blocked` with `EXT_DEPENDENCY_BLOCKED`; a cycle blocks both with the cycle listed; `ext:b` import without `requires` fails with `EXT_UNDECLARED_DEPENDENCY`. Activation order is identical across 20 boots.
11. **Original CSS under scoping.** The original `mpm2dBrilliant.css` loaded through `styles.ts` renders the baseline lesson screens pixel-equal (within tolerance) to `eb8d860` in light and dark themes, in all three browsers, and the shell header is unchanged.
12. **Embedded.** A course embedding `geometry-kit` 1.2.0 installs both; installing standalone `geometry-kit` 1.3.0 makes 1.3.0 the active copy; uninstalling the course keeps the standalone copy; uninstalling a course whose embedded copy is unused removes it.
13. **Freeze during activate.** A fixture with `while (true) {}` in `activate`: kill the page, reload: the fixture is `failed(activate)` with the "stopped responding" message, every other extension is active, and no safe mode.
14. **Freeze after start.** A fixture that freezes 2 s after ready: after two killed boots, the third boot is in safe mode, with no extension code evaluated (verified by a global flag the fixture sets at module top level).
15. **Core boundary.** A fixture that runs `document.body.replaceChildren()` in `activate`: `#/recovery` and `?safe` still render the Extensions manager and can disable it.
16. **Update rollback.** Installing a version whose `activate` throws leaves the previous version active with `EXT_UPDATE_ROLLED_BACK`; the previous revision's files are removed only after a successful activation of a later update.
17. **Startup does not block the shell.** With 10 installed fixtures that each take 2 s to activate, the Library is interactive within the same time as with zero extensions (±100 ms).
18. **Old worker retired.** A profile with the v3 `mod-sw.js` registered ends up with no registration after one visit.

---

## 13. Risks

| Risk | Mitigation |
|---|---|
| Blob module bare-specifier behavior differs between browsers | We rewrite every specifier, so modules never rely on resolution beyond absolute URLs. Test 12.1. |
| Rollup produces a static chunk cycle (for example after small-chunk merging) | Build check in `@syntax/vite` plus `EXT_CHUNK_CYCLE` at install; fallback build option `inlineDynamicImports` documented. |
| Module map growth in long dev sessions | Measured (12.9); dev overlay suggests page reload. Production reloads are rare. |
| Extensions bypass `ctx.register*` and leak in production | Dev leak detector makes it visible early; docs; failures are still attributed. |
| `@scope` rewrite changes how tuned CSS matches (`:root` ancestors) | Test 12.11 against the original CSS before adoption; fallback is build-time selector prefixing with `:where([data-syntax-ext~=id])`, which keeps specificity. |
| IndexedDB eviction (Safari's 7-day script-writable storage limit, storage pressure) deletes installed packages | Request `navigator.storage.persist()` on first install; the packaging lead's sync re-downloads missing files from `source.url` (hook: `InstallRecord` with missing files becomes `failed(load)` with code `EXT_FILES_MISSING`, which packaging repairs). Unverified detail: exact Safari policy for this site. |
| Soft version policy lets a broken extension start | Containment plus precise attribution ("Built for X, running Y"); API major is a hard block after 1.0. |
| Activate timeouts cannot stop runaway code | Sentinel attribution on kill; slow mark lets independent extensions continue. |
| Workers inside extensions cannot use host modules | Documented; build bundles workers self-contained. |

---

## 14. Coordination with other leads

- **API surface:** owns the value types for each `syntax:*` registry, the rest of `ExtensionContext`, style policy (10.7), and whether core internals can be patched. The runtime provides `Scope`, `RegistryHub`, `ExtensionBoundary` and the host module mechanism.
- **Reliability:** implements `RuntimeHooks` (10.5); the runtime guarantees attribution, the sentinel and the safe-mode decision point.
- **Packaging and distribution:** owns archive format, unzip, catalog, updates and cloud sync; writes `InstallRecord`s through `storage/installs.ts` and calls `runtime.installed()`. Must run `analyzePackage` at install. Decides the final ID format.
- **Authoring tools:** `@syntax/vite` must meet 4.2 and write `manifest.built`; `syntax dev` implements 9.1.
- **Content and blocks:** `syntax:block` and `syntax:course` value shapes, lazy loaders for lessons.

---

## 15. Open questions for the owner

1. **Extension ID format:** short Fabric-style IDs (`analytic-geometry`, giving `analytic-geometry:lesson/slope`) or v3's reverse-DNS (`syntax.analytic-geometry`)? Recommendation: short IDs, with uniqueness checked by the community catalog.
2. **Library version policy during alpha:** this design lets courses keep running (with a warning) when a Syntax library has a breaking release, rather than refusing to start them. Is that the right default, given that a course might then show a broken screen until its author rebuilds?
3. **Overrides:** may any extension replace another extension's registered screen, block or lesson (only one override per item, undone automatically), or should this wait until there is a real use case?

---

## 16. Sources actually read

- Code: `src/extensions/mods/{loader,host,repository,activation,package}.ts(x)`, `public/mod-sw.js`, `src/extensions/native/runtime.ts`, `src/extensions/store.ts`, `src/shell/AppShell.tsx`, `src/main.tsx`, `syntax-host-modules.ts`, `vite.config.ts`, `index.html`, `tests/e2e/mpm2d-v3.test.mjs`, `syntax-sdks/packages/sdk/src/{bundle,index,types,manifest,hostBridge}.ts(x)`, `syntax-sdks/packages/vite-plugin/src/index.ts`, `eb8d860:src/mpm2d/mpm2dBrilliant.css` (selector survey only).
- MDN, "importmap": `developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/script/type/importmap` (multiple maps, already-resolved specifiers dropped, integrity).
- WHATWG HTML, import maps section (multiple maps "before or after any modules have been imported", merge skips already-mapped specifiers, resolved module set). Partly read verbatim, rest as summary.
- es-module-shims README: `github.com/guybedford/es-module-shims` (browser support table, shim mode, performance figures). Later sections read as summary only.
- Obsidian: `obsidianmd/obsidian-api` README and `obsidian.d.ts` (`Component`, `Plugin`, `PluginManifest`, `Workspace.onLayoutReady`; parts of the d.ts were read as summaries, so exact wording there is unverified), `docs.obsidian.md/Plugins/Getting+started/Anatomy+of+a+plugin`, `obsidian-sample-plugin/esbuild.config.mjs` (externals, `format: 'cjs'`).
- Fabric: `wiki.fabricmc.net/documentation:fabric_mod_json_spec`, `documentation:entrypoint`, `tutorial:registry`, `github.com/FabricMC/fabric-loader` README. Not found there: nested jar dedup rules, error attribution wording.
- Raycast: `developers.raycast.com/information/lifecycle` and `/manifest` (commands unloaded from memory after use; `external` field). How `@raycast/api` and React are provided was not stated on those pages.
- Module Federation: `module-federation.io/configure/shared`, `/guide/runtime/runtime-api`, `/guide/runtime/runtime-hooks` (singleton warning behavior, highest version wins in `loadShare`, `errorLoadRemote`).
- web.dev "New to the web platform in December" (2025) and Mozilla bug 1991105: `@scope` shipped in Firefox 146.
- Module map eviction: esdiscuss "Are ES Modules garbage collected?" and a W3C public-webapps thread (no way to revoke module map entries).
