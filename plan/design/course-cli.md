# The course command-line tool (`syntax`)

Written 2026-12-11 for the foundation track (N60, N66 item 6). A plan, not a decision: where the owner's words disagree, they win.

**Since 2026-12-13:** this plan's steps are ordered with the others in [create-build-order.md](create-build-order.md), and [create-system.md](create-system.md) wins where the two disagree (its section 11 lists every change).

## 0. The words this plan answers

The owner, dictated (read for sense):

- 2026-12-07: "we need to build something better than a sdk, with a cli TO MAKE IT SUPER EASY".
- 2026-12-11: "the most important thing is the canvas, cli, data PRIMITIVE SYSTEM, so, building the foundation pieces to make the later mcp".
- 2026-12-11: "Eventually we need to remove the SDK repo but not lose our progress ... the SDK is just not structurally rigid enough and we also need the CLI and tooling to make a strong author when we eventually make the MCP. A weak model, say when I give this to a teacher ... could one-shot it."
- 2026-12-11: courses are made "only through schema and through the things that we make as tool authors"; "the weak model could easily make courses with the skills, direction, schema, advice".
- 2026-12-11: "it should be .syntax" (N58).
- 2026-12-11: "we are not working on the mcp yet, we are building the foundations for the mcp".

Mods are a separate system for strong authors (N56, N57 item 3). This tool makes and manages courses. It does not build mods.

## 1. What the tool is for

Two users, one set of abilities.

1. **Strong authors now.** A person (or a capable AI in a terminal, such as Claude Code) who writes a course as a file, checks it, works out its answers, and sends it to their account. They want speed and exact errors.
2. **The MCP later.** Every command is one plain function in the course core or the server, and the command line is only a way to call it. When the MCP is built, its tools are the same functions with the same inputs and the same refusals (N57 item 2: "the MCP's tools are that list"; server README: "the MCP tools can later be thin calls into the same functions"). So each command is designed as if a weak model were calling it: small inputs, one answer, every problem listed at once with what to write instead.

Why a tool and not a library with documentation: instructions are skipped, so nothing quality depends on may be optional (design/agent-kit/THINKING.md, "The idea", the Vercel measure of 53% to 100%). The rules live in the core's checks, and the tool only exposes them. A plain SDK with documentation was rejected on 2026-12-07 (DECISIONS.md, the extension-system entry after line 899).

What it is not: not a way to build mods, not a dev server for code, not a second write path. Every change to a hosted course goes through the server's checked operations (N57 item 2, N62 item 4); the tool has no direct database access and no raw document upload that skips the operations.

## 2. Where it lives

- A new package in this monorepo, `packages/cli`, published as one command, `syntax` (npm name `@syntax-platform/syntax`, bin `syntax`). Install: `npm i -g @syntax-platform/syntax`, or `npx @syntax-platform/syntax check my-course.syntax` with nothing installed.
- It depends on `packages/course` and nothing else of the website. The course core keeps every rule; the CLI holds only argument reading, file reading and writing, printing, the sign-in flow and HTTP calls.
- The existing `syntax-course` bin in `packages/course/src/cli.ts` moves into `packages/cli` in T1 (below). The core's `bin` entry is removed so there is one command. Its command names are kept, so nothing written against it breaks (foundation.md section 5 lists `new`, `check`, `apply`, `ops`, `kinds`, `schema`).
- Why not its own repository: the owner asked for the SDK repository to become "a new repo" for something stronger. That was before N62 ("make this a monorepo within Syntax with just the course work"). The CLI shares the core's versions and tests with the server and the website; a separate repository would need the core published and pinned on every change, the same two-truths problem N57 rejected. The new home for the SDK's progress is therefore this monorepo, and section 7 says file by file what comes over. If the owner still wants a separate repository, the package can be split out with its history; nothing in this plan stops that.
- Node 22 or later, ESM, TypeScript built with `tsc` like the core. No CLI framework: `node:util` `parseArgs` is enough, as in syntax-sdks `packages/cli/src/cli.ts` (kept idea, section 7).

## 3. The `.syntax` file

### 3.1 Format

A `.syntax` file is the course document of the course core, as JSON, UTF-8, two-space indented, one course per file, named `<course-id>.syntax` (N58 item 1). It is exactly `Course` in `packages/course/src/doc.ts`:

