<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
# Syntax Create's workspace

This folder alone is under the GNU Affero General Public License v3.0 (`LICENSE`), because it adapts Doop's canvas code (https://github.com/kgoedecke/doop, commit `1707dd1f`, kept at `4df9f921:canvas/`). Each file adapted from Doop keeps Doop's copyright line and names the file it came from; `THIRD-PARTY-NOTICES.md` lists them.

Nothing outside this folder imports from it except through `index.ts`, mounted by `SiteApp.tsx` on `/create/edit/<id>`. `src/site/__tests__/workspace-boundary.test.ts` holds both rules. The plan is `plan/blueprints/create-workspace.md`; the decision is N169.
