# Extension entry and context

**Version** API 0.1.0 (`API_VERSION`). **Source** `packages/api/src/extension.ts`. **Decisions** 1, 2 (revised), 46, G11; spec 01 section 7.2, spec 02 section 5.1. **Test** the runtime fixtures in S0.5 pull request 3 (good, throwing, hanging and leaking extensions).

`main.js` default-exports `defineExtension({ activate(ctx) { ... } })`. That is the only entry convention. `data` (versioned migrations run by the host before `activate`) is reserved and unused in S0.5.

The S0.5 context:

| Member | What it does |
|---|---|
| `id`, `version`, `manifest` | From the installed `syntax.json` |
| `signal` | Aborted when the extension starts stopping |
| `log` | `debug`, `info`, `warn`, `error(message, fields?)` with scalar fields only; lines become `extension.log` events attributed to the extension |
| `courses.register({ course, lessons })` | One course per course extension, registered under the extension id. `syntax build` writes this call. |
| `blocks.register(block)` | Registers `blockView(...)` output as `<extension id>:<block id>` |
| `screens.register(path, { title, component })` | A full screen at `#/x/<extension id>/<path>` |
| `commands.register(path, { title, run })` | A command palette entry |
| `asset(path)` | A URL for a package file. It is async (G11). |
| `onStop(cleanup)` | Extra cleanup when the extension stops |

Every `register` returns a `Registration` and is undone automatically when the extension stops. Later stages add members; existing members never change meaning.