```json
{
  "schemaVersion": 1,
  "kind": "course",
  "id": "slopes",
  "name": "Slopes",
  "levelSize": 4,
  "lessons": [
    {
      "id": "rise-over-run",
      "name": "Rise Over Run",
      "pages": [
        { "id": "intro", "kind": "text", "input": { "body": "Slope is how far up for each step across." } },
        { "id": "first-try", "kind": "keypad", "input": { "...": "the kind's own input" } }
      ]
    }
  ]
}
```

### 3.2 How it maps to the course core

| In the file | In the core | Checked by |
|---|---|---|
| The whole file | `Course` (zod, `doc.ts`) | `checkCourse` in `check.ts` |
| `schemaVersion` | `SCHEMA_VERSION` | `upgradeCourse` in `upgrade.ts` lifts older files and says what it changed |
| `lessons[]`, `pages[]` | `Lesson`, `Page` | ids unique, plain (`Id`) |
| `page.kind` | a `KindDeclaration` in the `KindRegistry` (`kinds.ts`, `parts/`) | unknown kinds are refused with the list of real ones |
| `page.input` | that kind's own schema | the kind's checks, with its fix words |
| Levels | not stored; `levelsOf` groups lessons by `levelSize` | cannot be wrong |
| Progress | never in the file (N57 item 4) | |

Kinds today: `text`, `choose-one`, `graph` (one of the designed graphs, `DESIGNED_GRAPHS`), `keypad`, `build-from-tiles`. A mod that adds a kind declares its schema and registers its renderer (N57 item 3); the CLI reads the same registry, so a new kind gets `check`, `kinds` and `schema` without CLI changes. Mod kinds are not loaded by the CLI in this plan (mods need the extension runtime, which the course system does not import); a page of an unknown kind is refused with "this kind comes from a mod; open the course in Syntax with the mod on". That stays a known gap, written in the record, not a silent pass.

### 3.3 What else opens

- `.syntaxcourse` and `.json` files still open (N58 item 2). `syntax check` reads them and suggests the new name.
- **Clash with the SDK's `.syntax`.** In syntax-sdks a `.syntax` file is a zipped mod bundle (`packages/vite-plugin/src/index.ts`, `packages/cli/src/archive.ts`). N58 gives the name to courses. So: the CLI reads the first bytes; a zip (`PK`) is refused with "this is a mod bundle from the old SDK, not a course; mods are not made with this tool". Mod bundles take `.syntaxmod` in the mods system (its own plan, not this one). Nothing already published on the hub is renamed by this plan.

## 4. Every command

Plain words first, then what it calls. Every command takes `--json`: it then prints one JSON object (`{ ok, problems?, result? }`) and nothing else, which is the shape an MCP tool returns later. Exit code 0 means done, 1 means refused with problems, 2 means the command was used wrongly.

### 4.1 On files (no account, no network)

| Command | What it does | Calls |
|---|---|---|
| `syntax new <id> "<Name>"` | Writes `<id>.syntax` with one lesson and one text page, already passing `check`. Refuses to overwrite. | `newCourse`, `checkCourse` |
| `syntax check <file>` | Lists every problem in one pass, each with where it is and what to write instead. Changes nothing. | `upgradeCourse`, `checkCourse` |
| `syntax work <file>` | Works out the answers of every keypad and tiles page with the maths library and writes them into the file, then checks it. The author never types an answer key. | `workCourse` (Cortex Compute Engine) |
| `syntax apply <file> <ops.json>` | Applies a list of named operations, writes the file, prints the undo. All or nothing. | `applyOps` |
| `syntax do <file> <op> '<args json>'` | One operation without an ops file, for a person typing. Same as `apply` with one item. | `applyOp` |
| `syntax ops` | Lists the operations, what each is for, and its arguments as JSON Schema. | `listOps` |
| `syntax kinds [kind]` | Prints the reference for every page kind, or one: what it takes, an example, advice. | `kindReference` |
| `syntax schema` | Prints the whole course format as JSON Schema, for editors and models. | `courseJsonSchema` |
| `syntax show <file>` | Prints the course as an outline: levels, lessons, pages, kinds. For a person to read. | `levelsOf` |

The operations today: `course.rename`, `course.describe`, `lesson.add`, `lesson.remove`, `lesson.restore`, `lesson.move`, `lesson.rename`, `page.add`, `page.remove`, `page.set`, and `batch`. New ones are added in the core, never in the CLI.

### 4.2 With an account (talks to the server)

