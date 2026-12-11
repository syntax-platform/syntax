# RELEASE - doop

## Versioning (release-please)

`.github/workflows/release-please.yml` runs on every push to `main` and keeps a release PR open
driven by conventional commits (`release-please-config.json`,
`.release-please-manifest.json`):

- `.` (the web app) -> "chore(main): release x.y.z" bumps `package.json` + `CHANGELOG.md`;
  merging it creates the `vX.Y.Z` tag and a GitHub Release. Tag, notes and a Discord post
  (below) only - nothing is built or deployed from it.

The app is 0.x, so breaking changes bump the minor, not the major. With the default
`GITHUB_TOKEN` the release PR gets no CI run; a `RELEASE_PLEASE_TOKEN` PAT secret fixes that.

### Discord announcements

Every release is posted to Discord by `scripts/discord-release.ts`: one embed,
titled and linked to the GitHub Release, holding the version's `CHANGELOG.md` section with the PR
and commit links dropped, cut at Discord's 4,096-character limit with a count of the entries left
out, and no mentions allowed. It is posted by the `announce` job in
`release-please.yml`, run when release-please cuts the release. It is its own
job, so a failed post re-runs alone. It cannot hang off `release: published`: a release made
with `GITHUB_TOKEN` starts no other workflow.

The channel is the `DISCORD_RELEASE_WEBHOOK_URL` repo secret, a webhook made under the channel's
settings → Integrations → Webhooks, whose name and avatar the posts wear. Without it the jobs print
the message and post nothing. To preview a post, or to announce a release by hand, run
`node scripts/discord-release.ts --title 'Doop v0.15.0' --url <release page> --changelog CHANGELOG.md
--version 0.15.0`, with the variable set to post. Tests: `discordRelease.test.ts`.

## Self-hosted server (Docker)

No container release pipeline for the server app. Self-hosting is
`docker compose up` (`docker-compose.yml` + `Dockerfile`) - builds the app image locally, runs it
on port 4400 alongside a `postgres:16-alpine` container, and applies DB migrations at boot
(`server/db/index.ts`). CI (`ci.yml`) validates every push/PR to `main` (typecheck, lint,
format:check, build, test) but does not build or push a container image.
The CI build uses `bun run --bun build` to match the `oven/bun` Docker build stage,
where `node` commands run with Bun. Extension tests also build with both runtimes
and run the Bun-built archive under Node, including its nested runtime dependencies.

## Claude Desktop extension

`bun run build:claude-extension` packages `claude-extension/manifest.json`, the Doop logo,
license and pinned `mcp-remote` runtime into `public/claude-extension/doop.mcpb`. Both `dev`
and `build` run it automatically; Vite copies the download into the production `dist/`.
Connect AI → Claude offers a prefilled **Add to Claude** link for public HTTPS servers.
The shared endpoint check filters common local addresses while allowing public IPv6
and numeric-prefixed DNS names; the connecting client checks actual reachability.
Manual downloads remain a collapsed fallback for local browser sessions.
OAuth requests for consent open `/oauth/consent`. The approval screen resolves the client
from the authorize request in its own query, signed by the server; `/api/mcp-consent` handles
approval and denial through better-auth, for the signed-in account. This also supports other
MCP clients that request consent.

`tests/claudeExtension.server.test.ts` extracts the actual archive outside the repository and checks
tools, resources, OAuth and reconnecting against a fresh Doop server. Before releasing,
also install it in Claude Desktop on macOS and Windows. Installation, build and release
notes live in [`claude-extension/README.md`](../claude-extension/README.md). No directory
submission or publication is performed by the build.

## doop CLI (npm)

The doop CLI is the npm package `@doop-design/cli` (`bin`: `doop`), published by
`.github/workflows/publish-cli.yml`. `bun run pack:cli` (`scripts/pack-doop-cli.mjs`) writes the package to
`cli/dist`: the bundle Doop serves at `/cli/doop.mjs` (one build, `scripts/doop-cli-bundle.mjs`), its manifest
`cli/package.json`, `cli/README.md` and the `LICENSE` where the repository has one.

The CLI has its own version, in `cli/package.json`: it
is released when the CLI changes, not when the app's version does. `doop --version` prints it, from the npm
package and from the file a server serves alike.

To release: bump `version` in `cli/package.json`, merge, deploy the server if the CLI needs something new from
it, then push the tag `cli-v<version>`. The workflow checks the tag matches, packs, runs the packed CLI and
publishes. A manual run packs and uploads the package as an artifact without publishing. npm refuses a version
that is already published.

Publishing uses npm trusted publishing: the package's settings on npmjs.com name this repository and
`publish-cli.yml` as its trusted publisher, and no npm token is stored as a secret. npm's conditions
(docs.npmjs.com/trusted-publishers): a GitHub-hosted runner, which is why this job does not run on the self-hosted
ones; npm 11.5.1 or newer, which the workflow installs; and a `repository.url` in the manifest that is the
repository of the publishing workflow (`repository.url` in `cli/package.json`: moving the workflow to another
repository means changing it too). Published from a private repository, the package carries no provenance.

Done by hand, once: the `doop-design` organisation on npmjs.com; the first publish, since a trusted publisher is
set on a package that exists (`bun run pack:cli`, then `npm publish ./cli/dist --access public` signed in as an
owner of the organisation); and then, under the package's Settings → Trusted publishing, GitHub Actions with the
organisation `doop-design`, this repository and the workflow file `publish-cli.yml`, allowing `npm publish` (a
new configuration allows only `npm stage publish`, which waits for a maintainer's approval). A new configuration
expires unless its first publish succeeds within two days, so set it up just before the first tagged release.

## Other workflows

- `.github/workflows/cla.yml` - CLA sign-off check on PRs (AGPL-3.0 project, CLA-based
  contribution per `CLA.md` / `CONTRIBUTING.md`).
