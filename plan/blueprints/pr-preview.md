# A preview link on every pull request

The owner asked for a link to see a pull request without running it (2026-12-12, N71). This slice adds one workflow and changes no website code.

- `.github/workflows/preview.yml` runs on pull requests into `next`. It builds the pull request with `VITE_BASE=/<repo>/pr-<number>/`, the base `vite.config.ts` already reads, and copies `dist` into `pr-<number>/` on the `gh-pages` branch. GitHub Pages serves that branch.
- It leaves one comment on the pull request with the link, and the landing, courses, make, open-source and changelog pages when the build has them. Each push updates the same comment instead of adding another.
- Closing or merging the pull request removes its folder.
- The build job runs the pull request's code with a read-only token. Only the publish job, which runs no code from the pull request, can write. Pull requests from forks get no preview, since their token cannot write.
- One preview job runs at a time, so two pushes to `gh-pages` never race.
- `ci.yml` and `release.yml` are untouched.
- Hash routing and the service worker's relative paths work under the `pr-<number>/` path.
- Sign in may not work on a preview, because Clerk only allows the addresses it was set up with. Every preview is public, like the repository.
- Pages has to be set once by the owner: Settings, Pages, Source "Deploy from a branch", branch `gh-pages`, folder `/ (root)`.

Verify: the workflow parses, a build with the preview base points its scripts and styles at `/<repo>/pr-<number>/`, and the comment text is built as intended. The first real run happens on GitHub.
