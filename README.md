<p align="center">
  <a href="https://syntax-platform.github.io/syntax/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="app/public/assets/syntax-pixel-banner-dark-animated.png" />
      <source media="(prefers-color-scheme: light)" srcset="app/public/assets/syntax-pixel-banner-light-animated.png" />
      <img alt="Syntax" src="app/public/assets/syntax-pixel-banner-light.png" width="100%" />
    </picture>
  </a>
</p>

<h1 align="center">Syntax</h1>

<p align="center">An open-source, extensible browser workspace and learning platform.</p>

<p align="center">
  <a href="https://syntax-platform.github.io/syntax/"><img src="https://img.shields.io/badge/Launch_Syntax-456dff?style=for-the-badge" alt="Launch Syntax" /></a>
  <a href="https://syntax-platform.github.io/syntax-dev/"><img src="https://img.shields.io/badge/Syntax_Dev-1c1c1c?style=for-the-badge" alt="Syntax Dev" /></a>
  <a href="https://github.com/syntax-platform/syntax-sdks"><img src="https://img.shields.io/badge/SDKs-141414?style=for-the-badge&logo=typescript&logoColor=white" alt="Syntax SDKs" /></a>
  <a href="https://github.com/syntax-platform/syntax-official-extensions"><img src="https://img.shields.io/badge/Official_Extensions-141414?style=for-the-badge&logo=github&logoColor=white" alt="Official Extensions" /></a>
  <a href="https://syntax-platform.github.io/syntax-community/"><img src="https://img.shields.io/badge/Community_Hub-141414?style=for-the-badge" alt="Community Hub" /></a>
  <a href="https://github.com/syntax-platform/syntax/releases"><img src="https://img.shields.io/badge/Releases-141414?style=for-the-badge&logo=github&logoColor=white" alt="Releases" /></a>
</p>

Syntax is a browser-native workspace built around isolated mods and courses. Study tools, interactive engines, and lessons install into the workspace without being hardcoded into the core app.

## What is included

- **Core workspace shell**: Routing, Library, Mods manager (drag-and-drop `.syntax` bundles, URL install, and live local dev reload), command palette (`Ctrl+K` / `Cmd+K`), and rolling docs.
- **Native mod runtime and official SDKs**: Full multi-file courses and mods run natively with shared live libraries (`@syntax/ui`, `@syntax/ui/math`, `@syntax/draw`), error-boundary isolation, tracked cleanup on disable, and Safe Mode recovery (`?safeMode=1`). Stable continues to support legacy v1 extensions cleanly.
- **Accounts and sync**: Clerk authentication with cross-device preferences and legacy extension sync, plus workspace backup export and import. V3 packages and their data are stored in the local workspace.
- **Sema**: Built-in companion that sits alongside the workspace.

## Ecosystem

| Repository | Purpose |
| :--- | :--- |
| [`syntax`](https://github.com/syntax-platform/syntax) | Core web workspace, shell, Clerk sync, Library, Mods manager, and rolling docs |
| [`syntax-sdks`](https://github.com/syntax-platform/syntax-sdks) | Official SDK and library monorepo (`@syntax/sdk`, `@syntax/ui`, `@syntax/ui/math`, `@syntax/draw`, `@syntax/vite-plugin`, `@syntax/cli`, and Storybook) |
| [`syntax-official-extensions`](https://github.com/syntax-platform/syntax-official-extensions) | First-party courses and mods built with `syntax-sdks` (such as Analytic Geometry MPM2D) |
| [`syntax-community`](https://github.com/syntax-platform/syntax-community) | Community discovery catalog |
| [`syntax-dev`](https://github.com/syntax-platform/syntax-dev) | Nightly / Dev deployment target |
| [`syntax-beta`](https://github.com/syntax-platform/syntax-beta) | Beta deployment target |
| [`syntax-infra`](https://github.com/syntax-platform/syntax-infra) | PR preview deployment target |

## Development

```bash
git clone https://github.com/syntax-platform/syntax.git
cd syntax
pnpm install
pnpm dev
```

The repository is a pnpm workspace: the website is in `app/`, the docs site in `docs-site/`, and libraries go in `packages/`. Useful scripts, all run from the root:

- `pnpm test:unit`: Run Node unit tests for manifest validation, semver, stores, services, and documents.
- `pnpm test:e2e`: Run the Chromium end-to-end suite. See the [browser test guide](tests/e2e/README.md) for Firefox and the published course.
- `pnpm test:parity`: Check that the original app matches itself exactly (see `tests/parity/README.md`).
- `pnpm build`: Type-check (`tsc -b`) and build the production bundle into `app/dist`.

## Contributing

Bug reports, focused pull requests, and community mods are welcome. Open an issue before starting large architectural changes.

## License

MIT.
