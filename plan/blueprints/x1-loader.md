# Blueprint: Extension loader and dependencies (Slice X1)

## Purpose

Slice X1 loads real extension code from URLs and `.syntax` zip packages through one static import map and plain ES modules, and lets extensions rely on each other through a runtime capability registry (`provide` / `require`) with semver checks and dependency ordering. Installed extensions are stored by the site, served from Cache Storage by a small service worker (with a blob URL fallback where no service worker is available), and loaded after the shell draws with X0 recovery guarding every failure.

This slice is not for the Add and Manage extension screens (X2), the `syntax` CLI tool (X3), course schemas or worked-out lesson pieces (X4), Studio (X5), or MCP tools (X6).

## Files added

| File | Why it exists |
|---|---|
| `public/ext-sw.js` | Small service worker (~45 lines) that serves unpacked `.syntax` files from Cache Storage (`syntax-ext-v1`) under `<scope>/ext/<id>/<version>/` with MIME types and byte-range (`206`) support. Caches nothing else. |
| `src/site/ext/shared/react.ts` | ESM re-export wrapper for CommonJS `react` exposed via the static import map so extensions share the host's single React instance. |
| `src/site/ext/shared/react-jsx-runtime.ts` | ESM re-export wrapper for `react/jsx-runtime` exposed via the static import map. |
| `src/site/ext/shared/react-dom.ts` | ESM re-export wrapper for `react-dom` exposed via the static import map. |
| `src/site/ext/shared/kit-v1.ts` | Versioned `@syntax/kit/v1` entry exposed via the static import map. Re-exports the X0 public API from `src/site/slots/index.ts` plus `defineExtension` and X1 extension types. |
| `src/site/ext/semver.ts` | Tiny zero-dependency semver parser, comparator, range matcher (`^`, `~`, `>=`, `<=`, `>`, `<`, `=`, `*`/`x`, space AND, `||` OR), and requirement specifier parser (`<id>@<range>`, `<id>/<name>`). |
| `src/site/ext/dependencies.ts` | Dependency graph resolver and topological sorter. Detects missing requirements, version mismatches, cycles, and transitive failures, returning deterministic load order plus clear user messages, next steps, and structured log payloads. |
| `src/site/ext/registry.ts` | `defineExtension(...)`, runtime `provide('<id>/<name>', value)` and `require('<id>@^1' | '<id>/<name>')` registry, scoped `ExtensionKit` factory, and extension setup/teardown lifecycle wired into X0 recovery. |
| `src/site/ext/packageStore.ts` | Unpacks `.syntax` zip files with `fflate`, validates `extension.json`, stores files in Cache Storage and registers `ext-sw.js` (or falls back to IndexedDB / memory + blob URLs when service workers are unavailable), and persists installed extension records in `localStorage`. |
| `src/site/ext/loader.ts` | Loads extensions from URLs or installed `.syntax` packages, resolves dependencies, injects/removes extension stylesheets, executes `import(url)` and `setup(kit)` with X0 boot-mark protection, and runs startup loading after the shell draws. |
| `src/site/ext/demoLoader.ts` | Dev, Beta, and local-only `?ext=...` demo trigger (`examples`, `missing`, `broken`) that installs and loads the built example `.syntax` files until the Add screen arrives in X2. Kept out of Stable builds via lazy dynamic import. |
| `src/site/ext/index.ts` | Internal barrel re-exporting X1 loader, registry, package store, semver, and dependency utilities. |
| `examples/extensions/example.shapes/` | Separate example extension providing `example.shapes/palette` (a set of geometric shapes and metadata). |
| `examples/extensions/example.gallery/` | Separate example extension requiring `example.shapes@^1`, calling `kit.require('example.shapes@^1')`, and adding a Home island (`home.islands@1`) using `@syntax/kit/v1` host pieces. |
| `examples/extensions/example.broken/` | Separate broken example extension that throws during `setup(kit)` to prove X0 recovery isolates failures and keeps the site working. |
| `scripts/build-example-extensions.mjs` | Tiny Vite build and `fflate` zip script that compiles each folder in `examples/extensions/` with `react`, `react/jsx-runtime`, `react-dom`, and `@syntax/kit/v1` left external, writes `extension.json`, and outputs `.syntax` packages to `examples/extensions/dist/` and `public/examples/extensions/`. |
| `src/site/__tests__/extensions-x1.test.tsx` | Vitest suite covering semver checks, dependency ordering, cycles, missing and mismatched requirements, `provide` and `require`, `.syntax` zip unpacking with blob fallback, and Dev/Beta/local demo gating. |
| `scripts/verify-site-x1.mjs` | Playwright verification script in Chromium and Firefox testing `.syntax` loading, gallery island rendering, broken third example isolation, missing-requirement messaging, and saving 1440x900 and 390x844 screenshots. |

