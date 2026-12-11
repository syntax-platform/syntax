# One course core and one CI workflow

This tooling slice implements the shared core and CI parts of [N62](../design/monorepo.md). Release and deployment workflows belong to a separate slice.

- The website and Canvas use file dependencies on `packages/course` and keep their own lockfiles. npm links the core and builds it through `prepare` during website install. Bun copies the local package, so build it with npm before installing Canvas. The Canvas Docker builds use the repository as their context so they can build the same core.
- `.github/workflows/ci.yml` checks changes on pull requests into `next` and pushes to `next`. It exports no API. Its first job compares the event's base to the checked-out commit and returns three true or false outputs. A change in a consumer runs that consumer's checks. A core or CI change runs all three. A documentation-only change outside the packages skips all three. A new branch without a base checks the whole tree.
- The website builds and tests with npm. The core checks its types and tests with npm. Canvas uses its pinned Node and Bun versions for install, typecheck, lint, format, unused-code checks, build, one server test file and the unit test project. Bring the full suite back after the Canvas cut lands.
- Separate workflows would repeat the triggers and make a shared change harder to read in GitHub. One unconditional job would install and check every part on every change. One path check and three jobs preserve separate results.
- Verify the installs and commands from a clean checkout. Verify that a website, Canvas, core, CI and documentation path each select the expected jobs. This slice changes tooling on `next` and keeps older course imports working.
