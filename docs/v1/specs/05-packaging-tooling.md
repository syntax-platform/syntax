> Detailed design spec. Where this file and docs/v1/DECISIONS.md differ, DECISIONS.md wins.
>
> Numeric diagnostics are being mapped to the readable catalogue in DECISIONS #13. Readable names without an existing catalogue entry are provisional.

# 05. Packaging, distribution and authoring tools

Design lead: packaging, distribution and authoring tools subregion of Syntax Extensions V1.

Scope: the package file and manifest, how people install and update extensions without GitHub, the authoring CLI (`npm create syntax@latest` and the `syntax` command), project layout and naming, and developer experience (types, errors, docs, Storybook, the future MCP).

Ranking used for every trade-off: functionality, then reliability, then simplicity, then extensibility.

---

## 0. Summary of decisions

| Topic | Decision |
|---|---|
| Package file | Keep **`.syntax`**: a deterministic ZIP. File name `<publisher>.<name>-<version>.syntax`. |
| Manifest | **`syntax.json`**, the same file in the project root and the package root, copied byte for byte. No build-computed fields. |
| Id | **`publisher.name`**, exactly two lowercase segments, like VS Code. `syntax` is reserved for official extensions. |
| Code and styles | Fixed names, no manifest fields: **`main.js`** (ES module entry), optional **`styles.css`**, chunks in `chunks/`, hashed assets in `assets/`, everything in `public/` copied verbatim to the package root. |
| Relations | `requires`, `recommends`, `breaks` (id to semver range), `embeds` (folders inside the package holding other extensions). |
| Host libraries | Not declared per library. One `syntax` range covers every host-provided module. `syntax check` refuses a range older than the API types you compiled against. |
| Listing | Hub listing (long description, screenshots, tags) lives in `README.md`, `CHANGELOG.md` and `listing/`. Never inside the download. |
| Size | No size or file caps. Media is stored uncompressed in the ZIP so the host can keep it as Blob slices without copying. |
| Install | One **Add** dialog plus a drop target on every page: drop a file, choose a file, paste a link, or open from the Hub. Deep links `#/install?url=` and `#/install?id=`. |
| Updates | Hub and link installs auto-update to the newest compatible version during alpha; file installs never auto-update. Uninstall keeps data. |
| Setup | **`npm create syntax@latest`** (package `create-syntax`) asks what you are making and sets everything up. |
| CLI | Binary **`syntax`** from `@syntax/cli`: `dev`, `add`, `check`, `test`, `inspect`, `build`, `preview`, `publish`, `upgrade`, `info`, `login`, `logout`. Every command has `--json`, never prompts when not interactive, and uses stable readable diagnostic codes. |
| Local host | The CLI serves a real local copy of Syntax (`@syntax/app`) on `http://localhost:5191`, so dev, test and inspect need no hosted site, no loopback permission prompt and no network. |
| Live reload | Incremental rebuild, then the host reactivates the extension and reopens the same lesson page. CSS changes hot swap without reactivation. |
| Layout | Lessons in `src/lessons/<lesson-id>.ts`, order defined in `src/course.ts`; blocks in `src/blocks/<block-id>/`; screens in `src/screens/`; media in `public/`. No numeric file prefixes. |
| Agents | `AGENTS.md` in every new project; the MCP server calls the same functions as the CLI (`@syntax/cli/api`) and returns the same JSON. |

---

## 1. What exists today and what we keep

Read-only investigation of the v3 tooling (`syntax-sdks`, commit `ec82f2a`) and the core loader (`syntax/src/extensions/mods`).

What works and stays (moved, not rewritten):

- `.syntax` as a ZIP with a manifest at the root and an ES module entry (`packages/sdk/src/bundle.ts`, `packages/cli/src/archive.ts`).
- Host modules externalized at build and provided at runtime (`HOST_MODULES` in `packages/sdk/src/bundle.ts:4`, `external` in `packages/vite-plugin/src/index.ts`).
- The import check that every bare import is a host module and every relative import exists (`archive.ts:56-75`). This becomes diagnostics `CODE_IMPORT_UNKNOWN` and `PKG_RELATIVE_IMPORT_MISSING`.
- The dev server shape: build in watch mode, keep the last three revisions, serve each at `/r/<revision>/`, push `build` and `build-error` events over Server-Sent Events, keep the last good build when a build fails (`packages/cli/src/dev.ts`).
- Programmatic API next to the CLI (`packages/cli/src/api.ts`), which is exactly what the MCP needs.

What fails and is fixed here:

| Problem in v3 | Evidence | Fix in this design |
|---|---|---|
| Archives are not reproducible across time zones | `archive.ts:87` uses `new Date('2000-01-01T12:00:00')`, which is local time | Fixed DOS timestamp 1980-01-01 00:00 and a full determinism spec (section 3.6) |
| The whole package is inflated in memory on install | `src/extensions/mods/package.ts:31` calls `unzipSync` on the full buffer | Central-directory reader over `Blob.slice` with native `DecompressionStream`; media stored, not deflated (section 3.5) |
| Two manifests with different names and contents | Source `syntax.mod.json` (`vite-plugin/src/index.ts:6`) versus package `manifest.json`, with `entry` and `styles` filled in by the build | One `syntax.json`, identical in source and package |
| `kind` silently defaults to `tool` | `sdk/src/manifest.ts:113` | `kind` is required |
| Only `^x.y.z` or exact API ranges | `API_RANGE_RE`, `manifest.ts:41` | Full npm semver ranges through the `semver` package |
| `requires` has no versions; no `breaks`; no embedding | `manifest.ts:24-25` | `requires`, `recommends`, `breaks` with ranges; `embeds` |
| Path length capped at 240 characters | `package.ts:14`, `archive.ts:13` | Portable character rules and case-collision checks instead of a length cap |
| Setup is `syntax create <dir>` from a globally installed GitHub tarball | `cli/src/cli.ts:7`, `create.ts:6`, `docs/extensions/V3-AUTHORING.md:10` | `npm create syntax@latest`, packages on the npm registry |
| No `test`, no `add`, no `--json`, no error codes | `cli/src/cli.ts` (four commands, plain `Error` messages) | Full command set, JSON envelope, stable codes |
| Course projects carry a Vite config and path hacks | v3 course `vite.config.ts` sets `publicDir: '../video-walkthroughs/assets'` | The CLI owns the build config; media goes in `public/` |
| Dev needs the hosted site to reach loopback, with browser permission prompts | `V3-AUTHORING.md` "When Chromium asks for loopback network access..." | Local Syntax host served by the CLI on the same origin as the dev build |

---

## 2. Names: packages, binary, files

| Thing | Name | Why |
|---|---|---|
| Scaffolder | `create-syntax` (run as `npm create syntax@latest`) | npm maps `npm create <x>` to the `create-<x>` package. Same pattern as `create-vite`, `create-astro`. |
| CLI package and binary | `@syntax/cli`, binary `syntax` | Short, obvious, matches `astro`, `ray`, `sv`. |
| API types and runtime binding | `@syntax/api` (renames `@syntax/api`) | Says what it is, like Raycast's `@raycast/api`. The API design lead owns its contents; this name is my recommendation. |
| Local Syntax host | `@syntax/app` | The static production build of Syntax in local mode (no Clerk, dev panel on). A dependency of `@syntax/cli`. |
| Test helpers | `@syntax/cli/test` | Playwright fixtures for flow tests. A subpath, not another package, so the test helpers can never drift from the CLI version. |
| Vite plugin | Folded into `@syntax/cli` | Authors no longer write a Vite config. |
| Manifest | `syntax.json` | Distinctive (cannot collide with a web app `manifest.json`), findable, self-describing like `fabric.mod.json` and `h5p.json`. |
| Package file | `.syntax` | Already in use, short, recognizable. |

Rejected:

- **`.zip` extension.** Windows opens it as a folder on double-click and people unzip it before uploading.
- **`.sx` or `.syntaxpack`.** Cryptic or long; `.syntax` already exists in docs and the Hub.
- **Keeping `manifest.json`.** Collides with PWA manifests in `public/`, and it is the name of the old v2 and v3 manifests, so old and new packages would look the same. A new file name makes old packages detectable at a glance (`PKG_LEGACY_FORMAT`).
- **Keeping `@syntax/api`.** "SDK" usually means everything; the package is specifically the host API.

**Prerequisite (owner question 1):** `create-syntax` and the `@syntax` npm scope must be claimed on the npm registry. Today packages ship as GitHub release tarballs (`create.ts:6`), which cannot support `npm create syntax@latest`. I did not check availability. Fallback names if taken: scope `@syntax-platform`, scaffolder `create-syntax-app` (`npm create syntax-app@latest`).

---

## 3. The package

### 3.1 Package layout

A `.syntax` file is a ZIP whose root is the extension:

```
syntax.analytic-geometry-1.0.0.syntax
├─ syntax.json                 manifest (always the first entry)
├─ main.js                     ES module entry, default export from defineExtension()
├─ main.js.map                 source map (kept, so crash reports point at real source lines)
├─ styles.css                  optional, the extension's styles (scoped by the runtime)
├─ styles.css.map
├─ chunks/
│  └─ ScratchWorkspace-D7VQYswo.js
├─ assets/                     files imported from code, content-hashed by the build
│  └─ cover-art-qFdjvnjr.png
├─ icon.svg                    from public/, referenced by syntax.json
├─ cover.png                   from public/, referenced by syntax.json
├─ walkthroughs/               from public/, copied verbatim (large media)
│  └─ l1-p3-worked/light/algebra.mp4
└─ extensions/                 embedded extensions, one folder each
   └─ geo-lab/
      ├─ syntax.json
      ├─ main.js
      └─ styles.css
```

Reserved package paths: `syntax.json`, `main.js`, `main.js.map`, `styles.css`, `styles.css.map`, `chunks/`, `assets/`, `extensions/`. A file in `public/` that would land on a reserved path is error `FILE_RESERVED_PACKAGE_PATH`.

Why fixed names instead of `entry` and `styles` fields: Obsidian proves fixed names (`main.js`, `styles.css`) are enough for thousands of plugins, they remove a class of manifest errors, and a hand-written package (no build tool) is still possible. Rejected: configurable `entry` and `styles` (v3), and H5P-style `preloadedJs` and `preloadedCss` lists, because ES module imports already describe what loads.

Why one stylesheet: Vite's per-chunk CSS needs a runtime preload helper that must resolve asset URLs inside the host; v3 already chose `cssCodeSplit: false` (`vite-plugin/src/index.ts:35`). One file is reliable and the 3,578-line original course stylesheet (`syntax-baseline/src/mpm2d/mpm2dBrilliant.css`) loads fine as one file.

### 3.2 Manifest schema (TypeScript)

The schema is written once in zod inside `@syntax/api` (the host and the CLI parse with the same code), and the JSON Schema is generated from it for editor autocomplete.