## Files modified

| File | Why |
|---|---|
| `package.json` | Add `fflate` dependency and `build:examples` / `verify:x1` scripts. |
| `vite.config.ts` | Add `sharedImportMap()` plugin that builds `react`, `react/jsx-runtime`, `react-dom`, and `@syntax/kit/v1` as entry chunks and injects one static `<script type="importmap">` at the top of `index.html` (both in `vite build` and `vite dev`). |
| `src/site/slots/registry.ts` | Add `reportModFault(...)` / `reportModLoadError(...)` helper so X1 load, setup, and dependency errors surface in X0's `ModStatusBar` with clear messages, next steps, and structured logs, and turn off failing extensions through X0's recovery. |
| `src/site/slots/Part.tsx` | Render optional `nextStep` text on `ModStatusBar` fault notices and show `"Dismiss"` for non-recoverable dependency/load faults. |
| `src/site/SiteApp.tsx` | Start `bootInstalledExtensions()` after the shell draws (inside `useEffect`, deferred so startup never blocks) and lazy-load `demoLoader.ts` only when `channel !== 'stable'` and `?ext=` is present. |

## Public API

### Static import map (`vite.config.ts` + `src/site/ext/shared/`)

Injected once into `<head>` before any module script:

- `"react"` -> shared React ESM wrapper
- `"react/jsx-runtime"` -> shared React JSX runtime wrapper
- `"react-dom"` -> shared ReactDOM ESM wrapper
- `"@syntax/kit/v1"` -> X0 public API (`src/site/slots/index.ts`) + `defineExtension` + X1 extension types

Import map entries are never added or mutated after startup.

### Extension authoring (`@syntax/kit/v1` / `src/site/ext/registry.ts`)

```ts
export type ExtensionDependencyMap = Record<string, string>

export interface ExtensionKit {
  readonly id: string
  readonly name: string
  readonly version: string
  registerMod(def: ModDefinition): () => void
  provide<T>(name: string, value: T): void
  require<T = Record<string, unknown>>(spec: string): T
  optional<T = Record<string, unknown>>(spec: string): T | undefined
}

export interface ExtensionDefinition {
  id: string
  name: string
  version: string
  requires?: ExtensionDependencyMap
  recommends?: ExtensionDependencyMap
  setup(kit: ExtensionKit): void | (() => void) | Promise<void | (() => void)>
}

export function defineExtension(def: ExtensionDefinition): ExtensionDefinition
```

### Semver (`src/site/ext/semver.ts`)

- `parseSemver(input: string): Semver | null`
- `compareSemver(a: Semver, b: Semver): -1 | 0 | 1`
- `satisfiesRange(version: string, range: string): boolean`
- `parseRequirementSpec(spec: string): { id: string; thing?: string; range?: string } | null`

### Dependency resolution (`src/site/ext/dependencies.ts`)

- `resolveExtensionDependencies(items: readonly ExtensionDescriptor[]): DependencyResolution`
  - Returns `{ order: ExtensionDescriptor[], issues: DependencyIssue[] }`
  - `DependencyIssue` carries `{ extensionId, extensionName, version, kind: 'missing' | 'mismatch' | 'cycle' | 'dependency-failed', message, nextStep, cause, requiredId?, requiredRange?, installedVersion?, cycle? }`

### Package store and loader (`src/site/ext/packageStore.ts`, `src/site/ext/loader.ts`)

- `installSyntaxPackage(bytes: Uint8Array | ArrayBuffer, opts?: { replace?: boolean }): Promise<InstalledExtensionRecord>`
- `installExtensionFromUrl(url: string): Promise<InstalledExtensionRecord>`
- `listInstalledExtensions(): InstalledExtensionRecord[]`
- `setInstalledExtensionEnabled(id: string, enabled: boolean): void`
- `removeInstalledExtension(id: string): Promise<void>`
- `loadExtensionByUrl(url: string): Promise<LoadedExtensionHandle>`
- `bootInstalledExtensions(): Promise<BootExtensionsResult>`
- `unloadAllExtensions(): void`

