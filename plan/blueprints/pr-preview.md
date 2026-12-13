# A preview link on every pull request

The owner asked for a link to see a pull request without running it (2026-12-12, N82), and on 2026-12-14 said the previews belong on Infra, after the first version's links all gave GitHub's 404 page.

Why the first version never worked: this repository's own GitHub Pages serves the live site through a workflow, so the `gh-pages` branch it wrote to was never served. Every `/syntax/pr-<number>/` link was a 404 from the start.

- `.github/workflows/preview.yml` runs on pull requests into `next`. It builds the pull request with `VITE_BASE` set to the path of `<SYNTAX_INFRA_ORIGIN>/pr-<number>/`, and copies `dist` into `pr-<number>/` on the `gh-pages` branch of the Infra repository (`SYNTAX_INFRA_REPO`). GitHub Pages serves that branch.
- The two repository variables say where Infra is: `SYNTAX_INFRA_ORIGIN` (the https address) and `SYNTAX_INFRA_REPO` (owner/name). Infra moved to the owner's own account in N73, so today they are `https://i-am-drunk.github.io/syntax-infra` and `I-am-drunk/syntax-infra`. If Infra moves again, change the two variables, nothing else.
- The publish job writes with the deploy key `SYNTAX_INFRA_DEPLOY_KEY`, kept in the `syntax-infra` environment. The key has write access to the Infra repository only.
- It leaves one comment on the pull request with the link, and the landing, courses, make, open-source and changelog pages when the build has them. Each push updates the same comment.
- A merged pull request keeps its preview, so a link already sent to the owner still opens after the merge. A pull request closed without merging loses it. Only the newest 30 previews, by number, are kept.
- The build job runs the pull request's code with a read-only token and no secrets. Only the publish and remove jobs, which run no code from the pull request, see the key. Pull requests from forks get no preview.
- One preview job runs at a time, and a push that loses a race tries again, up to 5 times.
- Hash routing and the service worker's relative paths work under the `pr-<number>/` path.
- A preview is built like the Dev site: with the Clerk key of `vars.VITE_CLERK_PUBLISHABLE_KEY` (a test key, public by design) and `VITE_SYNTAX_CHANNEL=dev`, so it opens on the welcome and offers Try the Demo Account (N87). Clerk's test keys accept any address. Every preview is public, like the repository.

Verify: the pull request that makes this change previews itself; its link must open, not 404.
