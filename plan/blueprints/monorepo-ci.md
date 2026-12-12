# One course core and one CI workflow

This tooling slice implements the shared core and CI parts of [N62](../design/monorepo.md). Release and deployment workflows belong to a separate slice.

- The website uses a file dependency on `packages/course`. npm links the core and builds it through `prepare` during install. The core has its own vitest config, so its tests never pick up the website's.
- `.github/workflows/ci.yml` checks changes on pull requests into `next` and pushes to `next`. It exports no API. Its first job compares the event's base to the checked-out commit and returns two true or false outputs. A change in a consumer runs that consumer's checks. A core or CI change runs both. A documentation-only change outside the packages skips both. A new branch without a base checks the whole tree.
- The website builds and tests with npm. The core checks its types and tests with npm.
- Separate workflows would repeat the triggers and make a shared change harder to read in GitHub. One unconditional job would install and check every part on every change. One path check and two jobs preserve separate results.
- Verify the installs and commands from a clean checkout. Verify that a website, core, CI and documentation path each select the expected jobs. This slice changes tooling on `next` and keeps older course imports working.