## Key rules and edge cases

1. **Single static import map**: Written at build time (and dev serve time) into `<head>` before any module script. Never mutated after startup, matching Firefox 159+ behavior proven in C6.
2. **Scoped capability names**: `kit.provide('<id>/<name>', value)` rejects any key that does not start with `${ext.id}/` or has an empty `<name>`, preventing collisions between extensions.
3. **Dual `kit.require` forms**:
   - `kit.require('example.shapes@^1')` verifies `example.shapes` is active and satisfies `^1`, returning a frozen object mapping each `<thing>` name provided by `example.shapes` to its value.
   - `kit.require('example.shapes/palette')` (or `example.shapes/palette@^1`) verifies the provider is active (and matches the optional range) and returns the exact provided value.
   - Both throw a clear error naming the caller, target, and next step if missing or mismatched.
4. **Dependency resolution before execution**:
   - Missing requirements, version mismatches, and cycles are caught before any affected extension's code runs.
   - Every failure emits a structured log (`scope: 'extensions'`) naming `extensionId`, `version`, `step`, `cause`, and `nextStep`, and surfaces a calm on-screen notice in `ModStatusBar`.
   - `recommends` affects load order when present and compatible, but never blocks loading when absent.
5. **Service worker + Cache Storage with blob fallback**:
   - In secure contexts (`https:` or `localhost` / `127.0.0.1`), `installSyntaxPackage` writes every unzipped file to Cache Storage under `<base>/ext/<id>/<version>/<path>` and ensures `ext-sw.js` controls the page (with the C6 `SYNTAX_EXT_CLAIM` handshake for first visit and hard reload).
   - Where `navigator.serviceWorker` or `caches` is unavailable (such as plain HTTP preview hosts), files are stored in IndexedDB (or in-memory fallback) and the entry script is loaded through a `blob:` URL whose bare imports still resolve through the static import map.
6. **Non-blocking startup and X0 recovery**:
   - `bootInstalledExtensions()` runs after the shell mounts and skips all extensions when safe mode is active.
   - If an extension fails to fetch, fails to import, exports an invalid shape, or throws in `setup(kit)`, any partial mods, provides, and stylesheets are cleaned up, the extension is disabled through X0's recovery, and remaining independent extensions still load.
7. **Stable isolation for demo hook**:
   - `?ext=examples` (and `?ext=missing`, `?ext=broken`) only activates when `channel !== 'stable'` and is lazy-loaded via dynamic `import()`.

## Dependencies

- **Depends on**: `fflate` (zip unpacking in browser and zip packing in build script), `src/site/slots/` (X0 parts, slots, recovery, `ModStatusBar`), `src/site/log.ts`, `src/site/channel.ts`.
- **May depend on this**: Future X2 Add and Manage screens, X3 CLI pack/dev, X4 courses and official mods (`syntax.math`).

## Alternatives considered

1. **Dynamic import maps or `es-module-shims` for extension-to-extension dependencies**: Rejected. C6 proved Firefox refuses import maps added after startup, and `es-module-shims` adds 82 kB and rewrites every module into blobs. A runtime `provide`/`require` registry works natively in every browser with zero rewriting.
2. **Module Federation**: Rejected. C6 measured 117 kB host overhead and 254 kB extensions against 2.8 kB with a static import map and plain ES modules.
3. **Importing `semver` npm package**: Rejected for this slice. A focused ~90-line semver module handles all standard ranges (`^`, `~`, comparators, wildcards, `||`, prereleases) with zero extra bundle weight and full unit test coverage.

## Tests

1. **Vitest (`src/site/__tests__/extensions-x1.test.tsx`)**: Semver parsing and range matching, topological dependency ordering, cycle detection, missing and mismatched requirement messages + next steps + structured logs, `provide` / `require` (both `<id>@^1` and `<id>/<name>` forms plus prefix checks), `.syntax` zip installation and blob fallback loading, setup error recovery, and Dev/Beta/local gating for `?ext=...`.
2. **Playwright in Chromium and Firefox (`scripts/verify-site-x1.mjs`)**: Loading `example.shapes.syntax` and `example.gallery.syntax`, verifying the Shapes Gallery island renders on Home using shared data from `example.shapes`, verifying reload persistence, verifying a broken third example leaves the site working with an on-screen notice and log, verifying the missing-requirement message and next step, and capturing 1440x900 and 390x844 screenshots.
