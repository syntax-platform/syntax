# Author a .syntax mod

Use Node 24 or later and npm. The `syntax` executable comes from [the Syntax SDK release](https://github.com/syntax-platform/syntax-sdks/releases/tag/v0.3.0).

## Create a project

Install the CLI and scaffold a course.

```sh
npm install --global https://github.com/syntax-platform/syntax-sdks/releases/download/v0.3.0/syntax-cli-0.3.0.tgz
syntax create perpendicular-lines --kind course --id classroom.perpendicular-lines
cd perpendicular-lines
npm install
npm run typecheck
```

The starter has a manifest, a Vite configuration, a registration module, a React screen, and a stylesheet. For a tool, pass `--kind tool`. Add lesson files, CSS, and assets using standard Vite imports.

When developing the SDK itself, run `npm run pack:release` in the SDK checkout and point the scaffold at the local tarballs.

```sh
node packages/cli/dist/cli.js create ../perpendicular-lines --sdk-tarballs ./release-tarballs
```

## Run it in Syntax

```sh
syntax dev
```

Open **Extensions**, find **Local development**, and connect to the URL printed in the terminal. The active screen reloads after a successful build. The previous build stays available when the new code has an error.

When Chromium asks for loopback network access on Syntax Dev, allow it so the site can reach the local CLI. If you previously blocked it, change **Loopback network** in the site's browser settings and reconnect.

## Package and install

```sh
syntax pack --out perpendicular-lines.syntax
syntax check perpendicular-lines.syntax
```

Upload the file from **Extensions**, or enter an HTTPS download URL under **Install from URL**. The download host must allow cross-origin requests from Syntax. Review the mod name and version before installing, then open the course from **Library**.

Try the full course in Syntax Dev by pasting the [Analytic Geometry archive URL](https://syntax-platform.github.io/syntax-official-extensions/downloads/analytic-geometry-mpm2d.syntax) into **Install from URL**. The [course release](https://github.com/syntax-platform/syntax-official-extensions/releases/tag/analytic-geometry-mpm2d-v3.0.0) also provides the archive for direct upload.

The moving point, worked solution, and drawing workspace in [Component stories](/storybook/) show how the SDK components compose.