| Command | What it does | Server route |
|---|---|---|
| `syntax login` | Opens the browser to Syntax, where you press Allow. Nothing to copy. | OAuth, section 5 |
| `syntax logout` | Forgets this computer's connection and ends it on the server. | `DELETE /api/connections/:id` |
| `syntax whoami` | Says who you are signed in as and to which Syntax. | `GET /api/courses` (identity from the token) |
| `syntax list` | Your courses, owned and shared, with your role. | `GET /api/courses` |
| `syntax pull <course-id>` | Saves the course as `<id>.syntax`, remembering its version in a small `.syntax-lock` beside it. | `GET /api/courses/:id` |
| `syntax push <file>` | First time: creates the course. After that: works out the operations between the remembered version and the file, sends them as one change with a one-line summary, and refuses with the core's fix if the server does. If someone else changed it first, it says so and asks you to pull. | `POST /api/courses`, `POST /api/courses/:id/ops` (409, 422) |
| `syntax history <course-id>` | The changes, newest first: who (person, CLI, AI), when, the summary. | `GET /api/courses/:id/changes` |
| `syntax undo <course-id> [version]` | Undoes your latest change, or a given one, as a new change. | `POST /api/courses/:id/undo` |
| `syntax publish <course-id>` | Publishes the current version for learners. Owner only. | `POST /api/courses/:id/publish` |
| `syntax open <course-id>` | Opens the course in Syntax Canvas in the browser. | `#/canvas/<course>` (canvas-in-syntax.md section 3) |

Sharing, people and link access are not commands in this plan. They are clicks in Syntax (canvas-in-syntax.md items 4 and 5, Your Courses tab), and sharing with a class takes the person's click (DECISIONS.md, the Studio item after line 899).

`push` sends operations, never a whole document, because the server has the final say on each change and stores the undo for each (N64 item 2). The diff from file to operations is a core function (`diffToOps`, new in T4), so Canvas and the MCP can use it too.

### 4.3 Later, not now