```ts
/** "publisher.name". Each segment: a lowercase letter, then lowercase letters, digits or single hyphens. */
export type ExtensionId = `${string}.${string}`

/** An npm semver range, for example "^1.2.0", "~1.2.3", ">=1.0.0 <3.0.0", "*". */
export type VersionRange = string

export interface SyntaxManifest {
  /** Editor autocomplete. Defaults to the schema shipped with @syntax/cli. Ignored by the host. */
  $schema?: string

  /** Format of this file. This design defines 1. */
  manifestVersion: 1

  /** Globally unique, permanent. Progress and settings are keyed by it. */
  id: ExtensionId

  /** Display name on cards, in Library and in the install dialog. */
  name: string

  /** Semver 2.0.0 version of this release. */
  version: string

  /** "course" appears in Library; "tool" appears in the Extensions manager. Both can contribute anything. */
  kind: 'course' | 'tool'

  /** Range of Syntax API versions this extension works with. One range covers every host module. */
  syntax: VersionRange

  /** One plain sentence, shown on cards and in the install dialog. */
  description: string

  /** Who made it. */
  author: string | { name: string; url?: string }

  /** Package path of a square icon (SVG, PNG or WebP). */
  icon?: string

  /** Package path of the illustrated Library card image for courses (PNG, SVG or WebP). */
  cover?: string

  /** Main language of the content, BCP 47 (for example "en-CA"). */
  language?: string

  /** SPDX license identifier, for example "MIT" or "CC-BY-4.0". */
  license?: string

  homepage?: string
  repository?: string

  /** Must be installed and active. The installer fetches missing ones from the Hub. */
  requires?: Record<ExtensionId, VersionRange>

  /** Shown on the course details page with an Install button. Never installed automatically. */
  recommends?: Record<ExtensionId, VersionRange>

  /** Known incompatible. The host never activates both and names the pair. */
  breaks?: Record<ExtensionId, VersionRange>

  /** Package folders holding embedded extensions, each with its own syntax.json. Each is implicitly required. */
  embeds?: string[]

  /** Free-form metadata for other extensions to read, keyed by the reader's extension id (Fabric's "custom"). */
  custom?: Record<ExtensionId, unknown>
}
```

Field rules enforced by `syntax check` and by the host (same parser):

| Field | Rule | Code |
|---|---|---|
| `manifestVersion` | Must be `1` | `MANIFEST_VERSION_INVALID` |
| `id` | `^[a-z][a-z0-9]*(-[a-z0-9]+)*\.[a-z][a-z0-9]*(-[a-z0-9]+)*$`, each segment 2 to 40 characters | `MANIFEST_ID_INVALID` |
| `id` publisher | `syntax` only for official extensions; `local` cannot be published | `MANIFEST_PUBLISHER_LOCAL`, `PUBLISH_PUBLISHER_RESERVED` |
| `name` | Non-empty after trimming. Warning above 40 characters because cards truncate. Not an error. | `MANIFEST_NAME_EMPTY`, `MANIFEST_NAME_LONG` (warning) |
| `version` | Valid semver | `MANIFEST_VERSION_NOT_SEMVER` |
| `kind` | Required, `course` or `tool` | `MANIFEST_KIND_INVALID` |
| `syntax` | Valid range; must include the API version of the installed `@syntax/api` types | `MANIFEST_SYNTAX_RANGE_INVALID`, `MANIFEST_SYNTAX_RANGE_TOO_LOW` |
| `description` | Non-empty. Warning above 160 characters. | `MANIFEST_DESCRIPTION_EMPTY`, `MANIFEST_DESCRIPTION_LONG` (warning) |
| `icon`, `cover`, `embeds[]` | Package paths that exist in the build | `MANIFEST_PATH_MISSING` |
| `requires`, `recommends`, `breaks` | Valid ids and ranges; the same id cannot appear in `requires` and `breaks` | `MANIFEST_RELATION_INVALID`, `MANIFEST_RELATION_CONFLICT` |
| Unknown top-level key | Error, with a "did you mean" hint, because typos (`require`) would silently drop a dependency | `MANIFEST_KEY_UNKNOWN` |

The `MANIFEST_SYNTAX_RANGE_TOO_LOW` rule copies a proven check: VS Code's `vsce` refuses to package when `@types/vscode` is newer than `engines.vscode`. If you compile against `@syntax/api` 1.4 but declare `^1.2.0`, students on Syntax 1.2 would hit missing APIs; `syntax check --fix` raises the range to `^1.4.0`.

Reserved for other subregions: if the runtime design adds lazy activation or static contribution points, they get new optional top-level keys (`activation`, `contributes`) under `manifestVersion: 1`. Hosts reject unknown keys only in `syntax check`; the host itself ignores unknown keys with a console warning, so an older Syntax can still load a newer manifest that only adds optional fields.

### 3.3 Example `syntax.json`

The generic starter after `npm create syntax@latest`:

```json
{
  "$schema": "./node_modules/@syntax/cli/schema/syntax.json",
  "manifestVersion": 1,
  "id": "example.intro-to-chemistry",
  "name": "Intro to Chemistry",
  "version": "0.1.0",
  "kind": "course",
  "syntax": "^1.0.0",
  "description": "Atoms, bonds, and reactions with interactive models and worked examples.",
  "author": "example",
  "icon": "icon.svg",
  "cover": "cover.png",
  "language": "en"
}
```

The official MPM2D course rebuilt for V1 (relations illustrative; `example.graphing-calculator` is fictional):

```json
{
  "$schema": "./node_modules/@syntax/cli/schema/syntax.json",
  "manifestVersion": 1,
  "id": "syntax.analytic-geometry",
  "name": "Analytic Geometry",
  "version": "1.0.0",
  "kind": "course",
  "syntax": "^1.0.0",
  "description": "Slopes, midpoints, circles, and proofs with interactive graphs and worked examples.",
  "author": { "name": "Syntax", "url": "https://github.com/syntax-platform" },
  "license": "MIT",
  "icon": "icon.svg",
  "cover": "cover.png",
  "language": "en-CA",
  "repository": "https://github.com/syntax-platform/syntax-official-extensions",
  "recommends": { "example.graphing-calculator": "^2.0.0" },
  "embeds": ["extensions/geo-lab"]
}
```

`extensions/geo-lab/syntax.json` inside it is a normal tool manifest (`"id": "syntax.geo-lab"`, `"kind": "tool"`).

### 3.4 Host libraries, `requires` and embedded extensions

- **Host libraries** (`react`, `@syntax/api`, `@syntax/ui`, `@syntax/ui/math`, `@syntax/draw`, `@syntax/blocks` and whatever the API lead finalizes) are npm dependencies for types and Storybook only. The build externalizes them; the host provides the live copy, so every course gets the newest button styles. They are covered by `syntax`, not listed in `requires`. Rejected: per-library ranges (`"host": { "@syntax/ui": "^1.3" }`). During alpha the libraries release together; one number is simpler and the host only has one version of each anyway.
- **`requires`** is for other extensions (things with their own `syntax.json`). When a student installs a course whose requirement is missing, the dialog says "Also installs: Periodic Table 1.2.0 (needed by this course)" and installs both from the Hub. If the requirement is not on the Hub, the course installs but stays off with "Needs example.periodic-table 1.x, which is not installed or on the Community Hub."
- **`embeds`** follows Fabric's Jar-in-Jar idea, adapted. An embedded extension ships inside the course, is a real extension with its own id and version, and is installed as its own record marked "Included with Analytic Geometry". Version resolution: if the same id is also installed on its own, or embedded by another course, the host activates the newest version that satisfies every installed dependent; ties prefer the standalone install. Uninstalling the course removes its embedded extensions unless something else still needs them or the student installed them separately.
  - Rejected: nested `.syntax` files inside the package. Double compression, harder to inspect, and the host would need recursive extraction. Folders are simpler.
  - Rejected: embedding by Hub reference fetched at build time. The owner wants required pieces to ship with the course, explicitly, in code.
