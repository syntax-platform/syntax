# Bundle budget check

A leaf tooling part for N63 and N64: the course editor will live in `src/site/edit/`, and a learner must never download it or pay for it in page size.

- `npm run build` runs `vite build --manifest`, then `scripts/check-bundle-budget.mjs`. The flag writes `dist/.vite/manifest.json` without touching `vite.config.ts`. CI runs `npm run build`, so it runs the check.
- The script walks the manifest from each entry. **Initial** is the entry and its static imports: what the first page load downloads. **Learner** adds every dynamic import, except one whose source is under `src/site/edit/`. Each total counts every JavaScript and CSS file once.
- A lazy import of an editor chunk is the one allowed door into the editor, so the walk stops there. Any editor chunk the walk still reaches fails the build.
- The manifest names only a chunk's first module, so a static import of editor code from outside the editor would hide inside a learner chunk. The script also reads every source file outside `src/site/edit/` and the tests, and fails on a static `import` or `export from` that resolves into it.
- `scripts/bundle-budget.json` holds today's two totals in bytes and a margin of 5 percent. A change that grows a learner page past the margin raises the number in that file in the same pull request, where a reviewer sees it.
- Every result is one JSON line with a level and an event name (`budget.ok`, `budget.over`, `budget.editor_reachable`, `budget.editor_static_import`).
- Rejected: gzip sizes (slower, and the ratio stays steady), a Vite plugin (needs `vite.config.ts`, which another slice is changing), a bundle analyser dependency (more than two counts need).
- Verified by hand: today's build passes; a probe file in `src/site/edit/` imported statically fails; an editor chunk added to the entry's static imports fails while the same chunk as a dynamic import passes.