- `syntax walk <file>`: open each page in a real browser, answer right and wrong, reload, phone size, record it (THINKING.md Lock 3; the throwaway kit's walk, course-cli-plan.md step 3). Waits for the shared page renderer (canvas-in-syntax.md section 2 item 6).
- `syntax solve <file>`: work each question again from the question alone and stop on a disagreement with the key (THINKING.md, "Lock 3 as first written is not enough", 72 of 270). `work` already does this for keypad and tiles; choose-one about meaning needs a second model, which is MCP-era.
- The MCP itself. Not built (owner, 2026-12-11).

## 5. Signing in: allow in Syntax, no keys

The owner: AIs are connected "like signing in, with Allow", and "the people using this don't know what an API is" (N66 item 5). The server already has this flow for AI apps (server README, Auth), and the CLI is one of those apps.

1. `syntax login` finds the server at `SYNTAX_SERVER_URL` (default: the public Syntax server; `--server` for a local one, `http://localhost:8787`).
2. It reads `/.well-known/oauth-authorization-server` and registers once at `POST /oauth/register` as "Syntax command line", with a loopback redirect `http://127.0.0.1:<random port>/callback`. The server already accepts `http` to localhost (`server/src/oauth.ts`, the localhost check), as RFC 8252 asks for native apps.
3. It starts a one-request listener on that port, opens the browser to `/oauth/authorize` with PKCE (S256), and prints the address too, in case no browser opens.
4. The person is in Syntax, signed in with Clerk, and sees "Let Syntax command line work on your courses?" with Allow (the approval screen at `/#/connect`, which the server README says is still owed by the website).
5. The browser comes back to the listener with a one-use code; the CLI trades it at `POST /oauth/token` for a one-hour access token and a 30-day refresh token, rotated on use.
6. Tokens are kept in the person's config folder (`%APPDATA%\syntax\auth.json`, `~/.config/syntax/auth.json`), readable only by them, one entry per server. Never in the project folder, never printed.
7. Every call sends `Authorization: Bearer <token>` and `X-Syntax-Actor: cli`, so the change log shows the CLI as the actor (server README). The person sees and removes the connection in Your Account like any AI (`GET/DELETE /api/connections`).

No API keys anywhere: N65's API-keys tab was rejected with its plan, and the server stores only hashes of codes and tokens. A machine with no browser (a CI job) is not served in this plan; the honest gap is a device code flow on the server, recorded as a later server PR.

## 6. How a course is checked, so a weak model's mistakes are refused with a fix

The checks are the core's; the CLI's job is to run all of them and print them so a model can repair in one go (course-cli-plan.md, "Every problem comes back in one list, each saying what to write"; THINKING.md Lock 2).

Layers, in order, all reported together where they can be:

1. **Readable.** Not JSON, or a mod bundle (section 3.3): one message, stop.
2. **Upgrade.** An older `schemaVersion` is lifted and each change is printed (`upgradeCourse`).
3. **Shape.** zod against `Course`; each issue becomes a path like `lessons[2].pages[0].input.options` and the schema's own message ("An id is lowercase letters and digits joined by hyphens, like \"rise-over-run\".").
4. **Kind.** Each page's input against its kind's declaration. The declarations close whole families of mistakes so they cannot be written at all (THINKING.md Lock 1):
   - keypad and tiles pages refuse any field named like an answer; the answer is worked out from `sameAs` (course-cli-plan.md, the table of kinds);
   - choose-one's `answer` must be one of its option ids, and a bad id is refused with the real ids listed;
   - a graph page names a designed graph, never coefficients.
5. **Work.** `work` solves keypad and tiles with the Cortex Compute Engine; a question that cannot be worked out is refused with what to change (`workCourse` problems). "Could not be judged" is a problem, not a pass.
6. **Course.** Unique ids across the course, no empty lesson, names within length.

Each problem is `{ at, message }` today. T2 adds `fix` (what to write instead, as words or a JSON patch the model can copy) and `code` (stable, so the exam can count kinds of mistake), in the core's `Problem` type, not the CLI. The server returns the same shape in its 422, so a refusal from `push` reads exactly like one from `check`.

Rules that come from the research and bind the CLI:

- **Nothing optional.** `push` runs `check` and `work` first and refuses on any problem; there is no `--force` (THINKING.md, the 56% figure).
- **Room to think.** The file allows the model to write a page in its own words and fix it; the CLI never demands one-shot perfect output, it demands a passing file (THINKING.md, "Lock 1 has a cost", 19.7% down to 11%).
- **Correctness over form.** A passing check is not a benchmark (course-cli-plan.md, "A count of passed checks is not the benchmark"); the exam is separate and later.
- **Fix the piece, not the words.** When a model keeps failing a check, the declaration or the check changes, never a longer instruction (course-cli-plan.md, last paragraph; THINKING.md Lock 4).

## 7. What moves over from syntax-sdks, and what is dropped

syntax-sdks (two commits, `ec82f2a` "feat(sdk): add v3 authoring tools and learning components") is a mod SDK: a v3 manifest, a host bridge, a Vite plugin that zips a mod into `.syntax`, a CLI to scaffold, serve and pack mods, and component libraries. Its "course" is a mod of kind `course` written as React code. That is the structure the owner called not rigid enough: a course written as code cannot be checked. So the course-making part is replaced by the course document, and the rest goes to its right home. Nothing is deleted from that repository by this plan; it is archived only after every "moves" row below is merged.

| syntax-sdks file | Goes to | Why |
|---|---|---|
| `packages/cli/src/cli.ts` | Ideas kept in `packages/cli/src/main.ts`: `parseArgs`, one help text, errors as plain sentences | Small and right; commands are replaced |
| `packages/cli/src/create.ts` (`create --kind course|tool`) | Dropped for courses; `syntax new` writes a `.syntax` file instead. The tool scaffold moves to the mods system | A course is data, not a Vite project |
| `packages/cli/src/dev.ts` (SSE dev server for mods) | Mods system | Mods only |
| `packages/cli/src/archive.ts` (`checkMod`, `packDirectory`, export checks with es-module-lexer) | Mods system, as `.syntaxmod` | Mods only; its bundle check is good work to keep there |
| `packages/cli/src/api.ts` (`@syntax/cli/api`, programmatic API) | Idea kept: `packages/cli` exports each command as a function, the future MCP's door | Same reason as section 1 |
| `packages/cli/tests/authoring.test.mjs` | Its cases for `create`/`pack` move with the mods code; the pattern (run the built CLI in a temp folder) is reused for T1's tests | |
| `packages/sdk/src/manifest.ts`, `types.ts`, `bundle.ts`, `hostBridge.tsx`, `index.ts`, `tests/sdk.test.mjs` | Mods system (the v3 runtime is already in Syntax, commit `ae69a089`); compared line by line there and only what is missing is ported | Mods only |
| `packages/sdk` types `CourseProgress`, `ModProgressStore` | Dropped; progress lives in its own store keyed by course ids (N57 item 4) | |
| `packages/vite-plugin/src/index.ts` | Mods system | Mods only |
| `packages/ui/src/core/*` (`ChoiceGroup`, `LessonShell`, `SequenceBuilder`, `WorkedSteps`, `StepLedger`, `ExplanationModal`, `CoursePath`, `Primitives`) | Reference for the shared page renderer (canvas-in-syntax.md section 2 item 6, track P). The player goes back to the approved Stable design, so these are read for behaviour, not copied wholesale | The course page is the original's (N56 item 1) |
| `packages/ui/src/math/graph/*` (`BrilliantGraph`, layers, `useHandlePhysics`, `telophase`, `labelLayout`, `tokens`, `math`) | Into the website's graph under a Syntax name, as the renderer of the `graph` kind; the tuned graph is kept (N13 as amended in DECISIONS.md line 716) | The owner's graph; the name must change (reference-study rules) |
| `packages/ui/src/math/MathText.tsx`, `MathInput.tsx`, `mathParser.ts` | Compared with the core's keypad (`parts/keypad/*`, `work/maths.ts`); the core's judge wins (one library, Cortex, course-cli-plan.md "Marking"). Only rendering pieces missing from the website come over | One maths path |
| `packages/ui/src/sema/*` | Already in Syntax (`src/mascot/`); diffed, nothing new expected | |
| `packages/ui/src/walkthrough/*` and Storybook's walkthrough fixtures | Official extensions (video walkthroughs are an extension per AGENTS.md) | Not core |
| `packages/draw/*` | Official extensions (Pen Studio) | Not core |
| `apps/storybook/*` | Dropped as a separate app; its browser checks (`tests/learning.spec.ts`) become cases for the shared renderer's tests | One catalogue, in Syntax |
| `scripts/pack-release.mjs`, `release-tarballs/`, `*.tgz` | Dropped; `packages/cli` publishes through the monorepo's release-please (memory: changelog from a library) | |
| `scripts/measure-draw.mjs` | With `packages/draw` | |
| `.github/workflows/*` | Dropped; the monorepo's CI runs `packages/cli` tests | Release workflows are not touched by this plan |
| `README.md`, `tsconfig.base.json`, `package.json` | Dropped after the move; `packages/cli/README.md` is new | |

Every "Mods system" and "Official extensions" row is a move into that home's own plan; this plan only records where each file goes so none is lost. T7 below writes the check that every row is done.

## 8. Build order, small PRs, each ending in something to run

| PR | What | Run at the end |
|---|---|---|
| T1 | `packages/cli` with the file commands of 4.1 moved from the core's `cli.ts` (kept names), `--json`, exit codes, tests running the built bin in a temp folder. Core's `bin` removed. | `npx syntax new slopes "Slopes" && npx syntax check slopes.syntax` |
| T2 | `fix` and `code` on every core `Problem`; every existing check given its fix words; `syntax check --json` prints them | Break a file on purpose and read the fixes |
| T3 | `do`, `show`, the mod-bundle refusal and `.syntaxcourse`/`.json` reading | `syntax show slopes.syntax` |
| T4 | `diffToOps` in the core, with tests that diff then apply gives back the same course | `syntax push --dry-run` prints the operations |
| T5 | `login`, `logout`, `whoami` against the local server, loopback OAuth, token file | `syntax login --server http://localhost:8787` then `syntax whoami` (needs the website's `/#/connect`; until it lands, a test page in the server's tests) |
| T6 | `list`, `pull`, `push`, `history`, `undo`, `publish`, `open` | Push a course, edit it in Canvas, `syntax history` shows both actors |
| T7 | The SDK move table as a checked list in `packages/cli/README.md`, each row linked to its PR; `npm publish` through release-please | `npx @syntax-platform/syntax --help` from npm |
| T8 | First small-model trial: one weak model gets `syntax kinds`, `syntax schema` and `check`, makes one slope lesson with keypad or tiles (course-cli-plan.md, "First slice"); record calls, seconds, fixes needed | The record in `plan/` |

`walk` and `solve` follow the shared renderer; the MCP follows the owner's go.

## 9. Rejected

- A separate repository for the CLI now (two copies of the core's version; N62).
- A course written as code or a Vite project (cannot be checked; the SDK's weakness).
- API keys or a key to paste (N66 item 5; N65 rejected).
- `push` sending a whole document (skips per-change undo and checks; N64 item 2).
- A `--force` past failed checks (THINKING.md).
- The CLI loading mods to check mod kinds (the course system does not import the extension runtime; N57 item 3).
- Keeping mathjs from the throwaway kit (one maths library, Cortex).