- **Cross-extension imports** (a course calling a tool's API directly) belong to the API design. Packaging reserves nothing beyond the ids in `requires`.

### 3.5 Assets and large media

Two places, one rule each:

1. **Imported from code** (`import diagram from './assets/diagram.png'`): the build hashes it into `assets/`. A missing file is a build error, so prefer this for anything code references.
2. **`public/`**: copied verbatim to the package root. Use it for large media, files picked by computed paths (light and dark video variants), and `icon` and `cover`. Code gets URLs with the runtime's asset resolver (today `ctx.assetUrl('walkthroughs/l1-p3-worked/light/algebra.mp4')`). `syntax check` statically finds literal arguments to the asset resolver and reports missing files (`FILE_ASSET_MISSING`).

No size or count caps. To make large packages reliable instead of capped:

- **Media is stored, not deflated.** Files with extensions `mp4 webm mov mp3 m4a ogg wav png jpg jpeg webp avif gif woff2 zip wasm` use ZIP method 0 (store). Deflating video wastes time and gains nothing.
- **The host reads the ZIP from its central directory over `Blob.slice`**, inflating deflated entries with the native `DecompressionStream('deflate-raw')` one at a time. A stored entry becomes a `Blob` slice with no copy, which goes straight into IndexedDB. Memory use stays near the size of the largest text file instead of twice the package size (today's `unzipSync` path, `package.ts:31`). This is about 150 lines in core and replaces `fflate` on the install path.
- **The host calls `navigator.storage.persist()`** on the first install so the browser does not evict installed courses.
- **ZIP64**: the v3 writer (`fflate`) does not write ZIP64 as far as I know (unverified), which limits one package to 4 GiB. That is a format limit, not a policy. If a real course needs more, the writer switches to a ZIP64-capable library; the host reader handles ZIP64 from the start because it is a few extra lines.

Path rules (portable, not length caps):

- Segments use `A-Z a-z 0-9 . _ -`; no spaces, no `..`, no backslashes (`FILE_PUBLIC_PATH`). `syntax check --fix` renames `public/` files to kebab-case and updates literal references it can find.
- Two paths that differ only by case are an error (`FILE_CASE_COLLISION`), because Windows and macOS would merge them.
- OS junk (`.DS_Store`, `Thumbs.db`, `desktop.ini`, `*.tmp`) is never packaged.

### 3.6 Determinism

`syntax build` run twice on the same source and lockfile, on Windows or Linux, produces byte-identical `.syntax` files. Rules:

1. Entries: `syntax.json` first (so a streaming reader can show the install dialog early), then all other files sorted by UTF-8 byte order of the path.
2. Every entry: DOS time 1980-01-01 00:00:00, no extra fields, no comments, external attributes 0, UTF-8 flag set, forward slashes, no directory entries.
3. Compression: deflate level 6 for text, store for media (list above). The ZIP writer version is pinned by `@syntax/cli`.
4. Source maps use relative paths (Rollup's default) and include `sourcesContent`.
5. The starter ships `.gitattributes` with `* text=auto eol=lf`, so a Windows checkout does not change string literals in the output.
6. No timestamps, machine names or absolute paths anywhere in the output (`PKG_ABSOLUTE_PATH` if the build finds the project path in any output file).

### 3.7 Integrity and identity

- **Revision id** = SHA-256 of the `.syntax` file, computed by the host on install. Reinstalling the same file is a no-op; this replaces today's random revision strings.
- **Hub installs** verify the download against the catalog's `sha256` and `size`. A mismatch means a truncated or wrong file (`DOWNLOAD_INCOMPLETE` in the install dialog: "The download was incomplete or changed. Try again."). This is reliability, not security.
- **Link and file installs** store the computed hash and show it under "Details" so a teacher can confirm two students have the same build.
- No per-file hash list inside the package (YAGNI; the whole-file hash covers corruption on download, and IndexedDB is trusted storage).

### 3.8 Old packages

The host recognizes a v2 or v3 package by a root `manifest.json` without `syntax.json` and shows `PKG_LEGACY_FORMAT`: "This file was made for an earlier version of the Syntax extension system and cannot be installed. Ask the author for a new version." No compatibility layer (the brief treats earlier attempts as research).

---

## 4. Install, update and uninstall

### 4.1 One entry point

The brief calls the current split ("two different Install from URL forms and a local-development form") a mess. The new UI has exactly one way in, reachable three ways:

1. **Add button** in the single extensions manager and in Library. Opens the Add dialog.
2. **Drop anywhere.** Dragging a `.syntax` file over any Syntax page shows a full-window overlay: "Drop to add to Syntax". Dropping opens the same dialog with the file loaded.
3. **Deep links.** `https://<syntax>/#/install?url=<encoded https URL>` and `#/install?id=<extension id>` open the dialog pre-filled. The Hub site's Install buttons use the `id` form; teachers can share a `url` link in a class chat.

The Add dialog:

```
Add a course or tool

  ┌──────────────────────────────────────────┐
  │   Drop a .syntax file here               │
  │   or  [Choose file]                      │
  └──────────────────────────────────────────┘

  Or paste a link   [ https://...                     ] [Next]

  Looking for something new? Browse the Community Hub
```

The local development connection is not in this dialog. It appears only when Syntax is opened by `syntax dev` (section 6.3) or under Settings, Developer, which students never need.

### 4.2 Review step

After the file is read (manifest first, before the whole package is processed), the dialog shows:

```
[icon]  Analytic Geometry                       Course · 1.0.0
        by Syntax · syntax.analytic-geometry
        Slopes, midpoints, circles, and proofs with interactive graphs.

        Included      Geo Lab 0.4.0
        Also installs Periodic Table 1.2.0 from the Community Hub
        Recommended   Graphing Calculator (you can add it later)
        Source        A file on this device · 12.4 MB
        Works with this version of Syntax

                                         [Cancel]  [Install]
```

States the review step must handle, each with plain copy:

| Situation | Copy | Button |
|---|---|---|
| Already installed, same version | "Already installed. Reinstall to repair it." | Reinstall |
| Newer version | "Updates 1.0.0 to 1.1.0. Your progress stays." | Update |
| Older version | "This is older than the installed 1.1.0. Your progress stays, but older versions may not understand it." | Install older version |
| Needs a newer Syntax | "Needs a newer version of Syntax (API 1.4). It will turn on when Syntax updates." | Install anyway |
| Made for an older API major | "Made for an older version of Syntax. It stays off until the author updates it." | Install anyway |
| Conflicts (`breaks`) | "Does not work together with Fancy Graphs 2.0, which is installed. Turn Fancy Graphs off to use this." | Install (stays off) |
| Requirement unavailable | "Needs example.periodic-table 1.x, which is not installed or on the Community Hub." | Install (stays off) |
| Old package | `PKG_LEGACY_FORMAT` text from section 3.8 | none |
| Not a ZIP or no manifest | "This is not a Syntax extension file." | none |

No security warning. The owner rejects security theater; the dialog shows the source so people know where it came from.

### 4.3 Link installs and hosting

- The link must be HTTPS (or `http://localhost` and `http://127.0.0.1` for local testing, as today in `package.ts`) and the host must allow cross-origin requests. GitHub Pages does; Google Drive and Dropbox do not, and GitHub release asset downloads redirect without CORS headers as far as I know (unverified). The dialog explains a CORS failure: "Syntax could not download this file from example.org because that site does not allow it. Download the file and drop it here instead." (`DOWNLOAD_CORS`).
- The Hub hosts packages for authors so nobody has to think about this. Interim host: GitHub Pages of a Syntax repository (the v3 course already works this way: `syntax-official-extensions/downloads/analytic-geometry-mpm2d.syntax`, cited in `V3-AUTHORING.md`). GitHub limits files in a repository to 100 MB, so packages above that need a different store (owner question 2).

### 4.4 Updates

Settled: compatible updates install automatically during alpha.

| Source | Update check | Applies |
|---|---|---|
| Community Hub | On startup and every 6 hours, read `catalog.json` | Newest version whose `syntax` matches this Syntax and whose `requires` can be met without breaking another installed extension's range |
| Link | Same schedule, conditional GET on the stored URL (`If-None-Match` with the stored ETag) | If the file changed and its version is higher and compatible |
| File | Never | The details page shows "Installed from a file. Updates are off." If the same id is on the Hub with a newer version: "A newer version is on the Community Hub" with an Update button (not automatic, because a teacher's own build should not be replaced silently) |

Update procedure (atomic, reliable):

1. Download, verify size and hash (Hub), read the manifest, check compatibility.
2. Stage files under the new revision (today's `stageAssets`, `repository.ts`).
3. Swap the install record in one IndexedDB transaction (today's `putInstall` already does compare-and-swap on `revision`).
4. If the extension is not open, it reactivates now; if a course is open, the swap applies on the next navigation away from the course. Toast: "Analytic Geometry updated to 1.1.0. See what's new." linking to the `CHANGELOG.md` section from the Hub listing.
5. Keep the previous revision's files until the new one activates cleanly once. If the new revision fails to activate, the reliability subregion's auto-disable kicks in; this design asks it to roll back to the kept revision and toast "Update to 1.1.0 failed to start. Kept 1.0.3." Then old files are deleted.

The real updater (T3 Code style) comes later; this design only fixes the data needed for it (source, ETag, kept revision).

### 4.5 Uninstall and data

- Uninstall removes code and files only. Progress and settings are keyed by extension id, never by revision, so reinstalling restores them (settled decision).
- Per-course data deletion lives at the bottom of Profile (settled decision).
- Clerk syncs the installed list as `{ id, source: { type: 'hub' } | { type: 'url', url } | { type: 'file' }, enabled }`. On another device, Hub and link installs install themselves; file installs appear as "Installed on another device from a file. Drop the file here to use it on this device."

### 4.6 Community Hub catalog (schema 2)

The Hub is a static site plus `catalog.json` (as today, `syntax-community/catalog/catalog.json`, schema 1). Schema 2 lists every version so the host can choose the newest compatible one:

```json
{
  "schemaVersion": 2,
  "generatedAt": "2026-12-01T00:00:00Z",
  "extensions": [
    {
      "id": "syntax.analytic-geometry",
      "name": "Analytic Geometry",
      "kind": "course",
      "description": "Slopes, midpoints, circles, and proofs with interactive graphs and worked examples.",
      "author": "Syntax",
      "icon": "https://.../syntax.analytic-geometry/icon.svg",
      "cover": "https://.../syntax.analytic-geometry/cover.png",
      "tags": ["math", "geometry", "grade-10"],
      "listing": "https://.../syntax.analytic-geometry/listing.json",
      "outline": { "units": 4, "lessons": 18, "problems": 212 },
      "versions": [
        {
          "version": "1.0.0",
          "syntax": "^1.0.0",
          "requires": {},
          "breaks": {},
          "url": "https://.../syntax.analytic-geometry-1.0.0.syntax",
          "size": 12999999,
          "sha256": "9f2c...",
          "publishedAt": "2026-12-01T00:00:00Z"
        }
      ]
    }
  ]
}
```

`listing.json` per extension carries the long description (rendered from `README.md`), screenshots, changelog entries, links and categories. None of it is in the download.

---

## 5. Project layout and naming

### 5.1 Course project

```
intro-to-chemistry/
├─ syntax.json                    the manifest (section 3.2)
├─ package.json                   npm scripts and dependencies; no "version" (syntax.json owns it)
├─ package-lock.json
├─ tsconfig.json                  { "extends": "@syntax/cli/tsconfig.json", "include": ["src", "tests"] }
├─ AGENTS.md                      short guide for coding agents (section 8.4)
├─ README.md                      becomes the Hub long description
├─ CHANGELOG.md                   "What's new" in update toasts and on the Hub
├─ .gitignore                     node_modules/  dist/  .syntax/
├─ .gitattributes                 * text=auto eol=lf
├─ listing/                       Hub listing extras (never in the download)
│  ├─ listing.json                tagline, categories, tags, links, screenshot order
│  └─ screenshot-1.png
├─ public/                        copied verbatim to the package root
│  ├─ icon.svg
│  ├─ cover.png
│  └─ videos/
│     └─ balancing-equations.mp4
├─ src/
│  ├─ main.ts                     entry: defineExtension() registers the course and anything else
│  ├─ course.ts                   defineCourse(): units, lesson order, course-wide settings
│  ├─ styles.css                  course styles (imported by main.ts)
│  ├─ lessons/
│  │  ├─ what-is-an-atom.ts       defineLesson(): pages built from blocks
│  │  └─ balancing-equations/     a lesson that grew its own files
│  │     ├─ index.ts              defineLesson()
│  │     ├─ EquationScale.tsx
│  │     └─ scale.png
│  ├─ blocks/                     this course's own interactive blocks
│  │  └─ bond-builder/
│  │     ├─ bond-builder.block.ts defineBlock(): props schema, grading, solution, scene description
│  │     ├─ BondBuilder.tsx       the React component
│  │     ├─ BondBuilder.stories.tsx
│  │     └─ bond-builder.css
│  ├─ screens/                    full custom screens (any code)
│  │  └─ periodic-table/
│  │     └─ PeriodicTableScreen.tsx
│  ├─ assets/                     images imported from code (hashed at build)
│  └─ lib/                        shared helpers
├─ extensions/                    embedded extensions (optional), each listed in syntax.json "embeds"
│  └─ molecule-viewer/
│     ├─ syntax.json
│     └─ src/main.ts
└─ tests/                         optional flow tests (Playwright through @syntax/cli/test)
   └─ balancing-equations.test.ts
```

Generated, never committed: `dist/package/` (the unpacked package, also what `syntax dev` serves), `dist/<id>-<version>.syntax`, `.syntax/` (CLI cache: test results, screenshots, background dev state).

Rules and reasons:

- **Order lives in code, not file names.** `course.ts` imports each lesson and lists it in a unit. Rejected: numeric prefixes (`01-what-is-an-atom.ts`), which churn git history on every reorder; rejected: file-system discovery (Astro pages style), which hides structure from agents and loses TypeScript's missing-import errors. A lesson file not referenced by `course.ts` is warning `FILE_LESSON_UNUSED`.
- **A lesson is a file or a folder with the same import path.** `import whatIsAnAtom from './lessons/what-is-an-atom'` resolves `what-is-an-atom.ts` or `what-is-an-atom/index.ts`, so growing a lesson never changes `course.ts`.
- **Lessons are flat, not nested by unit.** Units are a list in `course.ts`; moving a lesson between units is a one-line edit, not a file move. Lesson ids are unique per course anyway because progress is keyed by them.
- **Block contract separate from component.** `*.block.ts` holds the schema, grading and solution and must import without a DOM, so `syntax check` can validate every lesson in Node. This mirrors Perseus splitting `perseus-core` and `perseus-score` from the renderer. The content design lead owns the contract; this is the file convention.
- **The starter has no `vite.config.ts`.** The CLI owns the build. An author who needs a Vite plugin (MDX, for example) may add `vite.config.ts`; the CLI merges it and `syntax check` errors if it overrides the externals or output names (`PKG_VITE_CONFIG_CONFLICT`).

### 5.2 Tool project

```
periodic-table/
├─ syntax.json                    "kind": "tool"
├─ package.json
├─ tsconfig.json
├─ AGENTS.md
├─ README.md
├─ CHANGELOG.md
├─ listing/
├─ public/
│  └─ icon.svg
├─ src/
│  ├─ main.ts                     defineExtension(): registers panels, screens, blocks, commands, services
│  ├─ styles.css
│  ├─ panels/                     split-view workspaces opened from the lesson top bar (like Draw)
│  │  └─ table-panel/
│  │     └─ TablePanel.tsx
│  ├─ screens/
│  ├─ blocks/                     blocks this tool offers to every course
│  │  └─ element-picker/
│  │     ├─ element-picker.block.ts
│  │     ├─ ElementPicker.tsx
│  │     └─ ElementPicker.stories.tsx
│  ├─ assets/
│  └─ lib/
└─ tests/
```

Panel, screen, block and command are the names the API design lead is expected to use for registries; the folders follow whatever that design settles.

### 5.3 Naming rules

| Item | Casing | Example | Enforced by |
|---|---|---|---|
| Extension id | `publisher.name`, lowercase kebab segments | `example.intro-to-chemistry` | `MANIFEST_ID_INVALID` |
| Lesson, unit, block, screen, panel ids | lowercase kebab-case, equal to the file or folder name | `what-is-an-atom` | `CONTENT_ID_FILE_MISMATCH` (id differs from file name) |
| Folders | lowercase kebab-case | `src/blocks/bond-builder/` | `FILE_NAME_NOT_KEBAB_CASE` (warning) |
| Non-component TypeScript files | lowercase kebab-case | `course.ts`, `what-is-an-atom.ts` | `FILE_NAME_NOT_KEBAB_CASE` (warning) |
| React component files | PascalCase, equal to the exported component | `BondBuilder.tsx` | `FILE_COMPONENT_CASE` (warning) |
| Block contract | `<block-id>.block.ts` | `bond-builder.block.ts` | discovery convention |
| Stories | `<Component>.stories.tsx` | `BondBuilder.stories.tsx` | Storybook convention |
| Tests | `<name>.test.ts` in `tests/` | `balancing-equations.test.ts` | runner glob |
| CSS | lowercase kebab-case | `bond-builder.css` | `FILE_NAME_NOT_KEBAB_CASE` (warning) |
| Media in `public/` | lowercase kebab-case, no spaces | `videos/balancing-equations.mp4` | `FILE_PUBLIC_PATH` (spaces are errors), `--fix` renames |
| Package file | `<id>-<version>.syntax` | `example.intro-to-chemistry-0.1.0.syntax` | build output, same pattern as VS Code's `publisher.name-1.0.0.vsix` |

Ids are permanent: renaming a lesson id after publishing orphans student progress. `syntax publish` compares the lesson ids against the previous Hub version and warns `PUBLISH_LESSON_IDS_REMOVED`: "These lessons were removed or renamed since 1.0.0: what-is-an-atom. Students lose progress in them. Change the title instead of the id if you only meant to rename it."

### 5.4 The generic starter (from the original MPM2D course)

The starter is the original course from commit `eb8d860` with its content stripped, not a new design. Mapping:

| Original (`syntax-baseline/src/mpm2d/`) | Starter |
|---|---|
| `pageTypes.ts` page kinds `explore`, `worked`, `choice`, `multi-choice`, `math-input`, `plan-order`, `read-plan`, `multi-step` | Blocks from the host libraries, used in `src/lessons/*.ts` (names per the content design) |
| `GeoLessonPlayer.tsx`, `mpm2dBrilliant.css` | The host lesson player and its styles (not copied into the project) |
| `components/DivergingLevelPath.tsx` | The host course path on the course home |
| `data/unit2Level1.ts` and similar | Two sample lessons in `src/lessons/` |
| `COURSE_LEVELS` | `units` in `src/course.ts` |
| Course-specific graph explorations (`explorations/`) | One example custom block in `src/blocks/` showing the full contract |

Starter content (subject-neutral, short, every core block used once):

- Unit "Getting started": lesson `welcome` (explore with a graph, worked example, choice) and lesson `practice` (multi-choice, math input, plan order, multi-step).
- Block `src/blocks/number-dial/`: a tiny custom block with schema, grading, solution, scene description, story and an example. It shows authors the escape hatch from configuring to programming.
- `tests/welcome.test.ts`: one flow test.
- `public/icon.svg` and `public/cover.png` placeholders that `syntax check` reports as info `PROJECT_PLACEHOLDER_ART` until replaced.

The blank template is the same project with one empty lesson and no custom block.

---

## 6. The CLI

### 6.1 Principles

1. **One obvious start, then a small verb set.** `npm create syntax@latest`, then `npm run dev`. Everything else is discoverable from `syntax --help` and the dev screen.
2. **Interactive for people, flags for everyone.** Every prompt has a flag. Prompts appear only when stdin and stdout are terminals and neither `--yes`, `--json` nor `CI` is set. Without a terminal, missing required values fall back to defaults or fail with `CLI_INPUT_REQUIRED` listing the flags to pass. A command never waits for input that cannot come.
3. **One JSON envelope.** With `--json`, stdout holds exactly one JSON object (or NDJSON events for `dev`), logs go to stderr.
4. **Stable diagnostic codes.** `SX` plus four digits; never reused or renumbered; each has a docs page and a fix hint.
5. **Same functions for CLI, MCP and tests.** Each command is a function in `@syntax/cli/api` returning the envelope; the binary only parses flags and prints.
6. **Windows first.** Paths with spaces (`.\course projects\`), PowerShell, `npm.cmd` and `npm.ps1` shims, Edge as the default browser. No command needs the npm `--` separator for normal use (see section 6.2).
7. **No em dashes, plain English** in all output.

Prompts use `@clack/prompts` (used by the Svelte CLI; well tested). Flags are parsed with `node:util` `parseArgs` as today.

### 6.2 Global flags and conventions

| Flag | Meaning |
|---|---|
| `--json` | Machine output (section 6.13). Implies no prompts and no color. |
| `-y`, `--yes` | Accept defaults for every prompt. |
| `-C`, `--cwd <dir>` | Run as if started in `<dir>`. |
| `--quiet` | Only errors. |
| `--verbose` | Extra detail, including timings. |
| `--no-color` | Also honored through `NO_COLOR`. |
| `-h`, `--help` | Help for the command, ending with its docs link. |
| `-v`, `--version` | CLI, `@syntax/api`, and local Syntax host versions. |

Exit codes: `0` success; `1` the command ran and found problems (check errors, test failures, build errors); `2` usage error (unknown flag, missing value, `CLI_INPUT_REQUIRED`); `3` environment problem (no browser, no network, port busy); `130` interrupted.

Project scripts written by the scaffolder:

```json
{
  "scripts": {
    "dev": "syntax dev",
    "check": "syntax check",
    "test": "syntax test",
    "build": "syntax build"
  }
}
```

There is deliberately no `publish` script: npm runs a script named `publish` as a lifecycle hook during `npm publish`, and `npm publish` itself would target the npm registry. Publishing is `npx syntax publish`. `"private": true` in `package.json` also blocks accidental `npm publish`.

On the npm `--` separator: npm needs `npm create syntax@latest my-course -- --kind course`, and PowerShell's `npm.ps1` shim can swallow the `--` (reported behavior, unverified on current npm). So docs show the interactive form first, and non-interactive examples use `npx create-syntax@latest my-course --kind course --yes`, which needs no separator.

### 6.3 `npm create syntax@latest`

```
npm create syntax@latest [directory] [flags]
npx create-syntax@latest [directory] [flags]
```

| Flag | Values | Default |
|---|---|---|
| `--kind` | `course`, `tool` | prompt; `course` with `--yes` |
| `--template` | course: `starter`, `blank`; tool: `panel`, `blocks`, `blank` | `starter` for courses, `panel` for tools |
| `--name <text>` | display name | from the directory name |
| `--id <publisher.name>` | extension id | `<publisher>.<slug of name>` |
| `--publisher <name>` | publisher segment | slug of `git config user.name`, else `local` |
| `--install` / `--no-install` | run `npm install` | install |
| `--git` / `--no-git` | `git init` and a first commit | git, if git is on PATH |
| `--overwrite` | allow a non-empty directory | refuse with `CLI_TARGET_NOT_EMPTY` |
| `--yes`, `--json` | as global flags | |

Prompts, in order, each skipped when its flag is given:

1. **What are you making?** A course (lessons, problems and interactive explanations) / A tool (a panel, block pack, or feature that works across courses).
2. **What is it called?** Free text.
3. **Where should we put it?** Default `./<slug>`.
4. **How should it start?** Course: Starter course (two sample lessons that use every core block, recommended) / Blank course (one empty lesson). Tool: Workspace panel (opens beside lessons, like Draw) / Block pack (new interactive blocks for any course) / Blank tool.
5. **Your publisher name.** "Your Community Hub username. Lowercase letters, digits, and hyphens. You can change it before you publish."
6. **Install dependencies with npm?**
7. **Create a git repository?**

Example session (Windows Terminal, PowerShell):

```
PS .\course projects> npm create syntax@latest

┌  Create a Syntax extension
│
◇  What are you making?
│  A course
│
◇  What is it called?
│  Intro to Chemistry
│
◇  Where should we put it?
│  ./intro-to-chemistry
│
◇  How should it start?
│  Starter course
│
◇  Your publisher name
│  example
│
◇  Install dependencies with npm?
│  Yes
│
◇  Create a git repository?
│  Yes
│
◇  Created example.intro-to-chemistry in .\intro-to-chemistry (dependencies installed in 41 s)
│
└  Next steps:
     cd intro-to-chemistry
     npm run dev

   Docs: https://syntax-platform.github.io/docs/start
```

JSON result:

```json
{
  "schema": "syntax.cli/1",
  "command": "create",
  "ok": true,
  "durationMs": 43120,
  "data": {
    "root": ".\\intro-to-chemistry",
    "id": "example.intro-to-chemistry",
    "kind": "course",
    "template": "starter",
    "installed": true,
    "git": true,
    "next": ["cd intro-to-chemistry", "npm run dev"]
  },
  "diagnostics": []
}
```

### 6.4 `syntax dev`

Builds, watches, serves a local Syntax with the extension loaded, and opens the browser on it.

```
syntax dev [flags]
syntax dev status | stop | logs [--follow]
```

| Flag | Meaning | Default |
|---|---|---|
| `--port <n>` | port for the local Syntax and the dev build | `5191`; if busy, the next free port, with a notice |
| `--open` / `--no-open` | open the browser | open (not with `--json` or `--background`) |
| `--connect <syntax url>` | use a hosted Syntax (for example Syntax Dev) instead of the local one | off |
| `--syntax <version>` | run a specific local Syntax version (downloaded into the cache) | the `@syntax/app` installed with the CLI |
| `--background` | detach; write state to `.syntax/dev.json` | off |
| `--data shared` | let the dev build use the installed copy's progress | separate dev data |

Behavior:

- **Local host by default.** The CLI serves `@syntax/app` and the dev build from one origin, so there is no cross-origin request and no loopback permission prompt. The local host runs without Clerk and opens straight to the extension (`#/x/<id>` or the API design's route).
- **Rebuild and reactivate.** Vite builds in watch mode (as in `dev.ts`). On a successful build the host deactivates the extension (the runtime's automatic cleanup), activates the new revision, and reopens the same route and lesson page. CSS-only changes replace the stylesheet in place. A failed build keeps the last good build running and shows an error overlay in Syntax plus the diagnostics in the terminal.
- **Errors come back to the terminal.** The host posts runtime errors, error-boundary catches and failed activations to `/__syntax/dev/log`; the CLI prints them with source-mapped locations. An agent watching the terminal sees browser errors without a browser.
- **Background mode for agents**, modeled on Astro's `astro dev --background` with `status`, `stop` and `logs` subcommands (Astro CLI reference): `syntax dev --background` returns once the first build is served and prints the URL; later commands (`inspect`, `test --attach`) reuse it.

Rejected for V1: true module hot replacement through a Vite dev server. The host provides React and the Syntax libraries through an import map, and React Fast Refresh must hook the same React instance; getting that right inside a host-loaded extension is fragile, and a stale module graph is exactly the kind of bug the brief ranks above convenience. Rebuild plus reactivate is already 0.3 to 2 seconds for a course of MPM2D's size (v3 measured, not formally). Revisit when the runtime is stable.

Human output:

```
  syntax dev   example.intro-to-chemistry 0.1.0

  Syntax    http://localhost:5191/#/x/example.intro-to-chemistry   (opened in your browser)
  Built     in 1.2 s · 1 unit · 2 lessons · 14 problems

  Watching for changes. Press o to open, t to test, c to check, q to quit.

  14:02:07  Rebuilt in 0.4 s. Reopened lesson welcome, page 3.
  14:03:15  ✖ CONTENT_OPTION_UNKNOWN  Lesson "practice", page 2 (choice): correct answer "d" is not one of the options a, b, c.
               src/lessons/practice.ts:41:18
               Fix: set correctId to "a", "b" or "c", or add an option with id "d".
            Kept the last good build running.
  14:03:40  Rebuilt in 0.3 s. Reopened lesson practice, page 2.
  14:05:02  ✖ Runtime error in example.intro-to-chemistry
               TypeError: Cannot read properties of undefined (reading 'x')
               at BondBuilder (src/blocks/bond-builder/BondBuilder.tsx:27:19)
```

`--json` events (NDJSON, one per line):

```json
{"event":"ready","url":"http://localhost:5191/#/x/example.intro-to-chemistry","port":5191,"pid":18244,"revision":1}
{"event":"build","revision":2,"ok":true,"durationMs":412,"changed":["src/lessons/welcome.ts"]}
{"event":"reloaded","revision":2,"route":"#/x/example.intro-to-chemistry/lesson/welcome/3"}
{"event":"build","revision":3,"ok":false,"diagnostics":[{"code":"CONTENT_OPTION_UNKNOWN","severity":"error","message":"...","file":"src/lessons/practice.ts","line":41,"column":18}]}
{"event":"runtime-error","revision":2,"message":"TypeError: Cannot read properties of undefined (reading 'x')","source":"src/blocks/bond-builder/BondBuilder.tsx:27:19"}
```

### 6.5 `syntax add`

Generators. `add` follows `astro add` and `sv add`, and the owner's own wording ("add a lesson, add a block, add a screen").

```
syntax add lesson [title] [--id <id>] [--unit <unit-id>] [--pages <block,block,...>]
syntax add unit [title] [--id <id>] [--after <unit-id>]
syntax add block [name] [--id <id>]
syntax add screen [name] [--id <id>]
syntax add panel [name] [--id <id>]            (tools; courses may also add panels)
syntax add extension <name | file.syntax>      embed a new or prebuilt extension
syntax add storybook                           set up Storybook for this project's blocks
```

| Generator | Creates | Edits |
|---|---|---|
| `lesson` | `src/lessons/<id>.ts` with one skeleton page per `--pages` entry | `src/course.ts`: import plus entry in the chosen unit |
| `unit` | nothing | `src/course.ts`: new unit |
| `block` | `src/blocks/<id>/<id>.block.ts`, `<Name>.tsx`, `<Name>.stories.tsx`, `<id>.css` | `src/main.ts`: registration |
| `screen` | `src/screens/<id>/<Name>Screen.tsx` | `src/main.ts` |
| `panel` | `src/panels/<id>/<Name>Panel.tsx` | `src/main.ts` |
| `extension <name>` | `extensions/<name>/syntax.json`, `extensions/<name>/src/main.ts` | `syntax.json` `embeds` |
| `extension <file.syntax>` | unpacks the prebuilt package into `extensions/<id-name>/` (no `src/`; the build copies it as is) | `syntax.json` `embeds` |
| `storybook` | `.storybook/` using `@syntax/storybook-preset` (host libraries, theme toggle, Syntax styles) | `package.json` dev dependencies and a `storybook` script |

Skeleton pages contain explicit placeholders (`'TODO: prompt'`). `syntax check` reports each as `CONTENT_TODO` with the exact location, so generate, fill, check is a loop an agent can follow until clean.

Edits to `course.ts` and `main.ts` are syntax-tree edits (`ts-morph`). If the file is too custom to edit safely, the generator still creates the new files, skips the edit, and prints the exact line to add (`GENERATOR_EDIT_UNSAFE`, warning). It never rewrites code it does not understand.

Example:

```
PS> npx syntax add lesson "Ionic bonds" --unit getting-started --pages explore,choice,math-input

  Created  src/lessons/ionic-bonds.ts (3 pages)
  Updated  src/course.ts (added to unit "Getting started", after "practice")

  Next: fill the 3 TODOs, then run npm run check.
```

```json
{
  "schema": "syntax.cli/1",
  "command": "add",
  "ok": true,
  "durationMs": 380,
  "data": {
    "kind": "lesson",
    "id": "ionic-bonds",
    "created": ["src/lessons/ionic-bonds.ts"],
    "modified": ["src/course.ts"],
    "todos": 3
  },
  "diagnostics": []
}
```

Rejected: `syntax generate` or `syntax new` (longer, and `add` is the word the owner and Astro and Svelte users already know). Rejected: a dependency command (`syntax add example.periodic-table`). Editing `requires` in `syntax.json` is one line and `check` validates it against the Hub; overloading `add` with ids would make `add lesson` and `add <id>` ambiguous.

### 6.6 `syntax check`

Fast, static, no browser. Runs in this order and reports everything it can in one pass:

1. **Manifest**: parse `syntax.json` with the shared parser; Hub lookups for `requires` and `recommends` ids (warning when offline).
2. **Project and files**: layout, naming, reserved paths, case collisions, missing `public/` files referenced by literal asset paths.
3. **Types**: TypeScript program diagnostics through the compiler API. Each TypeScript error becomes `TYPE_ERROR` with the original `tsCode` kept.
4. **Content**: load `src/course.ts` in Node through Vite's SSR module loader (CSS ignored), walk units, lessons and pages, and validate every page's props against its block's schema, plus cross-field rules the block declares (for example the correct option must exist). Locations: when the page is an object literal, the CLI maps the failing property path to a line and column with the TypeScript AST; otherwise it reports the file plus a JSON pointer such as `/pages/2/correctId`.
5. **Build preconditions**: user Vite config overrides, bare imports that are not host modules.

| Flag | Meaning |
|---|---|
| `--fix` | Apply safe fixes: raise `syntax` to the types version, rename `public/` files to kebab-case and update literal references, add missing `$schema`, normalize `version` |
| `--only <manifest,files,types,content>` | Run a subset |
| `--package <file.syntax>` | Check a built package instead of a project (used by Hub review and by teachers) |
| `--watch` | Re-run on change |
| `--max-warnings <n>` | Fail if more warnings than `n` (default unlimited) |

Human output:

```
PS> npm run check

  Manifest   ✓
  Files      ✓
  Types      ✓  38 files
  Content    ✖  2 errors, 1 warning  (2 lessons, 14 pages)

  ✖ CONTENT_OPTION_UNKNOWN  Lesson "practice", page 2 (choice): correct answer "d" is not one of the options a, b, c.
            src/lessons/practice.ts:41:18
            Fix: set correctId to "a", "b" or "c", or add an option with id "d".
            Docs: https://syntax-platform.github.io/docs/errors/sx3104

  ✖ CONTENT_TODO  Lesson "ionic-bonds", page 1 (explore): prompt is still a TODO placeholder.
            src/lessons/ionic-bonds.ts:9:13

  ! FILE_LESSON_UNUSED  src/lessons/old-intro.ts is not used in src/course.ts.
            Fix: add it to a unit, or delete the file.

  2 errors, 1 warning.
```

JSON result:

```json
{
  "schema": "syntax.cli/1",
  "command": "check",
  "ok": false,
  "durationMs": 2840,
  "data": {
    "steps": {
      "manifest": { "ok": true },
      "files": { "ok": true },
      "types": { "ok": true, "files": 38 },
      "content": { "ok": false, "units": 1, "lessons": 2, "pages": 14 }
    },
    "fixable": 0
  },
  "diagnostics": [
    {
      "code": "CONTENT_OPTION_UNKNOWN",
      "severity": "error",
      "message": "Lesson \"practice\", page 2 (choice): correct answer \"d\" is not one of the options a, b, c.",
      "hint": "Set correctId to \"a\", \"b\" or \"c\", or add an option with id \"d\".",
      "file": "src/lessons/practice.ts",
      "line": 41,
      "column": 18,
      "pointer": "/lessons/practice/pages/1/correctId",
      "fix": null,
      "docs": "https://syntax-platform.github.io/docs/errors/sx3104"
    }
  ]
}
```

### 6.7 `syntax test`

Runs every problem headlessly in the real local Syntax and proves each one can be answered wrong and right. The test checks the empty state, reveals the solved state and confirms it grades as correct, using each block’s machine-readable contract (owned by the content and API designs).

Per problem, in order:

| Step | Pass condition | Failure code |
|---|---|---|
| `mount` | The page renders, the block reports setup succeeded within 5 s, no error boundary, no uncaught error | `TEST_MOUNT_FAILED` |
| `describe` | The block returns a non-empty scene description | `TEST_DESCRIBE_INVALID` (warning) |
| `check-initial` | Checking the untouched state is not marked correct | `TEST_ACCEPTS_EMPTY` |
| `reveal` | Applying the block's solution succeeds and the scene changes | `TEST_REVEAL_MISMATCH` |
| `check-solved` | Checking after reveal is marked correct | `TEST_SOLUTION_WRONG` |
| `wrong-answers` | Each author-listed wrong answer is marked incorrect and shows its authored feedback | `TEST_WRONG_FEEDBACK` |
| `explanation` | Every explanation step renders | `TEST_EXPLANATION_FAILED` |
| `reset` | Start over returns to the initial scene | `TEST_RESET_DIRTY` (warning) |

Ungraded pages (explore, worked) run only `mount`, `describe` and `explanation`. Block examples declared in `*.block.ts` are tested the same way, so a block is tested even before any lesson uses it. Files in `tests/*.test.ts` run afterwards with Playwright Test through `@syntax/cli/test` fixtures.

Browser: Playwright drives an installed Chrome or Edge (`channel: 'chrome'`, then `'msedge'`). Every Windows 11 machine has Edge, so no 150 MB browser download is needed. Without either, the CLI fails with `ENV_NO_BROWSER` and the hint `npx playwright install chromium`.

| Flag | Meaning | Default |
|---|---|---|
| `--lesson <id>` | Only one lesson (repeatable) | all |
| `--problem <lesson/page>` | One problem, for example `practice/2` | all |
| `--grep <text>` | Filter by lesson or page title | none |
| `--syntax <version>` | Test against another Syntax host version, for example the lowest one `syntax` allows | installed `@syntax/app` |
| `--min-api` | Shortcut: also run against the lowest Syntax version in the `syntax` range | off |
| `--headed` | Show the browser | off |
| `--screenshots` | Save a screenshot of every page before and after reveal to `.syntax/screenshots/` | off |
| `--workers <n>` | Parallel browser pages | half the CPU cores |
| `--attach` | Use a running `syntax dev --background` session | off |
| `--package <file.syntax>` | Test a built package (Hub review) | project |
| `--no-flows` | Skip `tests/*.test.ts` | run them |

Human output:

```
PS> npm test

  Testing example.intro-to-chemistry against Syntax 1.0.3 (Edge, 6 workers)

  welcome    ✓ 1  ✓ 2  ✓ 3  ✓ 4
  practice   ✓ 1  ✖ 2  ✓ 3  ✓ 4  ✓ 5
  blocks     ✓ number-dial (2 examples)
  flows      ✓ tests/welcome.test.ts

  ✖ practice/2 (choice)  TEST_SOLUTION_WRONG  Checking after reveal was marked incorrect.
       The revealed answer selects "b", but the page expects "c".
       src/lessons/practice.ts:41:18
       Screenshot: .syntax/screenshots/practice-2-solved.png

  11 problems: 10 passed, 1 failed · 2 block examples passed · 1 flow passed · 9.8 s
```

JSON result (also written to `.syntax/test-results.json`):

```json
{
  "schema": "syntax.cli/1",
  "command": "test",
  "ok": false,
  "durationMs": 9812,
  "data": {
    "syntax": "1.0.3",
    "browser": "msedge",
    "summary": { "problems": 11, "passed": 10, "failed": 1, "skipped": 0, "blockExamples": 2, "flows": 1 },
    "results": [
      {
        "id": "practice/2",
        "lesson": "practice",
        "page": 2,
        "block": "syntax.choice",
        "status": "failed",
        "durationMs": 640,
        "steps": [
          { "step": "mount", "ok": true, "durationMs": 210 },
          { "step": "describe", "ok": true },
          { "step": "check-initial", "ok": true, "result": "incorrect" },
          { "step": "reveal", "ok": true },
          { "step": "check-solved", "ok": false, "result": "incorrect", "feedback": "Not quite." }
        ],
        "screenshots": { "solved": ".syntax/screenshots/practice-2-solved.png" },
        "diagnostics": [
          {
            "code": "TEST_SOLUTION_WRONG",
            "severity": "error",
            "message": "Checking after reveal was marked incorrect.",
            "hint": "The revealed answer selects \"b\", but the page expects \"c\". Make the solution and correctId agree.",
            "file": "src/lessons/practice.ts",
            "line": 41,
            "column": 18,
            "docs": "https://syntax-platform.github.io/docs/errors/sx4005"
          }
        ]
      }
    ]
  },
  "diagnostics": []
}
```

### 6.8 `syntax inspect`

Lets a person or an agent see a page without clicking through: opens one route in the headless local Syntax and returns what is there.

```
syntax inspect <lesson>[/<page>] [--screenshot <file.png>] [--theme light|dark] [--width <px>] [--solved] [--attach]
```

Output: the page's block id, props after defaults, the block's scene description (the machine-readable text from the block contract), available user actions (the block's action schema), console errors, and the screenshot path. With `--solved` it reveals first. This is the live-testing primitive the future MCP needs ("agents should be able to test their work live").

```json
{
  "schema": "syntax.cli/1",
  "command": "inspect",
  "ok": true,
  "durationMs": 1420,
  "data": {
    "route": "#/x/example.intro-to-chemistry/lesson/welcome/1",
    "block": "syntax.explore",
    "scene": "Coordinate plane from -5 to 5. Draggable point A at (1, 2) snaps to the grid. Line through A and B(4, 3).",
    "actions": { "move_point": { "type": "object", "properties": { "point": { "enum": ["A"] }, "x": { "type": "number" }, "y": { "type": "number" } } } },
    "consoleErrors": [],
    "screenshot": ".syntax/inspect/welcome-1-light.png"
  },
  "diagnostics": []
}
```

### 6.9 `syntax build`

```
syntax build [--skip-check] [--out <dir>] [--json]
```

Runs `check` (all steps; `--skip-check` exists for debugging and prints a warning), builds embedded extensions and the main extension, writes `dist/package/`, validates the result exactly as the host would (shared parser, import scan from `archive.ts`), and writes the deterministic `dist/<id>-<version>.syntax`. Build settings: ES2022, minified with source maps kept in the package, one `styles.css`, host modules external, no inlined assets.

Rejected: a separate `pack` command (v3). Nobody wants an unpacked build without the file; `dist/package/` exists anyway for inspection.

```
PS> npm run build

  Checked   ✓ manifest, files, types, content
  Built     example.intro-to-chemistry 0.1.0 in 3.1 s
  Package   dist\example.intro-to-chemistry-0.1.0.syntax
            14.2 MB · 61 files · sha256 9f2c41e0...b7

  Install it by dropping the file into Syntax, or run npx syntax preview.
```

```json
{
  "schema": "syntax.cli/1",
  "command": "build",
  "ok": true,
  "durationMs": 6210,
  "data": {
    "id": "example.intro-to-chemistry",
    "version": "0.1.0",
    "package": "dist/example.intro-to-chemistry-0.1.0.syntax",
    "directory": "dist/package",
    "bytes": 14893102,
    "files": 61,
    "sha256": "9f2c41e0...b7",
    "embeds": [],
    "outline": { "units": 1, "lessons": 2, "problems": 11 }
  },
  "diagnostics": []
}
```

### 6.10 `syntax preview`

```
syntax preview [file.syntax] [--port <n>] [--no-open]
```

Serves the built package and opens the local Syntax at `#/install?url=http://localhost:5192/<file>.syntax`, so the author goes through the exact install dialog and install code that students use. This is the "working installed course" check, distinct from dev mode's live connection.

### 6.11 `syntax publish`

```
syntax publish [--dry-run] [--json]
```

1. Runs `check`, `test` and `build`. Any error stops publishing.
2. Refuses ids with publisher `local` (`PUBLISH_PUBLISHER_RESERVED`) and versions already on the Hub or not higher than the latest (`PUBLISH_VERSION_NOT_NEW`).
3. Warns about removed lesson ids (`PUBLISH_LESSON_IDS_REMOVED`, section 5.3).
4. Signs in on first use (`syntax login`), then submits the package plus `listing.json` (built from `README.md`, `CHANGELOG.md`, `listing/`) and the outline.
5. Prints the listing URL, or the review link while it is pending.

First implementation, following Raycast (whose `ray publish` "verifies, builds, and publishes", per its CLI docs, and opens a pull request to its store repository): the CLI opens a pull request to `syntax-community` with the listing and a reference to the uploaded package; Hub CI runs `syntax check --package` and `syntax test --package` on it and comments the JSON results. Authors need a GitHub account to publish in V1; students and teachers never need one to install (owner question 3).

`syntax login` and `syntax logout` manage the publishing token (stored in the OS credential store; `SYNTAX_TOKEN` in CI).

### 6.12 `syntax upgrade` and `syntax info`

`syntax upgrade [--to <version>] [--dry-run]` updates every `@syntax/*` dependency, runs the codemods published for each API version in between (ts-morph transforms shipped in `@syntax/cli`), raises `syntax`, runs `check`, and prints the changelog links. Breaking changes are allowed during alpha; this command is what makes them survivable. Same idea as `ray migrate` and `sv migrate`.

`syntax info [--copy]` prints Node, npm, OS, CLI, `@syntax/api` and local Syntax versions, browser found for tests, and the project id and version. For bug reports and agents (Astro has the same command).

### 6.13 JSON envelope and diagnostics

```ts
export interface CliResult<T = unknown> {
  schema: 'syntax.cli/1'
  command: 'create' | 'dev' | 'add' | 'check' | 'test' | 'inspect' | 'build' | 'preview' | 'publish' | 'upgrade' | 'info' | 'login' | 'logout'
  ok: boolean
  durationMs: number
  data?: T
  diagnostics: Diagnostic[]
}

export interface Diagnostic {
  code: `SX${number}`
  severity: 'error' | 'warning' | 'info'
  message: string            // one sentence, plain English
  hint?: string              // what to do
  file?: string              // project-relative, forward slashes
  line?: number              // 1-based
  column?: number            // 1-based
  pointer?: string           // JSON pointer into the course outline or manifest
  tsCode?: number            // TYPE_ERROR only
  fix?: { description: string; automatic: boolean } | null
  docs: string               // stable URL of the code's docs page
}
```

`schema` changes only for breaking envelope changes; new fields may be added at any time.

Diagnostic groups: manifest, files and project, content, tests and runtime, types, build and package, publish and Hub, install (shown in Syntax's dialogs, same registry), CLI usage and environment.

Initial registry (each entry in code has: code, title, message template, explanation, example, fix):

| Legacy code | Readable code | Severity | Meaning |
|---|---|---|---|
| `SX1001` | `PKG_LEGACY_FORMAT` | error | Package made for an earlier extension system (`manifest.json` without `syntax.json`) |
| `SX1002` | `MANIFEST_VERSION_INVALID` | error | `manifestVersion` missing or not 1 |
| `SX1003` | `MANIFEST_ID_INVALID` | error | Invalid extension id |
| `SX1005` | `MANIFEST_NAME_EMPTY` | error | `name` empty |
| `SX1006` | `MANIFEST_VERSION_NOT_SEMVER` | error | `version` is not semver |
| `SX1007` | `MANIFEST_KIND_INVALID` | error | `kind` missing or invalid |
| `SX1008` | `MANIFEST_SYNTAX_RANGE_INVALID` | error | `syntax` is not a valid range |
| `SX1009` | `MANIFEST_DESCRIPTION_EMPTY` | error | `description` empty |
| `SX1010` | `MANIFEST_PATH_MISSING` | error | A path in `syntax.json` does not exist in the package |
| `SX1011` | `MANIFEST_RELATION_INVALID` | error | Invalid id or range in `requires`, `recommends` or `breaks` |
| `SX1012` | `MANIFEST_SYNTAX_RANGE_TOO_LOW` | error | `syntax` allows versions older than the API types used (fixable) |
| `SX1013` | `MANIFEST_RELATION_CONFLICT` | error | Same id in `requires` and `breaks` |
| `SX1014` | `MANIFEST_KEY_UNKNOWN` | error | Unknown key in `syntax.json` (with "did you mean") |
| `SX1015` | `MANIFEST_PUBLISHER_LOCAL` | warning | Publisher `local` cannot be published |
| `SX1016` | `MANIFEST_DEP_NOT_IN_HUB` | warning | Required or recommended id not found on the Hub |
| `SX1020` | `MANIFEST_NAME_LONG` | warning | `name` longer than 40 characters |
| `SX1021` | `MANIFEST_DESCRIPTION_LONG` | warning | `description` longer than 160 characters |
| `SX1030` | `PROJECT_PLACEHOLDER_ART` | info | Starter placeholder icon or cover still in use |
| `SX2001` | `FILE_PUBLIC_PATH` | error | Unportable path (spaces, backslashes, `..`) (fixable in `public/`) |
| `SX2002` | `FILE_CASE_COLLISION` | error | Two paths differ only by case |
| `SX2004` | `FILE_ASSET_MISSING` | error | Asset path used in code not found in `public/` |
| `SX2005` | `FILE_NAME_NOT_KEBAB_CASE` | warning | File or folder not kebab-case |
| `SX2006` | `FILE_COMPONENT_CASE` | warning | Component file name does not match its PascalCase export |
| `SX2010` | `FILE_RESERVED_PACKAGE_PATH` | error | `public/` file would overwrite a reserved package path |
| `SX2201` | `GENERATOR_EDIT_UNSAFE` | warning | Generator could not edit a file safely; line to add printed |
| `SX3001` | `CONTENT_COURSE_MISSING` | error | `src/course.ts` missing or has no default export from `defineCourse()` |
| `SX3002` | `FILE_LESSON_UNUSED` | warning | Lesson file not used in `course.ts` |
| `SX3003` | `CONTENT_ID_DUPLICATE` | error | Duplicate lesson, unit or page id |
| `SX3005` | `CONTENT_ID_FILE_MISMATCH` | error | Id differs from its file or folder name |
| `SX3006` | `CHECK_BLOCK_UNKNOWN` | error | Page uses a block that is not registered or not available from the host |
| `SX3007` | `CHECK_PROPS_INVALID` | error | Page props do not match the block schema (message names the property) |
| `SX3101` | `CONTENT_TODO` | error | TODO placeholder left in content |
| `SX3104` | `CONTENT_OPTION_UNKNOWN` | error | Correct answer refers to an option that does not exist |
| `SX3900` | `CODE_SIDE_EFFECT_AT_IMPORT` | error | A content module failed to load in Node (for example it touched `window` at import time) |
| `SX4001` | `TEST_MOUNT_FAILED` | error | Page failed to mount or threw |
| `SX4002` | `TEST_DESCRIBE_INVALID` | warning | Block returned no scene description |
| `SX4003` | `TEST_ACCEPTS_EMPTY` | error | Untouched state was marked correct |
| `SX4004` | `TEST_REVEAL_MISMATCH` | error | Reveal failed or changed nothing |
| `SX4005` | `TEST_SOLUTION_WRONG` | error | Checking after reveal was marked incorrect |
| `SX4006` | `TEST_WRONG_FEEDBACK` | error | An author-listed wrong answer was marked correct, or its feedback did not show |
| `SX4007` | `TEST_EXPLANATION_FAILED` | error | An explanation step failed to render |
| `SX4008` | `TEST_RESET_DIRTY` | warning | Start over did not restore the initial scene |
| `SX4900` | `ENV_NO_BROWSER` | error | No Chrome or Edge found for headless tests |
| `SX5000` | `TYPE_ERROR` | error | TypeScript error (original code in `tsCode`) |
| `SX6003` | `CODE_IMPORT_UNKNOWN` | error | Import of a package that is neither bundled nor provided by the host |
| `SX6004` | `PKG_RELATIVE_IMPORT_MISSING` | error | Relative import missing from the build |
| `SX6010` | `PKG_ABSOLUTE_PATH` | error | Absolute project path found in build output |
| `SX6011` | `PKG_VITE_CONFIG_CONFLICT` | error | User Vite config overrides externals or output names |
| `SX7002` | `PUBLISH_VERSION_NOT_NEW` | error | Version already published or not higher than the latest |
| `SX7004` | `PUBLISH_PUBLISHER_RESERVED` | error | Publisher `local` or reserved publisher |
| `SX7010` | `PUBLISH_LESSON_IDS_REMOVED` | warning | Lesson ids removed or renamed since the last published version |
| `SX8001` | `DOWNLOAD_CORS` | error | Link download blocked by the other site (CORS) |
| `SX8002` | `DOWNLOAD_INCOMPLETE` | error | Download incomplete or changed (hash or size mismatch) |
| `SX9001` | `CLI_INPUT_REQUIRED` | error | Required input missing in non-interactive mode; lists the flags |
| `SX9002` | `CLI_TARGET_NOT_EMPTY` | error | Target directory not empty (use `--overwrite`) |

---

## 7. How the pieces fit at runtime (interfaces to other subregions)

| Needed from | What packaging and tooling assume |
|---|---|
| Runtime and loading | Loads `main.js` as an ES module with host modules from an import map; one `styles.css`; an asset resolver for package paths; a dev connection that accepts "new revision" events and can reactivate one extension while keeping the route; a log endpoint for runtime errors. |
| API surface | `@syntax/api` exports `defineExtension`, and the registries the generators write into (`lesson`, `block`, `screen`, `panel`, `command`); one API version number. |
| Content and blocks | `defineCourse`, `defineLesson`, `defineBlock` in DOM-free modules; block contract with props schema, grading, solution (reveal), scene description, action schema, examples, and wrong-answer declarations. `check` and `test` are only as good as this contract. |
| Reliability and recovery | Auto-disable on failed activation, plus roll back to the kept revision after a failed update (section 4.4). Source maps are in every package for crash reports. |
| Core shell | One Add dialog and drop overlay; `#/install` route; a local-mode build of Syntax published as `@syntax/app` with every release. |

---

## 8. Developer experience

### 8.1 TypeScript

- `@syntax/api` (and the libraries) ship `.d.ts` types; the host provides the runtime. The installed types version is the API version the extension compiles against (`MANIFEST_SYNTAX_RANGE_TOO_LOW`).
- `tsconfig.json` extends `@syntax/cli/tsconfig.json` (strict, `moduleResolution: "Bundler"`, `jsx: "react-jsx"`, `noUncheckedIndexedAccess`), so projects carry two lines of config.
- Content is typed so most mistakes are type errors before `check` runs (for example option ids as literal types so `correctId: 'd'` fails to compile). The content design owns these types; `check` covers what types cannot.
- `syntax.json` gets autocomplete and inline errors from the JSON Schema referenced by `$schema`, shipped inside `@syntax/cli` so it works offline and matches the installed version.

### 8.2 Error messages

Every diagnostic: what is wrong, where (file, line, column), how to fix, a docs link. Plain English, no em dashes, no stack traces unless `--verbose`. The same text appears in the terminal, in the dev overlay inside Syntax, and in JSON.

### 8.3 Docs (Fumadocs)

Docs live beside the API in `syntax-sdks/apps/docs` (Fumadocs). Sections: Start (create, dev, build, install), Guides (courses, tools, blocks, assets and media, testing, publishing, upgrading), Reference, Blocks.

Single source, generated, so docs cannot drift:

- CLI reference from the same command specs that produce `--help` (a snapshot test fails if they differ).
- `syntax.json` reference from the zod schema (through its JSON Schema).
- One page per error code from the diagnostics registry, at `/docs/errors/<code>` (lowercase), linked from every diagnostic.
- API reference from the `.d.ts` files (Fumadocs' TypeScript integration; the exact package is unverified).

### 8.4 Agent guidance

- Every new project gets `AGENTS.md` (about 60 lines): the loop "edit, `npx syntax check --json`, `npx syntax test --json`, `npx syntax inspect <page> --json`", the layout and naming rules, "never rename a published id", and where the docs for each block are.
- Longer agent guides live in `syntax-sdks/docs/agents/` in public source, not on the website (owner direction).

### 8.5 Storybook

- Official blocks are developed in the existing `syntax-sdks/apps/storybook`; the Blocks section of the docs embeds those stories.
- In author projects, Storybook is opt-in (`syntax add storybook`) because it adds a large dependency tree; the preset supplies host libraries, Syntax styles and a theme toggle. `syntax add block` always writes a `*.stories.tsx` so the story is ready if Storybook is added later.
- The block's `examples` (in its contract) are the shared source for stories, `syntax test` block runs, and future MCP previews.

### 8.6 The future MCP

`@syntax/mcp` exposes tools that call `@syntax/cli/api` directly and return the same `CliResult` objects:

| MCP tool | Calls |
|---|---|
| `syntax_create` | `create` with explicit options |
| `syntax_add` | `add` |
| `syntax_check` | `check` |
| `syntax_test` | `test` (with `--attach` when a dev session runs) |
| `syntax_inspect` | `inspect` (scene description, action schema, screenshot) |
| `syntax_dev_start`, `syntax_dev_status`, `syntax_dev_stop`, `syntax_dev_logs` | `dev --background` and its subcommands |
| `syntax_build` | `build` |

Tool input schemas are generated from the same command specs as the CLI flags. Nothing new to maintain; the MCP is a thin adapter.

---

## 9. Alternatives rejected (summary)

| Alternative | Why rejected |
|---|---|
| Manifest inside `package.json` (VS Code, Raycast) | `package.json` belongs to npm, mixes in build dependencies, and is not the file shipped to students. A separate `syntax.json` is shipped verbatim and readable by non-developers. Drift is prevented by omitting `version` from `package.json`. |
| Manifest as TypeScript (`syntax.config.ts`) | The host, the Hub and the install dialog must read it without running code. |
| Different source and package manifests (v3) | Two files, two names, build-filled fields. One identical file is simpler and what you write is what ships. |
| Reverse-DNS ids with any number of segments (v3), npm-style `@scope/name`, single-segment ids (Fabric) | Long, or invalid in file names and routes, or collision-prone without a registry. `publisher.name` is proven by VS Code. |
| Nested `.syntax` for embedded extensions | Double compression, recursive extraction, harder to inspect. |
| Per-library version ranges | One host, one release train, one number. |
| Size or file caps | Owner rule; reliability comes from streaming install and stored media instead. |
| Separate `pack` command | Merged into `build`. |
| Vite dev server hot module replacement | Fragile with a host-provided React; rebuild plus reactivate is reliable and fast enough. |
| Dev mode only against the hosted Syntax Dev site | Needs network, loopback permission prompts, and cannot run headless tests reproducibly. Kept as `--connect`. |
| File-system lesson discovery, numeric file prefixes | Hidden structure and git churn; explicit imports are typed. |
| `syntax generate` / `syntax new`; a dependency subcommand | `add` is the familiar verb; dependency edits are one line in `syntax.json`. |
| Downloading Playwright's Chromium by default | Edge is on every Windows machine; Chrome is common elsewhere. |
| A security warning on install | Owner rejects security theater; the dialog shows the source instead. |
| Compatibility layer for v2 and v3 packages | Earlier attempts are research; a clear message is enough. |

---

## 10. Acceptance tests

Each is automated unless marked manual. Platform matrix: Windows 11 (PowerShell, Node 22 LTS, Edge only, user folder with a space), Ubuntu (Node 22, Chrome).

1. **Fresh author to working installed course on Windows.** On a clean Windows 11 VM with only Node 22 and Edge, in `.\course projects`: `npm create syntax@latest`, accept every default except the name, then `cd`, `npm run dev`. The browser opens the local Syntax with the course in Library; opening lesson 1 and solving page 1 works. Time from the first command to a solved problem: under 5 minutes on a 50 Mbps connection, of which non-npm time is under 60 seconds. Then `npm run build` and `npx syntax preview` install the package through the real dialog. (Scripted with Playwright for the browser part; timed in CI on a Windows runner.)
2. **Non-interactive creation never hangs.** `npx create-syntax@latest c1 --kind course --yes --json < NUL` and the same with stdin closed on Linux finish in under 2 minutes with `ok: true`; any prompt would hit the timeout and fail the test.
3. **Live reload.** With `syntax dev` running, changing a prompt string in `src/lessons/welcome.ts` shows the new text on the same lesson page within 3 seconds, without a manual reload; a CSS change applies without reactivation (the extension's activation counter does not change).
4. **Bad build keeps the last good one.** Introducing a syntax error prints a diagnostic, shows the overlay in Syntax, and the previous revision keeps working; fixing it reloads.
5. **Runtime errors reach the terminal.** A block that throws on click produces a `runtime-error` NDJSON event with a source-mapped `src/...` location.
6. **Check catches seeded faults precisely.** A fixture project with 20 seeded faults (one per code listed in the fixture) yields exactly those 20 codes with the expected file and line, and the clean starter yields zero diagnostics.
7. **`--fix` is safe.** Running `check --fix` on the fixture fixes the fixable codes, leaves the rest, and a second run reports nothing fixable.
8. **Test proves every problem.** On the starter, `syntax test --json` passes every problem; breaking one `correctId` fails exactly that problem with `TEST_SOLUTION_WRONG` (or `CONTENT_OPTION_UNKNOWN` from the check stage when the id is missing), and every other problem still passes.
9. **Minimum API testing.** `syntax test --min-api` runs the suite against the lowest Syntax in the declared range and fails with a clear diagnostic when the code uses a newer API.
10. **Determinism.** Two consecutive builds produce the same SHA-256, and the Windows and Ubuntu CI builds of the same commit produce the same SHA-256. Changing the time zone does not change the hash.
11. **Old packages are refused clearly.** Dropping the v3 `analytic-geometry-mpm2d.syntax` shows the `PKG_LEGACY_FORMAT` message.
12. **Install without the CLI.** In Stable Syntax, with no developer tools: drop the starter's `.syntax` on the Home page, review, install, open from Library, finish a lesson; uninstall; reinstall; progress is still there.
13. **Link and Hub installs.** `#/install?url=<GitHub Pages URL>` and `#/install?id=<Hub id>` both reach the review step; a link to a host without CORS shows `DOWNLOAD_CORS` with the "download and drop" advice.
14. **Requirements and embeds.** Installing a course that requires a Hub tool installs both after one confirmation. A course with an embedded tool activates both; uninstalling the course removes the embedded tool unless it was also installed on its own.
15. **Auto-update rules.** Publishing 1.0.1 (compatible) to a test catalog updates a Hub install on next start with the "updated" toast; publishing 2.0.0 that needs a newer API leaves 1.0.1 in place; a file install is never updated automatically.
16. **Failed update rolls back.** A 1.0.2 that throws during activation is disabled and 1.0.1 is restored automatically.
17. **Large packages.** A synthetic 1.5 GiB package (mostly stored video) installs in Chrome and Edge, peak tab memory stays under 500 MB above baseline, and the video seeks while playing.
18. **Case collision and path rules.** A project with `public/Intro.mp4` and `public/intro.mp4` fails `FILE_CASE_COLLISION` on Linux too (where the file system would allow it).
19. **Agent loop end to end.** A script using only `--json` commands: create, `add lesson` with three pages, fill the TODOs programmatically, `check` until clean, `test`, `inspect --screenshot`, `build`. No prompt, no TTY, all `ok: true`.
20. **Docs and help agree.** Generated CLI reference pages match `--help` output for every command (snapshot test), and every code in the registry has a docs page.
21. **Manual: first-time author review.** The owner (not a developer) follows only the Start page from a fresh Windows account and reaches a published-to-test-catalog course without asking for help.

---

## 11. Phasing inside this subregion

Small, checkable steps; each ends with its acceptance tests green.

1. **P1 Package and manifest.** `syntax.json` parser shared by host and CLI, deterministic writer, streaming host reader, manifest, project and package diagnostics. Tests 10, 11, 17, 18.
2. **P2 Create and build.** `create-syntax`, starter and blank templates, `syntax build`, `syntax check` (manifest, files, types). Tests 1 (without dev), 2, 7.
3. **P3 Dev with local Syntax.** `@syntax/app` local mode, `syntax dev` with background mode and error forwarding, `syntax preview`. Tests 1, 3, 4, 5.
4. **P4 Content check, test, inspect.** Depends on the content subregion's block contract. Tests 6, 8, 9, 19.
5. **P5 Install and update UX in core.** Add dialog, drop overlay, deep links, requirements, embeds, auto-update and rollback. Tests 12 to 16.
6. **P6 Publish, upgrade, docs, MCP adapter.** Tests 20, 21.

---

## 12. Owner questions

1. **npm names.** May we claim `create-syntax` and the `@syntax` scope on npm (required for `npm create syntax@latest`)? If either is taken, are `create-syntax-app` and `@syntax-platform` acceptable?
2. **Large package hosting.** GitHub Pages works for Hub packages up to 100 MB per file. For larger courses (video-heavy), may we add a storage host such as Cloudflare R2, or should large courses ship their videos from their own URL for now?
3. **Publishing account.** Is it acceptable that authors need a GitHub account to publish to the Hub in V1 (installing never needs one)? A web upload for non-GitHub authors needs a small Hub backend.
4. **Link auto-updates.** Should extensions installed from a link update automatically when the link starts serving a newer compatible version (proposed: yes, same as Hub installs)?

---

## Sources

Local code read:

- `syntax-sdks/packages/sdk/src/manifest.ts`, `bundle.ts`, `types.ts`, `index.ts`
- `syntax-sdks/packages/cli/src/cli.ts`, `create.ts`, `archive.ts`, `dev.ts`, `api.ts`, `package.json`
- `syntax-sdks/packages/vite-plugin/src/index.ts`
- `syntax/src/extensions/mods/package.ts`, `repository.ts`, `loader.ts`, `host.tsx`; `src\ui\ModsPanel.tsx`; `docs\extensions\V3-AUTHORING.md`
- `the v3 course release branch:/plugins/analytic-geometry-mpm2d` (package.json, syntax.mod.json, vite.config.ts, src tree, dist size 14 MB, package 12 MB)
- `src/mpm2d/pageTypes.ts` and folder layout at commit `eb8d860`
- `syntax-official-extensions` at `7d86c3a` (original extracted course tree)
- `syntax-community/catalog/catalog.json` (schema 1)

External references read for this design:

- create-vite README (usage, `--template`, template naming): github.com/vitejs/vite, `packages/create-vite/README.md`
- Astro CLI reference (commands; `dev --background` with `status`, `stop`, `logs`; global `--json`) and install guide (`--template`, `--add`): docs.astro.build
- Svelte CLI `sv create` and `sv add` (flags, add-on option syntax): svelte.dev/docs/cli
- Raycast CLI (`develop`, `build`, `bundle`, `lint`, `migrate`, `publish`): developers.raycast.com
- Fabric `fabric.mod.json` spec (id rule, `jars`, `depends`/`recommends`/`suggests`/`conflicts`/`breaks`, `custom`): wiki.fabricmc.net
- Obsidian manifest reference: docs.obsidian.md/Reference/Manifest
- H5P `library.json` and `h5p.json` definitions: h5p.org

Unverified and marked in the text: npm name availability; CORS behavior of GitHub release asset downloads; PowerShell `npm.ps1` swallowing `--`; fflate lacking ZIP64 writing; the exact Fumadocs TypeScript integration package; Raycast publish opening a pull request (from memory, not from the page read); the `vsce` engine check (from memory).
