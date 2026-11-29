> Detailed design spec. Where this file and docs/v1/DECISIONS.md differ, DECISIONS.md wins.

# Design 09: AI authoring foundation

Design lead: AI authoring foundation of Syntax Extensions V1 (locked course structure, easy interactivity, practices enforced by tooling, docs and agent skills, small-model evaluation).
Status: proposal for critique. Date: 2026-11-29.
Ranking used for every trade-off: functionality, then reliability, then simplicity, then extensibility, with **ease of implementation for a small model** treated as a top concern inside each of those (brief 0.2).

---

## 0. Summary of decisions

The goal is that a small, cheap model talking to an MCP server builds a correct, highly interactive course on the first or second try. The design gets there by removing decisions the model would get wrong, making the remaining decisions typed and checked, and measuring the result.

| # | Decision | Why it helps a small model |
|---|---|---|
| 1 | **The host owns the structure, the project owns content.** Course shell, outline shape, lesson player, page layout, attempt policy, persistence, sounds and grading protocol live in host libraries. A course project holds only `syntax.json`, `src/course.ts`, lesson files, optional blocks and optional styles. | The hard, bug-prone code is never written by the model. |
| 2 | **One authoring surface, one way to do each thing.** At most two import lines per lesson (`@syntax/lesson`, `@syntax/ui/math`). Every fact is written once (course id and title only in `syntax.json`; lesson id only in `course.ts` and the file name). | Fewer places to be inconsistent; nothing to keep in sync. |
| 3 | **Recipes.** `syntax add lesson --recipe concept|practice|review|catch-up|mock` and `syntax add problem --type <block>` write skeletons that follow the original MPM2D lesson arc. The model fills placeholders; `syntax check` lists each unfilled one. | The model fills in proven shapes instead of inventing them. |
| 4 | **An interactivity ladder with three rungs**: configure a block (most cases), compose blocks on a page with typed page variables, or write a new block from a pre-wired template. | The common path is a few lines; the rare path starts from working code. |
| 5 | **A smaller block contract** than design 04: 10 required fields instead of about 21, `state` plus `setState` by default, typed actions optional, grade helpers, one file for logic and one for the view, registration by folder. | Fewer concepts, no wiring, familiar React vocabulary. |
| 6 | **No cross-references in content.** `correct: true` sits on the option; math answers are written the way a learner types them (`'3/4'`, `'(2, 3)'`, `'y = -4/3x + 3'`) and parsed by the same parser that grades. | Removes the most common class of content bugs by construction. |
| 7 | **`syntax check` enforces practices** with readable `UPPER_SNAKE` codes (design 08's rule, replacing the earlier numeric codes), exact locations, the actual value found, a literal fix, and machine-applicable `fix.edits`. Suppressions (`@ts-ignore`, `as any`, rule disables) are errors in course code. | One step from diagnostic to fix; no way to "fix" a check by silencing it. |
| 8 | **Every recurring failure from the session history becomes a rule** (section 6) with a named enforcement point: a type, a check code, a test, a template, or a skill line, in that order of preference. | The tooling remembers the lessons, not the model. |
| 9 | **Docs and skills ship with the CLI.** Fumadocs public docs in `syntax-sdks/apps/docs`; agent skills in `syntax-sdks/skills/` (public source, excluded from the site), published inside `@syntax/cli` so their version always matches the tools, readable offline through `syntax docs <topic>` and as MCP resources. Each skill is under 150 lines and every code sample in docs and skills is compiled and tested in CI. | Small context windows; no stale guidance. |
| 10 | **A repeatable small-model benchmark** (`syntax-sdks/bench/`) of 24 tasks in four tiers, scored by `syntax check`, `syntax test`, task assertions, screenshots and a one-step-fix rate per diagnostic code. Failures feed back in a fixed order: make the error impossible, make it auto-fixable, improve the message, improve the template, and only then improve the docs. | The design is judged by small models actually succeeding, dozens of times. |

---

## 1. The end experience first

Owner rule 0.1: write what the person sees before designing internals. The "person" here is a small model with an MCP connection (later, a model in the browser), and behind it a student or teacher who typed one request.

### 1.1 Happy path: "Make me a short course on balancing chemical equations"

1. The model calls `syntax_create({ kind: 'course', template: 'starter', name: 'Balancing Equations' })`. It receives the file list and the next step: "Read AGENTS.md. Run syntax_check after every edit."
2. It reads `AGENTS.md` (about 50 lines, section 7.3) and calls `syntax_blocks()`, which returns the block catalogue in under 4,000 tokens: one line per block, its props as compact JSON Schema, and one example each.
3. It plans three lessons and calls `syntax_add({ what: 'lesson', id: 'what-is-a-reaction', title: 'What is a reaction?', recipe: 'concept' })` three times. Each call writes `src/lessons/<id>.ts` with the concept arc (explore, choice, worked example, two practice problems, three checks) full of `TODO` placeholders, and adds one line to `src/course.ts`.
4. It fills the placeholders, writing plain TypeScript object literals: prompts, options with `correct: true`, feedback for every wrong option, explanations.
5. It calls `syntax_check()`. The result has 2 diagnostics, each with a code, a line, the value found, and a literal fix with `fix.edits`. The model applies the edits. The next check is clean.
6. Lesson 2 needs a balance scale the learner tips by adding molecules. No block does that. The model loads the `create-a-block` skill and calls `syntax_add({ what: 'block', id: 'balance-scale', kind: 'answer' })`. It gets `src/blocks/balance-scale/block.ts` and `view.tsx`, a working "dial to a target" block that already passes every test. It edits the props, state, grade, describe lines and view.
7. It calls `syntax_test()`. Every problem is proven: the untouched state is not correct, the revealed solution is correct, every authored wrong answer shows its feedback, and the page renders at desktop and phone width in light and dark mode. One failure: the block's example starts in a solved state. The diagnostic says so and gives the fix. It fixes it.
8. It calls `syntax_inspect({ page: 'what-is-a-reaction/3', screenshot: true })` to see the page and read its scene description, then `syntax_build()`.
9. The person gets a `.syntax` file and a link that opens the course in Syntax.

Target: steps 1 to 9 with a Tier A or B task in under 15 tool calls (section 8.5).

### 1.2 What the model never has to do

Write a lesson player, a Check button, a progress bar, an attempt counter, a resume system, a sound call for correct or incorrect, a layout grid, a dark mode, a mobile layout, a registration call, a Vite config, a test file for an ordinary problem, or a manifest field that repeats another fact. Each of those was a source of failure in earlier attempts (section 6).

### 1.3 Failure path the model can recover from in one step

| What the model did | What it sees | One-step fix |
|---|---|---|
| Invented a prop: `choice({ options, answer: 2 })` | `CONTENT_PROP_UNKNOWN src/lessons/what-is-a-reaction.ts:31:5 choice has no prop "answer". Mark the right option with correct: true instead.` plus `fix.edits` that removes `answer` and adds `correct: true` to option 3 | apply edits |
| Imported a block that does not exist: `multipleChoice` | `CODE_EXPORT_UNKNOWN ... "@syntax/lesson" has no export named multipleChoice. Did you mean multiChoice?` plus edit | apply edit |
| Wrote two correct options in `choice` | `CONTENT_CHOICE_CORRECT_COUNT ... choice needs exactly 1 option with correct: true and has 2 (options 1 and 3). Use multiChoice for several correct options.` | change factory |
| Put `document.querySelector` in a view | `CODE_DOM_QUERY ... Use a React ref instead. Example: const el = useRef<HTMLDivElement>(null)` | edit |
| Left a TODO | `CONTENT_TODO ... prompt is still a placeholder.` | write the prompt |
| Wrote `y = 4/3x + 1` as the answer when the explanation says `-4/3` | `TEST_SOLUTION_DISAGREES ... the answer y = 4/3x + 1 has slope 4/3, but the explanation's last math line has slope -4/3.` (warning, heuristic, section 5.4) | fix whichever is wrong |

---

## 2. Evidence and reconciliation

### 2.1 What I read

- Brief sections 0 to 8, especially 0, 0.1, 0.2.
- Designs 04 (content and blocks) in full, 05 (packaging and tooling) sections 0 to 12, 01 (runtime) sections 1, 5 and 10.7, 02 (API) sections 0, 5.6, 5.13, 6 and 8, 08 (experience and logging) sections 3.3, 5, 6.1 to 6.2 and 7.
- Prior authoring sessions and design questions.
- Original code at commit `eb8d860`: `src/mpm2d/pageTypes.ts` (265 lines), `mathParser.ts:20-60` (answer specs), `data/unit2Course.ts`, file sizes of the whole `src/mpm2d` tree (44,783 lines), `pageTypes.ts:221-254` (the draw regex).
- The v3 course release branch: `plugins/analytic-geometry-mpm2d/src/course.css` is 107 lines.
- `syntax/docs/extensions/MASTER-PLAN.md:154`: "The docs build initially failed because it rewrote placeholders that were already inside inline code. The generated course also failed to compile because its saved state and screen metadata did not match the host contract."

External conventions I rely on from prior knowledge and did not re-read in this session (marked unverified): the Agent Skills `SKILL.md` format (YAML front matter with `name` and `description`, body loaded on demand), Next.js and SvelteKit fixed file names (`page.tsx`, `+page.svelte`), LSP code actions as text edits, ESLint flat config rule naming.

### 2.2 Conflicts between existing designs, resolved here

A small model is hurt most by inconsistency. The designs disagree on several author-facing names; this design picks one of each and the owning leads should adopt it or argue back.

| Topic | 02 | 04 | 05 | 08 | This design |
|---|---|---|---|---|---|
| Diagnostic codes | `SERVICE_CONFLICT` style | Numeric codes | Numeric codes | `CHECK_PROPS_INVALID` | **`UPPER_SNAKE` with area prefix** (08). Readable codes are self-explanatory to a model; numbers need a lookup. |
| Lesson file location | `src/lessons/balance.ts` | `src/units/01-x/lessons/01-slug.lesson.ts` | `src/lessons/<id>.ts`, no numeric prefixes | `src/lessons/04.ts` in an example | **`src/lessons/<id>.ts`** (05). Flat, order lives in `course.ts`. |
| Lesson loading | `load: () => import()` | `load: () => import()` | course imports each lesson | | **`lesson({ id, title })`**; the build resolves `src/lessons/<id>.ts` (section 3.3). |
| Outline names | `chapters` | `units` | `units` | | **`units`** |
| Block files | inline in entry | `logic.ts` + `index.tsx` | `<id>.block.ts` + `<Name>.tsx` + stories + css | | **`src/blocks/<id>/block.ts` + `view.tsx`** (+ optional `styles.css`), fixed names (section 4.4). |
| Block contract | `schema, component, grade(props, answer), solution, describe(): string` | reducer contract, about 21 members | | | **Answer-style state with optional actions** (section 4.3). Reconciles 02 and 04. |
| Block registration | `ctx.blocks.register(...)` | `registerBlock` from entry | `syntax add block` edits `main.ts` | | **Automatic by folder** for course blocks; explicit `ctx.blocks.register` stays for tools. |
| Content factories | `block(Def, props)` | bundled `@syntax/blocks/content` | | | **One import path per library**: `choice(...)` from `@syntax/lesson`. Block versions come from the compile-time library version the build already records (01 decision 3), not from bundled factories (section 4.6). |
| Entry file | `src/index.ts` with `defineExtension` | | `src/main.ts` with `defineExtension` | | **`src/main.ts` optional for courses**: when absent, the build generates the entry (course plus blocks). |
| Choice correctness | `correct: ['a']` | `correct: 'c'` (id) | `correctId` | | **`correct: true` on the option** (section 4.2). |
| Component file casing | | | PascalCase component files (`FILE_COMPONENT_CASE`) | | **kebab-case for every file and folder**. One rule instead of two. |

---

## 3. Locked structure

### 3.1 What is locked, what is configurable, what is free

"Locked" means the host owns it and the project does not contain it. The owner's model (qa.md, 2026-11-28 05:22): "one host-provided Syntax package with the default course and UI building blocks, plus full freedom to override or diverge anywhere." Locking is therefore not a prison; it is a default so good that small models never need to leave it, with every exit visible to the tools.

| Layer | Locked (host libraries own it) | Configurable (typed options) | Free (escape hatch, and what the tools require) |
|---|---|---|---|
| Course shell | Library card, course home with the level path (moved `DivergingLevelPath`), routes, install and update | `syntax.json` name, icon, cover, description; unit `label` and `title`; lesson completion color | Extra screens through `src/main.ts` (tool API). Check notes `PROJECT_CUSTOM_ENTRY` (info) so reviewers see it. |
| Outline | course, unit, lesson tree; ids; lesson kinds `lesson`, `review`, `catch-up`, `practice`, `mock` | catch-up `supports` and `branch`, `minutes`, `skillTag` | none needed |
| Lesson | `pages` then `checks` then optional `practice`; one problem per page | attempt `policy` per lesson | `custom({ id, component, test })`: any React page. `test` is required (`CONTENT_CUSTOM_PAGE_UNTESTED`, error). |
| Problem | `prompt`, `figure`, `answer`, `explanation`, `hints`, `nudge`, `draw`; the attempt state machine (04 section 6.2) | which blocks, all text | none needed |
| Player | header, progress, footer, Check, Try again, Continue, feedback, Why?, hints menu, sounds, Sema reactions, draw split view, resume, completion | `player: { xp }`, `policy` | slots and whole-player replacement (04 section 6.6). Check notes `PLAYER_CUSTOMIZED` (info). Skills never suggest it. |
| Page layout | one content column, figure placement, answer placement, mobile layout, light and dark | `draw: true`, `show: 'draw-open'` | inside a block view, any layout |
| Blocks | the contract, file layout, registration, error boundary, persistence, test harness | props | a new block: any React and any library inside `view.tsx` |
| Styles | design tokens and the moved player and block stylesheets (`mpm2dBrilliant.css` split, not rewritten) | course `src/styles.css` and block `styles.css`, scoped by the host (01 section 10.7) | global CSS: tools only, never courses (`STYLE_GLOBAL_IN_COURSE`, error) |
| Patching | | | Courses may use `ctx.patch` through `src/main.ts`; check notes `CODE_PATCH_IN_COURSE` (info). Small-model skills never mention patching. |

**On patching and small models (brief 0.2).** Patching (02 section 6) is the right tool for tool authors who change Syntax itself. For a small model building a course it is a trap: it targets component internals the model cannot see, it fails at runtime instead of at check time, and two patches can conflict. The course template therefore has no `main.ts`, the skills do not teach patching, and every patch in a course is reported. This keeps the full power (functionality first) while keeping it off the small-model path (reliability second).

### 3.2 The authoring surface

Everything a lesson file can use comes from two modules. Names below are this design's proposal; the API lead owns final package names (01 lists `@syntax/ui/math` and `@syntax/blocks` as host modules; `@syntax/lesson` must be added, see section 11).

```ts
// @syntax/lesson : the whole course-authoring surface
export function defineCourse(c: { units: Unit[]; policy?: Partial<AttemptPolicy>; player?: { xp?: boolean }; xp?: Partial<Record<Difficulty, number>> }): Course
export function unit(u: { id: Id; title: string; label?: string; lessons: LessonEntry[] }): Unit
export function lesson(l: { id: Id; title: string; subtitle?: string; kind?: LessonKind; supports?: Id; branch?: 'left' | 'right'; minutes?: number; color?: string }): LessonEntry
export function defineLesson(l: { pages: PageNode[]; checks?: PageNode[]; practice?: PracticeSet; policy?: Partial<AttemptPolicy> }): Lesson

export function page<V extends Vars = {}>(p: { id: Id; vars?: V; draw?: boolean; source?: string; blocks: BlockNode[] | ((vars: V) => BlockNode[]) }): PageNode
export function problem(p: {
  id: Id
  prompt: Rich | BlockNode[]
  answer: BlockNode | Part[]
  explanation: Rich | ExplanationStep[]          // required for graded problems
  figure?: BlockNode
  hints?: Rich[]
  nudge?: Rich
  draw?: boolean
  show?: 'always' | 'after-solve' | 'draw-open'
  difficulty?: Difficulty
  source?: string
}): PageNode
export function part(p: { id: Id; label: string; prompt: Rich; answer: BlockNode; result: Rich; figure?: BlockNode }): Part
export function custom(p: { id: Id; component: ComponentType<CustomPageProps>; test: (driver: PageDriver) => Promise<void> }): PageNode

// Core block factories (implementations in @syntax/blocks, re-exported so a lesson needs one import)
export { text, image, conceptBox, worked, stepsFigure, video, table, slider } from '@syntax/blocks'
export { choice, multiChoice, order, textInput, fillBlanks, match, categorize, tileSlots } from '@syntax/blocks'

// Block authoring (used only in src/blocks/<id>/)
export { defineBlock, blockView, correct, wrong, invalid, partial } from './block'
```

```ts
// @syntax/ui/math : math kit factories
export { graph, exploreGraph, mathInput, plot, numberLine } from './blocks'
```

Rules that keep this surface small-model friendly:

- **Object arguments everywhere**, never positional, except the single-string shorthands `text('...')` and string `prompt` and `explanation`. One style to learn.
- **Strict schemas.** Every props schema is `.strict()`, so an invented prop is an error with a "did you mean" (section 5.3), not a silently ignored key.
- **Shorthands are unions, not alternatives.** `prompt: string | BlockNode[]`: the template and every example use the string unless a figure belongs inside the prompt.
- **No second way to make a page.** Design 04 allowed a bare block as a page (`PageInput`); that is removed. A page is `page(...)`, `problem(...)` or `custom(...)`.

### 3.3 The outline: written once, resolved by convention

```ts
// src/course.ts
import { defineCourse, unit, lesson } from '@syntax/lesson'

export default defineCourse({
  units: [
    unit({
      id: 'getting-started',
      label: 'Level 1',
      title: 'Getting started',
      lessons: [
        lesson({ id: 'how-lessons-work', title: 'How lessons work', subtitle: 'Explore, answer, and see why' }),
        lesson({ id: 'steps-and-parts', title: 'Steps and parts', subtitle: 'Typing answers, ordering steps, multi-part problems' }),
      ],
    }),
  ],
})
```

- The build resolves `lesson({ id: 'how-lessons-work' })` to `src/lessons/how-lessons-work.ts` or `src/lessons/how-lessons-work/index.ts` and code-splits it (the outline renders without loading lessons, as 04 requires). This is resolution by convention inside an explicit list, not file-system discovery: the order and membership are still written in code, which is why 05 rejected discovery.
- Missing file: `FILE_LESSON_MISSING src/course.ts:12:18 Lesson "how-lessons-wrk" has no file. Did you mean how-lessons-work (src/lessons/how-lessons-work.ts)? Or run syntax add lesson how-lessons-wrk.` with `fix.edits` for the did-you-mean.
- File not listed: `FILE_LESSON_UNUSED` (warning).
- The course id, name, description, icon and cover live only in `syntax.json`. Design 04's `Course.id must equal the manifest id` is removed because the fact is no longer written twice.
- Rejected: `load: () => import('./lessons/x')` per lesson (04, 02). Small models mistype the path or the id, producing a pair that must agree; one id is simpler and the build gives a better error than a failed dynamic import.

### 3.4 Recipes: the base templates inside a course

"Most courses will be built from similar base templates" (brief 0.2). There are two levels of template:

1. **Project templates** (`npm create syntax@latest`): `starter` and `blank` (05 section 6.3). The starter is section 3.5.
2. **Recipes** inside a project, which is where most of the structure is locked in. Recipes are derived from the shape of the original course, which worked: Lesson 1 at `eb8d860:src/mpm2d/data/unit2Level1.ts` is explore, choice, worked with a draw check, math input, math input, then three checks (04 section 9).

| Recipe | Pages written (each with `TODO` placeholders) | Based on |
|---|---|---|
| `concept` (default) | 1 explore page (text plus an interactive figure), 1 choice problem with a figure and solved figure, 1 worked page with a draw-open check, 2 practice problems (one `mathInput` or `textInput`, one `choice`), then 3 checks (`multiChoice`, two practice-style) | MPM2D Lesson 1 |
| `practice` | 1 short recap text page, 5 problems of mixed types, 2 checks | MPM2D Level 2 lessons |
| `review` | `kind: 'review'`, a practice set of 6 problems with `draw` and `shuffle`, no pages | 04 `PracticeSet`, original review lessons |
| `catch-up` | `kind: 'catch-up'`, `supports`, `branch: 'left'`, 3 gentle problems each with 2 hints | `catchupCourses.ts:3-9` |
| `mock` | `kind: 'mock'`, 8 checks, no hints, single attempt | `unit2Mock.ts` |

Problem recipes: `syntax add problem <lesson-id> --type choice|multi-choice|math-input|order|text-input|parts|worked [--after <page-id>]` inserts one problem skeleton at the right place with the syntax-tree editor 05 already specifies (`ts-morph`). The MCP form is `syntax_add({ what: 'problem', lesson, type, after })`.

Placeholders are the literal string `'TODO'` (or `'TODO: <what to write>'`). `syntax check` reports each as `CONTENT_TODO` with its location, so "generate, fill, check until clean" is a loop the model follows mechanically (05 section 6.5 had the same idea under `CONTENT_TODO`).

**Pedagogy rules** are warnings that encode the recipe's intent, so a model that deletes the explore page or writes six text pages in a row is told (section 5.3, `LESSON_*` codes). They are warnings, not errors, because a human author may break the arc on purpose.

### 3.5 The generic starter, file by file

The starter is the original MPM2D course from `eb8d860` with its analytic-geometry content removed (owner: "Forget the math name. It's just a generic starter now", #176). The quality lives in the host libraries (the moved player, blocks and `mpm2dBrilliant.css`), so the project is small. Every core page kind of the original appears exactly once, in a consistent order, because a small model copies what it sees.

Mapping from the original:

| Original (`syntax-baseline/src/mpm2d/`) | Where it goes | In the project? |
|---|---|---|
| `GeoLessonPlayer.tsx` (1,901 lines), `lessons/LessonControls.tsx`, `checkmark/`, `components/GeoExplanationModal.tsx`, `GeoCompletion.tsx` | host lesson player (`@syntax/lesson`) | no |
| `mpm2dBrilliant.css` (3,578 lines) | split into player and block stylesheets in host libraries, moved not rewritten | no |
| `components/DivergingLevelPath.tsx` (501) and `divergingPath.css` (2,290) | host course home | no |
| `components/BrilliantChoice`, `BrilliantMathInput`, `BrilliantPlanBuilder`, `BrilliantWorkedCard`, `MathText` | host blocks | no (used through factories) |
| `graph/` (`BrilliantGraph.tsx` 468 and layers), `mathParser.ts` (645) | `@syntax/ui/math` | no |
| `pen/` | `@syntax/draw` | no (used through `draw: true`) |
| `pageTypes.ts` kinds `explore`, `worked`, `choice`, `multi-choice`, `math-input`, `plan-order`, `read-plan`, `multi-step` | one example each in the two starter lessons | yes, as content |
| `COURSE_LEVELS` (`pageTypes.ts:209`) | `units` in `src/course.ts` | yes |
| `explorations/CompactExploration.tsx` (909, course specific) | the pattern becomes one small custom block (`number-dial`) showing the contract | yes |
| `data/unit2*.ts` content, `conferenceData.ts`, walkthrough media | removed | no |
| `historyStore.ts`, `storage.ts`, `SyntaxSettingsModal.tsx`, `mascot/` | core Syntax (Sema is core, #26) or `@syntax/draw` | no |

Project tree after `npm create syntax@latest my-course --template starter --yes`:

```
my-course/
├─ syntax.json
├─ package.json
├─ tsconfig.json
├─ AGENTS.md
├─ README.md
├─ CHANGELOG.md
├─ .gitignore
├─ public/
│  ├─ icon.svg
│  └─ cover.png
└─ src/
   ├─ course.ts
   ├─ styles.css
   ├─ lessons/
   │  ├─ how-lessons-work.ts
   │  └─ steps-and-parts.ts
   └─ blocks/
      └─ number-dial/
         ├─ block.ts
         └─ view.tsx
```

Thirteen files. No `main.ts`, no Vite config, no test files, no Storybook config, no `listing/` (05 adds `listing/` when the author first runs `syntax publish`). Each file:

**`syntax.json`** (05 section 3.3 schema)

```json
{
  "$schema": "./node_modules/@syntax/cli/schema/syntax.json",
  "manifestVersion": 1,
  "id": "local.my-course",
  "name": "My Course",
  "version": "0.1.0",
  "kind": "course",
  "syntax": "^1.0.0",
  "description": "TODO: one sentence that says what learners will be able to do.",
  "icon": "icon.svg",
  "cover": "cover.png",
  "language": "en"
}
```

**`package.json`**

```json
{
  "name": "my-course",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "syntax dev",
    "check": "syntax check",
    "test": "syntax test",
    "build": "syntax build"
  },
  "devDependencies": {
    "@syntax/cli": "^1.0.0",
    "@syntax/lesson": "^1.0.0",
    "@syntax/ui": "^1.0.0",
    "typescript": "^5.9.0",
    "zod": "^4.6.0"
  }
}
```

(The `@syntax/*` packages are types plus Node-runnable logic for checks; at runtime the host provides them, per 01 section 5.)

**`tsconfig.json`**

```json
{ "extends": "@syntax/cli/tsconfig.json", "include": ["src"] }
```

**`AGENTS.md`**: the full text is in section 7.3.

**`README.md`**: three lines (name, one sentence, "Run `npm run dev`"). Becomes the Hub description (05).

**`CHANGELOG.md`**: `## 0.1.0` and one line.

**`.gitignore`**: `node_modules/`, `dist/`, `.syntax/`.

**`public/icon.svg`, `public/cover.png`**: neutral placeholders; `syntax check` reports info `PROJECT_PLACEHOLDER_ART` until replaced (05's `PROJECT_PLACEHOLDER_ART`).

**`src/course.ts`**: shown in section 3.3.

**`src/styles.css`**

```css
/* Course styles. Syntax scopes this file to your course, so it cannot change the rest of the app.
   Use the --sx-* tokens so light and dark mode both work. */
.number-dial-hint {
  color: var(--sx-text-muted);
}
```

**`src/lessons/how-lessons-work.ts`** (concept recipe, filled; each original page kind marked)

```ts
import { defineLesson, page, problem, text, choice, multiChoice, worked, slider } from '@syntax/lesson'
import { graph, mathInput } from '@syntax/ui/math'

const grid = { xMin: -5, xMax: 5, yMin: -5, yMax: 5 }

export default defineLesson({
  pages: [
    // explore: something to play with, no grading
    page({
      id: 'try-it',
      vars: { m: 1 },
      blocks: ({ m }) => [
        text('Drag the slider. Watch how the number **m** tilts the line.'),
        slider({ var: 'm', min: -3, max: 3, step: 0.5, label: 'm' }),
        graph({ scene: { ...grid, lines: [{ equation: `y = ${m}x`, color: 'blue', label: `m = ${m}` }] } }),
      ],
    }),

    // choice: one right answer, feedback on each wrong one, a figure that changes once solved
    problem({
      id: 'pick-the-point',
      prompt: 'Which point is at **(2, 3)**?',
      figure: graph({
        scene: { ...grid, points: [
          { id: 'p', x: 2, y: 3, label: 'P', color: 'blue' },
          { id: 'q', x: 3, y: 2, label: 'Q', color: 'amber' },
        ] },
        solved: { ...grid, points: [{ id: 'p', x: 2, y: 3, label: 'P (2, 3)', showCoords: true, color: 'green' }] },
      }),
      answer: choice({
        options: [
          { label: 'P', correct: true },
          { label: 'Q', feedback: 'Q is at (3, 2). The first number is how far right, the second is how far up.' },
        ],
      }),
      explanation: 'Go 2 right, then 3 up. That lands on P.',
    }),

    // worked: a step-by-step example, then a check that appears with the draw sheet open
    page({
      id: 'worked-example',
      draw: true,
      blocks: [
        worked({
          prompt: 'Find the point halfway between **(0, 0)** and **(4, 2)**.',
          plan: ['Average the x values.', 'Average the y values.'],
          steps: [
            { heading: 'Average the x values', mathLines: ['(0 + 4) / 2 = 2'] },
            { heading: 'Average the y values', mathLines: ['(0 + 2) / 2 = 1'] },
          ],
        }),
        problem({
          id: 'worked-check',
          show: 'draw-open',
          prompt: 'Which point did you get on your sheet?',
          answer: choice({
            options: [
              { label: '(2, 1)', correct: true },
              { label: '(4, 2)', feedback: 'That is the end point. Halfway means the average.' },
              { label: '(1, 2)', feedback: 'You swapped x and y.' },
            ],
          }),
          explanation: 'Halfway is the average of each coordinate: (2, 1).',
        }),
      ],
    }),

    // math-input (number): typed answer, targeted feedback for common mistakes
    problem({
      id: 'type-a-number',
      prompt: 'What is **3 / 4** as a decimal?',
      answer: mathInput({
        answer: '0.75',
        placeholder: 'e.g. 0.5',
        mistakes: [{ answer: '1.33', feedback: 'That is 4 / 3. Divide the top by the bottom.' }],
      }),
      explanation: '3 divided by 4 is 0.75.',
      hints: ['Divide 3 by 4.'],
    }),

    // math-input (point)
    problem({
      id: 'type-a-point',
      prompt: 'Type the point that is 1 right and 4 up from the origin.',
      figure: graph({ scene: grid, solved: { ...grid, points: [{ id: 'a', x: 1, y: 4, label: 'A', showCoords: true }] } }),
      answer: mathInput({ answer: '(1, 4)', placeholder: '(x, y)' }),
      explanation: 'Right is x, up is y, so the point is (1, 4).',
    }),
  ],

  checks: [
    // multi-choice: several right answers
    problem({
      id: 'check-positive-points',
      prompt: 'Which points have both coordinates positive?',
      answer: multiChoice({
        options: [
          { label: '(1, 2)', correct: true },
          { label: '(3, 5)', correct: true },
          { label: '(-1, 2)', feedback: 'Its x value is negative.' },
          { label: '(2, -4)', feedback: 'Its y value is negative.' },
        ],
      }),
      explanation: 'Both numbers must be above zero: (1, 2) and (3, 5).',
    }),
    problem({
      id: 'check-decimal',
      prompt: 'What is **1 / 4** as a decimal?',
      answer: mathInput({ answer: '0.25' }),
      explanation: '1 divided by 4 is 0.25.',
    }),
    problem({
      id: 'check-point',
      prompt: 'Type the point 3 left and 2 up from the origin.',
      answer: mathInput({ answer: '(-3, 2)' }),
      explanation: 'Left makes x negative: (-3, 2).',
    }),
  ],
})
```

**`src/lessons/steps-and-parts.ts`** (practice recipe, filled)

```ts
import { defineLesson, page, problem, part, text, order, stepsFigure, choice, textInput } from '@syntax/lesson'
import { mathInput } from '@syntax/ui/math'
import { numberDial } from '../blocks/number-dial/block'

export default defineLesson({
  pages: [
    page({ id: 'recap', blocks: [text('This lesson shows the other kinds of problems a course can use.')] }),

    // plan-order: put steps in order; distractors are optional
    problem({
      id: 'order-the-steps',
      prompt: 'Put the steps for making tea in order.',
      answer: order({
        steps: ['Boil the water', 'Pour it over the tea bag', 'Wait three minutes', 'Remove the bag'],
        distractors: ['Freeze the water'],
      }),
      explanation: 'The water must be hot before it touches the tea, and the bag comes out last.',
    }),

    // read-plan: read a stepped figure, then answer about it
    problem({
      id: 'read-the-plan',
      prompt: 'Which step uses the timer?',
      figure: stepsFigure({ steps: ['Boil the water', 'Pour it over the tea bag', 'Wait three minutes'] }),
      answer: choice({
        options: [
          { label: 'Step 3', correct: true },
          { label: 'Step 1', feedback: 'Boiling is done when the kettle clicks, not by a timer.' },
        ],
      }),
      explanation: 'Waiting three minutes is the timed step.',
    }),

    // text-input: short typed words
    problem({
      id: 'name-the-color',
      prompt: 'What color do you get by mixing blue and yellow?',
      answer: textInput({ accept: ['green'] }),
      explanation: 'Blue and yellow make green.',
    }),

    // multi-step: ordered parts with a ledger of results
    problem({
      id: 'two-part-sum',
      prompt: 'Add **12 + 7 + 5** in two parts.',
      answer: [
        part({ id: 'first', label: 'First sum', prompt: 'What is 12 + 7?', answer: mathInput({ answer: '19' }), result: '12 + 7 = 19' }),
        part({ id: 'second', label: 'Second sum', prompt: 'Now add 5.', answer: mathInput({ answer: '24' }), result: '19 + 5 = 24' }),
      ],
      explanation: '12 + 7 = 19, then 19 + 5 = 24.',
    }),

    // a course's own block, used exactly like a library block
    problem({
      id: 'turn-the-dial',
      prompt: 'Turn the dial to **7**.',
      answer: numberDial({ target: 7, max: 10 }),
      explanation: 'Press + until the dial shows 7.',
    }),
  ],
  checks: [
    problem({
      id: 'check-dial',
      prompt: 'Turn the dial to **2**.',
      answer: numberDial({ target: 2, max: 5 }),
      explanation: 'Press + twice.',
    }),
  ],
})
```

**`src/blocks/number-dial/block.ts`** and **`view.tsx`**: shown in section 4.4. This block is also the `--kind answer` template, so the starter and the generator teach the same thing.

What the starter proves when it passes `syntax test` with zero warnings: every original page kind works, vars and a slider drive a figure, a custom block works like a library block, and the course renders on phone and desktop in both themes.

The **blank** template is the same tree with one lesson (`src/lessons/first-lesson.ts` containing one `concept` recipe skeleton) and no `blocks/` folder.

---

## 4. Interactivity made easy

### 4.1 The ladder

| Rung | When | What the model writes | Share of pages (target) |
|---|---|---|---|
| 1. Configure | A library block does the job | Props in an object literal: `choice({...})`, `mathInput({...})`, `graph({ scene })` | about 85% |
| 2. Compose | Several blocks should react to each other on one page | `page({ vars, blocks: (vars) => [...] })` with `slider` (or any block that writes a var) driving others | about 10% |
| 3. New block | No block does it | Fill the pre-wired template from `syntax add block <id> --kind content|figure|answer` | about 5% |

The `add-interactivity` skill (section 7.2) is a decision tree over these rungs, with the block catalogue's one-line descriptions to pick from.

### 4.2 Rung 1: configure (the common path, a few typed lines)

```ts
problem({
  id: 'perpendicular-slope',
  prompt: 'A line has slope **3/4**. What is the slope of a perpendicular line?',
  answer: choice({
    options: [
      { label: '-4/3', correct: true },
      { label: '4/3', feedback: 'You flipped the fraction. Now switch the sign too.' },
      { label: '-3/4', feedback: 'You switched the sign. Now flip the fraction too.' },
    ],
  }),
  explanation: 'Flip 3/4 to 4/3, then switch the sign: -4/3.',
})
```

Two content changes to design 04 make this path nearly impossible to get wrong:

1. **Correctness lives on the option** (`correct: true`), not in a separate `correct: 'c'` that must match an id. The error class 05 named `CONTENT_OPTION_UNKNOWN` ("correct answer refers to an option that does not exist") stops existing. Option ids become optional; when absent they are derived from the position (`choice:1`) for scene names and saved state. Changing option order changes the props hash, so only that block's saved state is dropped (04 section 6.3 already does this).
2. **Math answers are written the way a learner types them.** `mathInput({ answer: '(1, 4)' })`, `mathInput({ answer: 'y = -4/3x + 3' })`. The block parses the answer with the same `mathParser` that grades input (`eb8d860:src/mpm2d/mathParser.ts:136-298`), infers the kind (number, point, line, circle), and `syntax check` fails with `CONTENT_ANSWER_UNPARSABLE` if it cannot. The original shape (`kind: 'line', expected: { a: 4, b: 3, c: -9 }, display: 'y = -4/3 x + 3'`, `mathParser.ts:20-60`) asked the author for the same fact twice and for coefficient arithmetic, which small models get wrong. The structured form stays accepted for exact control (`tolerance`, `exactRequired`, `requireSlopeIntercept`), and the codemod from the original data keeps it.

Requests to the math kit (owner of `@syntax/ui/math`): accept `equation: 'y = 2x + 1'` for scene lines and circles in addition to `a, b, c`, for the same reason.

### 4.3 Rung 2: compose with page variables

Design 04 proposed `ctx.shared` for values shared between blocks. For authors, one generic mechanism replaces per-block wiring: **a page’s blocks can be a function of typed page variables.**

```ts
page({
  id: 'slope-explorer',
  vars: { m: 1, b: 0 },
  blocks: ({ m, b }) => [
    text('Change the slope and the intercept.'),
    slider({ var: 'm', min: -3, max: 3, step: 0.5, label: 'slope m' }),
    slider({ var: 'b', min: -4, max: 4, step: 1, label: 'intercept b' }),
    graph({ scene: { xMin: -5, xMax: 5, yMin: -5, yMax: 5, lines: [{ equation: `y = ${m}x + ${b}`, color: 'teal' }] } }),
    text(`The line crosses the y axis at **(0, ${b})**.`),
  ],
})
```

How it works:

- `page<V>` infers `V` from `vars`, so `({ m, b })` is typed and `slider({ var: 'm' })` only accepts keys of `V` (a type error otherwise).
- Blocks that write a variable (`slider`, and any custom figure block that declares `writes: ['var']`) call `ctx.setVar`. The player re-runs the page function, validates the new props, and reconciles blocks by position and block id. Re-running a pure function of a few numbers is cheap.
- Page variables are saved in the resume snapshot like block state.
- `syntax check` evaluates the function at the initial values and at each slider's `min` and `max`, so a scene that becomes invalid at an extreme is caught (`CONTENT_PROPS_INVALID ... when m = -3`).
- **A problem's answer must not depend on page variables** (`PAGE_VARS_CHANGE_ANSWER`, error): the check compares the answer block's props across the sampled values. This keeps grading stable while the learner explores. Variables are for explore pages and figures.
- `ctx.shared` from 04 remains the underlying mechanism inside block views; authors never see it.

Rejected: string templates inside props (`slope: '$m'`), which need a mini-language and lose types; per-block binding props (`bind: { 'lines.0.slope': 'm' }`), which need path strings that small models get wrong.

### 4.4 Rung 3: a new block from a pre-wired template

`syntax add block <id> --kind answer` writes two files and nothing else. Both compile and pass `syntax test` immediately, so the model always edits from a green baseline. `BLOCK_TEMPLATE_UNCHANGED` (warning) reminds it to replace the template's title and description.

**`src/blocks/number-dial/block.ts`** (pure logic; may not import React or `@syntax/ui`)

```ts
import { z } from 'zod'
import { defineBlock, correct, wrong } from '@syntax/lesson'

export const numberDial = defineBlock({
  id: 'number-dial',
  title: 'Number dial',
  description: 'The learner presses - and + to turn a dial until it shows the target number.',

  // What the author writes in a lesson.
  props: z.object({
    target: z.number().int(),
    min: z.number().int().default(0),
    max: z.number().int().default(10),
    label: z.string().default('Value'),
  }).strict(),

  // What the learner changes. Saved automatically, so resume just works.
  state: z.object({ value: z.number().int() }),
  initial: (p) => ({ value: p.target === p.min ? p.max : p.min }),

  // A correct state. Reveal shows it; tests use it.
  solution: (p) => ({ value: p.target }),

  grade: (p, s) =>
    s.value === p.target ? correct()
    : s.value < p.target ? wrong('Too low. Turn the dial up.')
    : wrong('Too high. Turn the dial down.'),

  // Plain sentences describing what is on screen. Agents and tests read these.
  describe: (p, s) => [`${p.label} dial from ${p.min} to ${p.max}, showing ${s.value}.`],

  // At least one example. Graded blocks need at least one wrong state with its feedback.
  examples: [
    { name: 'basic', props: { target: 3 }, wrong: [{ state: { value: 1 }, feedback: 'Too low. Turn the dial up.' }] },
  ],
})
```

**`src/blocks/number-dial/view.tsx`**

```tsx
import { blockView } from '@syntax/lesson'
import { Button } from '@syntax/ui'
import { numberDial } from './block'

export default blockView(numberDial, ({ props, state, setState, locked }) => (
  <div className="number-dial">
    <Button
      aria-label="Turn down"
      disabled={locked || state.value <= props.min}
      onClick={() => setState({ value: state.value - 1 })}
    >
      -
    </Button>
    <output aria-live="polite">{props.label}: {state.value}</output>
    <Button
      aria-label="Turn up"
      disabled={locked || state.value >= props.max}
      onClick={() => setState({ value: state.value + 1 })}
    >
      +
    </Button>
  </div>
))
```

Optional `styles.css` in the folder: every selector must start with `.number-dial` (the host wraps the view in an element with the block id as its class), checked by `STYLE_BLOCK_UNSCOPED`.

What the contract pre-wires so the model does not have to:

| Concern | Who handles it |
|---|---|
| Registration | the build registers every `src/blocks/<id>/` folder under `<extension id>:<id>` |
| Content factory | `defineBlock` returns a callable: `numberDial({ target: 7 })` makes the lesson node |
| Persistence and resume | the player saves `state` (validated by the `state` schema on load) |
| Check enabled | default: state differs from `initial` (override with `isReady`) |
| Try again | default: keep state (override with `onRetry`) |
| Reveal and Start over | `solution` and `initial` |
| Action schema for agents | default: `{ type: 'set', state: <state JSON Schema> }` |
| Action script for tests | default: `[{ type: 'set', state: solution(props) }]` |
| Scene description | `describe` lines, wrapped as a scene node with the block title |
| Sounds, attempts, feedback display, Sema, error boundary | the player |
| Locked UI after a final answer | `locked` is precomputed from the phase |
| Validation of what the view writes | in dev and test, every `setState` is parsed with the `state` schema; a mismatch is `BLOCK_VIEW_STATE_INVALID` with the field and value |

The three template kinds:

| `--kind` | Contract fields | Example template behavior |
|---|---|---|
| `content` | `id`, `title`, `description`, `props`, `examples` | a callout box with a title and rich text |
| `figure` | adds `state`, `initial`, `describe` (no grading) | a draggable point that snaps to a grid |
| `answer` | adds `solution`, `grade`, and `wrong` examples | the number dial above |

### 4.5 Evaluation of design 04's block contract for small models

The 04 contract is excellent for official, hand-tuned blocks: pure reducers, precise action schemas and scene trees support precise interaction testing. For a small model writing a new block it is too much. A graded block in 04 needs about 21 things: `id`, `version`, `title`, `description`, `role`, `props`, `examples`, `a11y`, `state`, `initialState`, `actions`, `apply`, `describe` (a tree with names and flags), `isReady`, `grade` (a union object), `solution`, `solve`, plus the `View`, `defineBlock`, `blockFactory` and a registration call. The simplified contract needs 10 fields and a view, all pre-filled by the template.

| 04 element | Problem for a small model | Proposal |
|---|---|---|
| `defineBlockLogic` + `defineBlock` + `blockFactory` + registration | Four things to wire; forgetting one fails late | `defineBlock` returns the callable factory carrying the contract; `blockView` attaches the view; registration by folder |
| `role` | Redundant with which fields exist | Inferred: `grade` means answer; `state` without `grade` means figure; neither means content |
| `actions` + `apply` required, `solve` required (TEST_SOLVE_UNREACHABLE) | A reducer, an action map and an action script are the most code and the easiest to get subtly wrong | Optional. Default action `set` with the whole state. Official blocks keep fine-grained actions (`move_point`, `select_choice`), and 04's BLOCK_ACTIONS_COARSE warning applies only to official libraries |
| `isReady` required | Easy to forget, easy to get wrong | Optional with a safe default (state differs from initial) |
| `describe` returns a `SceneNode` tree | Verbose; names and flags are only needed when custom actions refer to targets | Return `string[]` lines or a `SceneNode`; lines are enough unless custom actions exist (then `BLOCK_SCENE_NAMES_MISSING` if an action field names a target not in the scene) |
| `grade` returns `{ kind: 'scored', correct, score, feedback }` | Hand-built unions are a classic small-model error | Helpers: `correct()`, `wrong(feedback?, marks?)`, `invalid(message)`, `partial(score, feedback)` |
| `lint()` plus zod `superRefine` | Two validation mechanisms | Course blocks use zod `.refine` only; `lint` (warnings) stays for official libraries |
| `examples[].wrong` as action lists | Requires actions | `wrong: [{ state, feedback }]` (actions also accepted) |
| `a11y` required | Text the model writes but nothing checks | Required in official libraries; warning `BLOCK_A11Y_MISSING` for course blocks. Behavior is checked anyway by the browser tier (axe, keyboard) |
| `version`, `upgrades` | Models bump versions wrongly or never | Default `1`. `syntax publish` compares the props schema with the last published one and errors with `BLOCK_SCHEMA_CHANGED` ("add an upgrade or make the new field optional") |
| `initialState` | Fine | Renamed `initial` (shorter, pairs with `solution`) |
| View props: `dispatch`, `phase`, `grade`, `solution`, `step`, `active`, `ctx` | `dispatch` is reducer vocabulary | `setState` (React vocabulary every model knows), `act` when custom actions exist, plus precomputed `locked` |
| `logic.ts` / `index.tsx` / bundled `/content` factory package | Two import paths for one block (`@syntax/blocks` and `@syntax/blocks/content`) | Fixed `block.ts` / `view.tsx`; one import path (section 4.6) |

What stays exactly as in 04 because it is what makes everything testable: logic and view in separate files; `block.ts` may not import React (`BLOCK_LOGIC_IMPORTS_UI`); grade, solution, initial and describe are pure and checked for purity; state is JSON; the generic runner proves every problem.

This also reconciles 02, whose `BlockDef` (`grade(props, answer)`, `solution(props) => answer`, `onAnswer`) is the same answer-state model with a different name.

### 4.6 One import path per library

04 bundles content factories (`@syntax/blocks/content`) so the block major version `v` is stamped at build time. That gives a small model two import paths for every block and a 50% chance of picking the wrong one. Proposal: factories come from the normal host module path, and `v` is derived instead of stamped:

- The build already records which host library versions the extension compiled against (01 decision 3).
- Each host library ships a table of block versions per library version (`@syntax/blocks` 0.4.2 had `syntax:choice` v1, and so on).
- At load, the host fills `v` for each node from the recorded library version. Upgrades then work exactly as 04 section 5.6 describes.

Course blocks need no table: they ship with the course, so their version is always current.

### 4.7 How a small model writes an explore figure (rung 3, figure kind)

Shown because explorations were the original course's most custom code (`CompactExploration.tsx`, 909 lines) and the place a model is most tempted to go freeform.

```ts
// src/blocks/point-drag/block.ts
import { z } from 'zod'
import { defineBlock } from '@syntax/lesson'

export const pointDrag = defineBlock({
  id: 'point-drag',
  title: 'Draggable point',
  description: 'A point the learner drags on a grid. Shows its coordinates.',
  props: z.object({ start: z.tuple([z.number().int(), z.number().int()]), size: z.number().int().default(5) }).strict(),
  state: z.object({ x: z.number().int(), y: z.number().int() }),
  initial: (p) => ({ x: p.start[0], y: p.start[1] }),
  describe: (p, s) => [`Grid from -${p.size} to ${p.size}. Draggable point at (${s.x}, ${s.y}), snaps to whole numbers.`],
  examples: [{ name: 'origin', props: { start: [0, 0] } }],
})
```

```tsx
// src/blocks/point-drag/view.tsx
import { blockView } from '@syntax/lesson'
import { Graph } from '@syntax/ui/math'
import { pointDrag } from './block'

export default blockView(pointDrag, ({ props, state, setState }) => (
  <Graph
    scene={{ xMin: -props.size, xMax: props.size, yMin: -props.size, yMax: props.size }}
    handles={[{ id: 'p', x: state.x, y: state.y, snap: 1, onMove: (x, y) => setState({ x, y }) }]}
  />
))
```

The view composes the tuned host `Graph` (moved, not rewritten) instead of drawing its own SVG. The `create-a-block` skill says so in its first rule, and `CODE_RAW_CANVAS` (info) notes a hand-made `<svg>` or `<canvas>` with more than 50 elements in a course block, suggesting the library component.

---

## 5. Codebase practices enforced by tooling

### 5.1 Principles

1. **Prefer impossible over detected.** A type or API shape that cannot express the mistake beats any check (inline `correct: true`, one import path, ids written once).
2. **One tool, one command.** All rules run inside `syntax check` (TypeScript, content, files, code patterns, styles, copy). There is no separate ESLint or Stylelint config in projects; the CLI runs its rules internally (ESLint and PostCSS as libraries, an implementation detail). Editors get the same diagnostics through `syntax check --watch` and the dev overlay. Rejected: an `eslint.config.js` in every project, which is a second tool with a second output format that small models must also read.
3. **Every diagnostic is fixable in one step** (section 5.4).
4. **No silencing.** In course code, `@ts-ignore`, `@ts-expect-error`, `// eslint-disable`, `// syntax-ignore`, `as any` and `as unknown as` are errors (`CODE_SUPPRESSION`). There is no per-line ignore mechanism for course projects. The owner's process rule for agents (never skip checks) becomes a tool rule. Tools (not courses) may disable a specific rule in `syntax.json` under `"check": { "off": ["STYLE_RAW_COLOR"] }`, and `syntax check` prints the list of disabled rules every run.
5. **Speed.** Content-only check under 1 second on the starter; full check under 5 seconds on an MPM2D-sized course. Small models loop many times.
6. **Isomorphic content check.** The content stage and the Tier 1 runner use no Node-only APIs, so a future in-browser MCP can run them in a worker (brief 0.2: "a small model running in the browser").

### 5.2 File naming and layout

| Rule | Code | Level | Fix |
|---|---|---|---|
| Every file and folder name in `src/` and `public/` is lowercase kebab-case (`balance-scale/`, `view.tsx`, `two-part-sum.ts`) | `FILE_NAME_CASE` | error | automatic rename, imports updated |
| Lessons live in `src/lessons/<id>.ts` or `src/lessons/<id>/index.ts`; the id equals the file name | `FILE_LESSON_MISSING`, `FILE_LESSON_UNUSED` | error, warning | did-you-mean edit, or `syntax add lesson` |
| One block per folder: `src/blocks/<id>/block.ts` and, for blocks with a view, `view.tsx`; `defineBlock({ id })` equals the folder name | `FILE_BLOCK_INCOMPLETE`, `BLOCK_ID_MISMATCH` | error | create the missing file from the template; edit the id |
| Two blocks in one `block.ts` | `FILE_BLOCK_MULTIPLE` | error | `syntax add block <id>` for the second one and move it |
| Allowed source folders: `src/lessons`, `src/blocks/<id>`, `src/lib` (shared helpers), `src/pages` (custom pages), `src/screens` (tools and advanced courses). Anything else | `FILE_UNKNOWN_LOCATION` | warning | move it into `src/lib` |
| Media in `public/` with portable names (05 `FILE_PUBLIC_PATH`, `FILE_CASE_COLLISION`) | `FILE_PUBLIC_PATH`, `FILE_CASE_COLLISION` | error | automatic rename |
| No files under `.syntax/` or `dist/` are edited by hand | `FILE_GENERATED_EDITED` | error | regenerate with `syntax build` |
| Original or appropriately licensed assets in `public/` and `src/` | Asset review | review | replace unlicensed assets |

Why fixed names inside a block folder (`block.ts`, `view.tsx`) rather than `<id>.block.ts` and a PascalCase component file: the path already carries the id, a small model never has to derive a file name, and one casing rule replaces two (05's `FILE_NAME_NOT_KEBAB_CASE` and `FILE_COMPONENT_CASE`). This is the Next.js and SvelteKit convention (`page.tsx`, `+page.svelte`). Cost: many editor tabs named `view.tsx`; editors show the folder on duplicates.

### 5.3 The rule catalogue

All codes share 08's single catalogue (`messages.ts`), so the CLI, the dev overlay, the MCP and the docs print the same text. Each entry has: code, level, message template, explanation, a bad example, a good example, and a fix (automatic edits when safe). Section 5.6 maps the main codes from 04 and 05.

**Content (`CONTENT_`)**: loaded in Node through the course module, validated against block schemas.

| Code | Level | Detects | Message and fix (abridged) |
|---|---|---|---|
| `CONTENT_PROPS_INVALID` | error | A prop has the wrong type or value | `<block> <author path> is <value> (<type>). It needs <expected>. Fix: <literal>` |
| `CONTENT_PROP_UNKNOWN` | error | A prop the block does not have (schemas are strict) | `choice has no prop "answer". Did you mean "options"?` or a tailored hint for known confusions |
| `CONTENT_PROP_MISSING` | error | A required prop is absent | `mathInput needs answer. Example: answer: '3/4'` |
| `CONTENT_BLOCK_UNKNOWN` | error | Block id not registered or not available | names the providing extension if known, otherwise lists the closest block names |
| `CONTENT_ID_DUPLICATE` | error | Same page, problem or part id twice in a course | both locations; suggests `<id>-2` |
| `CONTENT_ID_FORMAT` | error | Id not kebab-case | automatic rename |
| `CONTENT_TODO` | error | Placeholder text left | location of each |
| `CONTENT_NO_EXPLANATION` | error | Graded problem without explanation | "Add explanation: 'one or two sentences on why the answer is right'." |
| `CONTENT_CHOICE_CORRECT_COUNT` | error | `choice` with 0 or 2+ correct options; `multiChoice` with 0 | "Use multiChoice for several correct options." |
| `CONTENT_FEEDBACK_MISSING` | warning | A wrong option or common mistake without feedback | "Write feedback that names the likely mistake behind option 2." |
| `CONTENT_FEEDBACK_GENERIC` | warning | Feedback is only "Wrong", "Incorrect", "Try again", "Nope" or similar | "Say what the learner probably did, for example: You flipped the fraction." |
| `CONTENT_ANSWER_UNPARSABLE` | error | A math answer string the parser cannot read | shows the parser's reading and an accepted form |
| `CONTENT_MISTAKE_EQUALS_ANSWER` | error | A listed mistake grades as correct | both values |
| `CONTENT_MULTIPLE_PROBLEMS` | error | More than one problem on a page | "Split into two pages." with edit |
| `CONTENT_CUSTOM_PAGE_UNTESTED` | error | `custom()` without `test` | template for `test` |
| `CONTENT_MARKUP_UNBALANCED` | error | Unbalanced `**` or `$` in rich text | position inside the string |
| `CONTENT_IMAGE_ALT` | error | Image without alt text | |
| `CONTENT_ASSET_MISSING` | error | Asset path not found in `public/` | did-you-mean |
| `PAGE_VARS_CHANGE_ANSWER` | error | A problem's answer props differ across sampled page variable values | "Answers cannot depend on vars. Move the problem to its own page." |

**Lesson quality (`LESSON_`)**: warnings that encode the recipe arc (section 3.4).

| Code | Level | Detects |
|---|---|---|
| `LESSON_EMPTY` | error | No pages and no checks |
| `LESSON_NO_CHECKS` | warning | A `kind: 'lesson'` lesson without checks |
| `LESSON_TEXT_RUN` | warning | 3 or more pages in a row with no interactive or graded block ("Add an explore figure or a quick choice between them.") |
| `LESSON_NO_INTERACTION_BEFORE_CHECKS` | warning | Checks with no interactive or graded page before them |
| `LESSON_TOO_LONG` | warning | More than 15 pages |
| `LESSON_PROMPT_LONG` | warning | Prompt over 400 characters ("Move detail into the figure or an explanation step.") |

**Blocks (`BLOCK_`)**

| Code | Level | Detects |
|---|---|---|
| `BLOCK_LOGIC_IMPORTS_UI` | error | `block.ts` imports `react`, `react-dom`, `@syntax/ui` or any `.tsx` (04's `BLOCK_LOGIC_IMPORTS_UI`) |
| `BLOCK_CONTRACT_INCOMPLETE` | error | `grade` without `solution`, `state` without `initial`, `solution` without `grade` |
| `BLOCK_NO_EXAMPLE` | error | No examples |
| `BLOCK_EXAMPLE_NO_WRONG` | error | A graded course block whose examples have no `wrong` state |
| `BLOCK_IMPURE` | error | `Math.random`, `Date.now`, `new Date()`, `crypto` or argument mutation in `block.ts` (static), plus the runner's deep-freeze and double-call check (04 `TEST_IMPURE`) |
| `BLOCK_TEMPLATE_UNCHANGED` | warning | Title or description still equal the template's |
| `BLOCK_A11Y_MISSING` | warning | Course block without `a11y` notes |
| `BLOCK_SCENE_NAMES_MISSING` | error | A custom action names a target not present in `describe` |
| `BLOCK_VIEW_STATE_INVALID` | error (dev, test) | The view called `setState` with a state that fails the schema |
| `BLOCK_SCHEMA_CHANGED` | error (publish) | Props schema changed incompatibly since the last published version without an upgrade |

**Code patterns (`CODE_`)**: forbidden patterns. The forbidden list is short on purpose; each item caused or would cause real bugs.

| Code | Level | Forbidden | Use instead | Why |
|---|---|---|---|---|
| `CODE_DOM_QUERY` | error | `document.querySelector*`, `getElementById`, `getElementsBy*`, `.innerHTML =`, `document.body` | React refs, `ctx.render` | Direct DOM access outside the block's own React tree breaks when the player re-renders, and reaches into core UI |
| `CODE_GLOBAL_LISTENER` | error | `window.addEventListener`, `document.addEventListener` | `useWindowEvent`, `useKey` from `@syntax/ui` (cleaned up automatically on unload, the Obsidian `registerDomEvent` pattern) | Leaked listeners survive disable and hot reload |
| `CODE_RAW_STORAGE` | error | `localStorage`, `sessionStorage`, `indexedDB`, `document.cookie` | block `state` (saved by the player) or `ctx.storage` (scoped per extension, 02 section 5.11) | Unscoped keys collide across extensions and survive uninstall and data deletion |
| `CODE_TIMER_LEAK` | error | `setInterval` or `setTimeout` outside `useEffect`, or in an effect without a cleanup return | `useInterval` from `@syntax/ui` or an effect cleanup | Timers outlive the page |
| `CODE_SIDE_EFFECT_AT_IMPORT` | error | Top-level code in `course.ts`, lesson files or `block.ts` touching `window`, `document`, `navigator` or calling `fetch` (05 `CODE_SIDE_EFFECT_AT_IMPORT`) | move into a view or an effect | Content must load in Node for check and test |
| `CODE_SUPPRESSION` | error | `@ts-ignore`, `@ts-expect-error`, rule disables, `as any`, `as unknown as` | fix the cause | Silenced errors become runtime bugs |
| `CODE_EXPLICIT_ANY` | warning | `: any` | a real type or `unknown` | |
| `CODE_EXPORT_UNKNOWN` | error | Importing a name a module does not export (wraps TypeScript `TS2305`, `TS2724`) | did-you-mean | The top small-model error: hallucinated names |
| `CODE_IMPORT_UNKNOWN` | error | Bare import of a package that is neither a host module nor in `package.json` (05 `CODE_IMPORT_UNKNOWN`) | the host module or `npm install` | |
| `CODE_BUNDLED_HOST_MODULE` | error | A second copy of React or a `@syntax/*` library in the bundle (computed at build, 01 decision 3) | import from the host module | Two Reacts break hooks; copied libraries miss host updates |
| `CODE_RAW_CANVAS` | info | A course block view drawing more than 50 SVG or canvas elements by hand | `Graph` and other library components | The tuned library is better than a fresh drawing |
| `CODE_PATCH_IN_COURSE` | info | `ctx.patch` used by a course | | Visible to reviewers |

TypeScript errors are reported as `TYPE_ERROR` with the original `tsCode`, except the ten codes small models hit most, which get tailored messages and fixes: `TS2305`/`TS2724` (missing export, as `CODE_EXPORT_UNKNOWN`), `TS2353` (excess property, as `CONTENT_PROP_UNKNOWN` when inside a factory call), `TS2322` (wrong type, with the expected type spelled in plain words), `TS2304` (cannot find name, with the import to add), `TS2307` (cannot find module), `TS2345` (argument type), `TS2741` (missing property), `TS7006` (implicit any parameter), `TS17004` (JSX in a `.ts` file: "rename the file to .tsx, or move JSX into view.tsx"). The list is re-ranked from benchmark data (section 8.6).

**Styles (`STYLE_`)**: course and block CSS, parsed with PostCSS.

| Code | Level | Detects | Fix |
|---|---|---|---|
| `STYLE_GLOBAL_IN_COURSE` | error | `"styleScope": "global"` or `ctx.styles.add(..., { scope: 'global' })` in a course | courses keep scoped styles (owner: "no themes for now", qa.md CSS answer) |
| `STYLE_BLOCK_UNSCOPED` | error | A selector in `src/blocks/<id>/styles.css` that does not start with `.<id>` | automatic prefix |
| `STYLE_PAGE_SELECTOR` | warning | `html`, `body` or `*` selectors | "Your styles are scoped to the course. Style .your-class instead." |
| `STYLE_RAW_COLOR` | warning | Hex, `rgb()`, `hsl()` or named colors outside `var(--sx-*)` | the closest token, as an edit |
| `STYLE_IMPORTANT` | warning | `!important` | |
| `STYLE_FIXED_POSITION` | warning | `position: fixed` | breaks the draw split view and mobile; use the player layout |
| `STYLE_REMOTE_IMPORT` | error | `@import url(https://...)` and remote fonts | put the file in `public/` (courses must work offline) |

Dark mode is the reason for `STYLE_RAW_COLOR`: the owner reported broken dark-mode backgrounds (#22), and tokens are how one stylesheet works in both themes.

**Copy (`COPY_`)**: all string literals in `src/`, plus `syntax.json`, `README.md`, `CHANGELOG.md` and Markdown in the project.

| Code | Level | Detects | Fix |
|---|---|---|---|
| `COPY_EM_DASH` | error | U+2014 em dash or U+2013 en dash | automatic edit: an em dash between words becomes a comma; an en dash in a number range (1 to 5 written with a dash) becomes the word "to"; the message suggests rewording when a comma reads badly. The math minus sign U+2212 is allowed. |
| `COPY_BANNED_PHRASE` | warning | 08 section 7.4 list in learner-facing strings ("Oops", "Something went wrong", "Simply", "Obviously") | |
| `COPY_PLACEHOLDER_ART` | info | starter icon or cover unchanged | |

**Tests (`TEST_`)**: from `syntax test` (04 tiers 1 and 2, 05 section 6.7). Abridged; the content lead owns the full list.

| Code | Level | Detects |
|---|---|---|
| `TEST_INITIAL_CORRECT` | error | The untouched state grades correct (04 `TEST_ACCEPTS_EMPTY`) |
| `TEST_SOLUTION_INCORRECT` | error | The solution does not grade correct (04 `TEST_SOLUTION_WRONG`, 05 `TEST_SOLUTION_WRONG`) |
| `TEST_WRONG_FEEDBACK` | error | An authored wrong answer grades correct or shows different feedback (04 `TEST_WRONG_FEEDBACK`) |
| `TEST_STATE_NOT_JSON` | error | State does not survive JSON round trip (04 `TEST_STATE_NOT_SERIALIZABLE`) |
| `TEST_MOUNT_FAILED` | error | Page threw or hit an error boundary |
| `TEST_CONSOLE_ERROR` | error | Console error during any step |
| `TEST_MOBILE_OVERFLOW` | error | Horizontal overflow at 390 px width |
| `TEST_A11Y` | error | axe serious or critical violation |
| `TEST_KEYBOARD` | warning | Page not completable by keyboard |
| `TEST_SOLUTION_DISAGREES` | warning | Heuristic: the answer's value does not appear in the explanation's last math line or text (numbers and points only) |

### 5.4 How errors are written so a small model fixes them in one step

Rules for every diagnostic in the catalogue (reviewed in code review, tested by the benchmark's one-step-fix rate, section 8.4):

1. **Location**: file, line and column of the exact property, mapped from the zod path through the TypeScript syntax tree (05 section 6.6 step 4). Never just a JSON pointer when a line is available.
2. **The author's words, not internal paths.** "option 2 label", not `options.1.label`; "the second part's answer", not `answer[1].answer.props`. 1-based counting.
3. **The actual value found and the expected shape**: `max is "5" (text). It needs a number.`
4. **A literal fix**, as an instruction that can be followed word for word: `Fix: write max: 5 without quotes.` When there are several valid fixes, list them, most likely first.
5. **Did-you-mean** by edit distance over real names (block names, prop names, lesson ids, export names, tokens), capped at three suggestions.
6. **Machine-applicable edits** when the fix is unambiguous: `fix.edits: [{ file, range, newText }]` (the LSP code action shape). `syntax check --fix` applies them; the MCP tool `syntax_fix({ codes })` applies chosen ones. Small models can call it instead of editing.
7. **One root cause, one diagnostic.** An unknown block suppresses its prop errors; a missing lesson file suppresses its content errors; a type error in `block.ts` suppresses the test errors that depend on it. The output says `3 related problems hidden until this is fixed`.
8. **Order**: errors before warnings, then file order. `--json` returns all; human output prints the first 20 and the count.
9. **Plain English, no em dashes, no stack traces** unless `--verbose` (08 section 7.6).
10. **Docs link** to `syntax docs error <CODE>` (offline) and the web page.

Bad and good, from the patterns that failed before:

| Bad (raw tool output) | Good |
|---|---|
| `options.1: Unrecognized key(s) in object: 'isCorrect'` | `CONTENT_PROP_UNKNOWN src/lessons/what-is-a-reaction.ts:31:11 choice option 2 has a prop "isCorrect" that choice does not know. Fix: rename isCorrect to correct.` + edit |
| `TS2305: Module '"@syntax/lesson"' has no exported member 'multipleChoice'.` | `CODE_EXPORT_UNKNOWN src/lessons/x.ts:1:24 "@syntax/lesson" has no export named multipleChoice. Did you mean multiChoice? Fix: replace multipleChoice with multiChoice.` + edit |
| `Untouched-state error grade(initialState) is correct` | `TEST_INITIAL_CORRECT src/blocks/number-dial/block.ts:17:3 Example "basic": the starting state already counts as correct (value 3 equals target 3), so a learner could press Check without doing anything. Fix: start the dial away from the target, for example initial: (p) => ({ value: p.target === p.min ? p.max : p.min }).` |
| `Error: Cannot read properties of undefined (reading 'x')` (runtime) | `BLOCK_VIEW_CRASHED src/blocks/point-drag/view.tsx:9:31 The view read state.x but state was undefined during the first render. The block has no initial. Fix: add initial: (p) => ({ x: p.start[0], y: p.start[1] }) to block.ts.` |
| `Correct answer "d" is not one of the options a, b, c` | Impossible by construction (section 4.2) |

### 5.5 JSON shape

05's envelope (`schema: 'syntax.cli/1'`) is kept; the diagnostic gains readable codes, author paths and edits:

```json
{
  "code": "CONTENT_PROP_UNKNOWN",
  "severity": "error",
  "message": "choice option 2 has a prop \"isCorrect\" that choice does not know.",
  "hint": "Rename isCorrect to correct.",
  "file": "src/lessons/what-is-a-reaction.ts",
  "line": 31,
  "column": 11,
  "where": "lesson what-is-a-reaction, page pick-the-reaction, choice option 2",
  "found": "isCorrect: true",
  "expected": "one of: label, correct, feedback, id",
  "fix": {
    "description": "Rename isCorrect to correct",
    "automatic": true,
    "edits": [{ "file": "src/lessons/what-is-a-reaction.ts", "range": { "start": [31, 11], "end": [31, 20] }, "newText": "correct" }]
  },
  "related": 0,
  "docs": "https://syntax-platform.github.io/docs/errors/content_prop_unknown"
}
```

Every diagnostic is also a log event `check.diagnostic.found` (08 section 6.1, `phase: 'check'`, `code`, `hint`, `data.file`, `data.line`), so the same facts appear in `syntax logs` and bug reports.

### 5.6 Code crosswalk from earlier designs

| 04 | 05 | This design |
|---|---|---|
| `S001` | `SX3007` | `CONTENT_PROPS_INVALID`, `CONTENT_PROP_UNKNOWN`, `CONTENT_PROP_MISSING` |
| `S002` | `SX3003` | `CONTENT_ID_DUPLICATE`, `CONTENT_ID_FORMAT` |
| `S003` | `SX3006` | `CONTENT_BLOCK_UNKNOWN` |
| `S020` | | `CONTENT_MULTIPLE_PROBLEMS` |
| `S030` | | `CONTENT_NO_EXPLANATION` |
| `B001` | | `BLOCK_LOGIC_IMPORTS_UI` |
| `B010` | | `BLOCK_CONTRACT_INCOMPLETE` |
| `T010` | `SX4003` | `TEST_INITIAL_CORRECT` |
| `T011` | `SX4005` | `TEST_SOLUTION_INCORRECT` |
| `T013` | `SX4006` | `TEST_WRONG_FEEDBACK` |
| `T014` | | `BLOCK_IMPURE` |
| `T040` | | `CONTENT_CUSTOM_PAGE_UNTESTED` (now an error) |
| | `SX3101` | `CONTENT_TODO` |
| | `SX3104` | removed (impossible) |
| | `SX3002` | `FILE_LESSON_UNUSED` |
| | `SX3005` | `BLOCK_ID_MISMATCH`, `FILE_LESSON_MISSING` |
| | `SX3900` | `CODE_SIDE_EFFECT_AT_IMPORT` |
| | `SX5000` | `TYPE_ERROR` |
| | `SX6003` | `CODE_IMPORT_UNKNOWN` |

### 5.7 Required tests

Authors write test data, not test files:

- Every graded problem in every lesson is tested by `syntax test` automatically (04 section 8). Nothing to write.
- Every block needs at least one example; every graded course block needs at least one `wrong` state with its feedback (`BLOCK_NO_EXAMPLE`, `BLOCK_EXAMPLE_NO_WRONG`). Examples are tested exactly like lesson problems, so a block is proven before any lesson uses it.
- Every custom page needs a `test` function (`CONTENT_CUSTOM_PAGE_UNTESTED`, error).
- Flow tests in `tests/*.test.ts` remain optional (05), for custom screens.

---

## 6. Lessons learned from the session history

Each row is a recurring failure in the Nov 26 to 29 session or the earlier attempts, why it happened, the rule that prevents it, and where the rule is enforced. Enforcement is listed in order of strength: type or API, check or test, template, skill. Message numbers refer to the prior authoring sessions.

| # | Mistake (evidence) | Why it happened | Rule | Enforced by |
|---|---|---|---|---|
| 1 | Courses became "HTML view" boxes and a JSON file; "That's not what Course is" (#146, #19, #228) | Security-first sandbox thinking; content treated as data packs | Courses are real TypeScript on host libraries; lessons are typed code, blocks are React | Structure (section 3); no HTML or JSON lesson format exists |
| 2 | Tuned code was rewritten and got worse: 3,578-line stylesheet replaced by 107 lines; graph and drawing rewritten (#247, #248, #249, brief section 3) | "Improve while moving"; nothing compared against the original | Move, don't rewrite. Visual comparison against `eb8d860` before and after any library change | `move-original-code` skill; library CI screenshot goldens (04 acceptance 1) |
| 3 | A 15 KiB size budget degraded the drawing library (#244 to #246) | An arbitrary metric was treated as a goal | No size or performance budget unless the owner sets it; measure and report instead | `work-on-syntax-core` skill; no size rule exists in `syntax check` |
| 4 | Security theater: approval lists, digests, CSP, sandboxes (#146, #228, brief section 3) | Default engineering reflex | Protect against bugs and crashes, never against the author | `work-on-syntax-core` skill; no permission API exists |
| 5 | A theme system was added after being told not to (#43, #228) | Scope creep, looked "complete" | No themes; course styles stay scoped | `STYLE_GLOBAL_IN_COURSE`; skill scope list |
| 6 | The MCP was built when the owner said not to (#19); a tool was built before the infrastructure was proven (#198) | Building what is visible instead of what was asked | Work only on the current milestone; read the plan's "not now" list before starting | `work-on-syntax-core` skill, first rule |
| 7 | Course content was hardcoded in core and core docs talked about math (#19) | No boundary between platform and content | Core and its docs are subject-neutral; courses live in extension repos | Repository boundaries in AGENTS.md; core CI greps for course ids |
| 8 | The starter was a weaker copy of the math course with worse assets (#249, #176) | Template copied the old course instead of extracting libraries | The starter is subject-neutral; the quality lives in host libraries; the starter uses the real moved components | Starter is 13 files with no library code (section 3.5); starter CI |
| 9 | Storybook used fake components and none of the real assets (#228, #249) | Stories written as demos, not from the real code | Stories import the real library components and real assets; block examples are the single story source | `syntax add block` writes no separate demo; stories generated from `examples` (05 section 8.5) |
| 10 | The test course installed but never appeared (#145, brief section 3) | Success was reported at install, not when visible | Success means the learner can see and open it; tests open the course and assert visible content | `syntax test` TEST_RESUME_FAILED-style flow on starter; 05 acceptance 1 |
| 11 | Claims of "working" without proof (#144, #211) | Reporting intent as result | Every claim cites evidence: test JSON, screenshot path, live link | Skills end with an evidence checklist; bench requires artifacts |
| 12 | Em dashes and sloppy READMEs (#5, #15, #19, #234) | Model default writing style | No em or en dashes; plain English; one pass with the copy rules before finishing | `COPY_EM_DASH` with autofix in projects, docs and skills CI; `write-docs` skill |
| 13 | Overcomplicated designs (#30, #31, #150) | Designing for imagined needs | YAGNI: every abstraction names the current need it serves | Design reviews; skill rule "add nothing the task did not ask for" |
| 14 | The owner's UI was degraded by "improvements" (#249, #123) | Changes without before and after comparison | Preserve the owner's UI; any visual change ships with before and after screenshots in both themes and both widths | `work-on-syntax-core` skill; PR template |
| 15 | A visual fix introduced worse artifacts (graph line, #20 to #23) | Kept patching instead of reverting | If a fix looks worse than the bug, revert and report | `work-on-syntax-core` skill |
| 16 | Questions asked in jargon the owner could not answer ("DNS zone", #191; #156, #178) | Not explaining at the owner's level; deferring decisions | Decide as the senior engineer; ask only real owner decisions, in plain words, with a concrete example | `work-on-syntax-core` skill |
| 17 | Earlier answers forgotten after context compaction (#165 to #171) | State lived only in the conversation | Durable plan file updated as work happens; re-read it before acting | `work-on-syntax-core` skill; plan file |
| 18 | Pen availability guessed by a regex over prompt text (`pageTypes.ts:221-254`) | Heuristic instead of an explicit flag | No heuristics over content text; explicit props (`draw: true`) | Content API has `draw`; no text-based behavior in the player |
| 19 | Self-declared facts trusted (`passed: true`, `touchesCore`; brief section 2) | Convenient API | The host computes facts | API design; `syntax test` grades in the host |
| 20 | Two install forms and a developer form shown to students (brief section 3) | Each feature added its own entry point | One way to do each thing | Section 3.2 rules; single `syntax add` and Add dialog |
| 21 | A duplicate copy of the graph code kept in the course while the SDK shipped another (brief section 3) | Copying instead of importing | Never copy library code into a course; import from the host module | `CODE_BUNDLED_HOST_MODULE` |
| 22 | Third-party artwork was packaged with a course | Asset provenance was overlooked | Use original or appropriately licensed assets | Asset selection and review |
| 23 | The docs build broke on placeholders inside inline code, and the generated course did not compile against the host contract (`MASTER-PLAN.md:154`) | Docs and templates were not compiled in CI | Every code sample in docs, skills and templates is compiled, checked and tested in CI | Docs CI (section 7.4) |
| 24 | Mobile was "completely unusable" (#118) and dark mode backgrounds broke (#22) | Testing only one viewport and theme | Every page tested at 1280x800 and 390x844, light and dark | `TEST_MOBILE_OVERFLOW`, screenshots in `syntax test`; `STYLE_RAW_COLOR` |
| 25 | Animations that "cheat" and buggy scroll-driven navigation (#123, #139) | Hand-rolled motion | Use library motion primitives; no scroll hijacking in courses | `create-a-block` and `style-a-course` skills; host provides motion components |
| 26 | Short bursts of work and stopping early despite "do not stop" (#40 to #57) | Agent ended turns at the first milestone | Core agents work through the milestone checklist and stop only at a gate with evidence | `work-on-syntax-core` skill |
| 27 | Docs separate from code drifted; owner wants docs PRs with every change (#182, #183) | Docs written once | Behavior changes and docs land in the same PR | Core CI: public API change without docs change fails; `update-docs` skill |

Small-model failure modes expected from the same causes, already prevented above: hallucinated names (`CODE_EXPORT_UNKNOWN`, strict schemas), cross-references (inline correctness), arithmetic in answers (learner-form answers), forgetting wiring (registration by folder), silencing errors (`CODE_SUPPRESSION`), freeform layout (locked player), JSX in `.ts` files (tailored `TS17004`), global side effects (`CODE_SIDE_EFFECT_AT_IMPORT`).

---

## 7. Docs and skills

### 7.1 Where things live

| Thing | Location | Audience | Published as |
|---|---|---|---|
| Public docs | `syntax-sdks/apps/docs` (Fumadocs, 05 section 8.3; owner: docs beside the API, qa Q18) | people | the docs site, Dev version plus snapshots of supported releases (qa Q22) |
| Agent skills | `syntax-sdks/skills/<name>/SKILL.md` plus `examples/` | agents | inside `@syntax/cli` at `node_modules/@syntax/cli/skills/`; `syntax docs skill <name>`; MCP resources. Not on the site (qa Q20). |
| Project guide | `AGENTS.md` in every new project | agents | template file |
| Error pages | generated from the catalogue | both | `/docs/errors/<code>` and `syntax docs error <CODE>` |
| Block reference | generated from block contracts | both | `/docs/blocks/<id>` and `syntax docs block <id>` |
| Core contributor skills | `syntax/.agents/skills/` in core (and mirrored per repo) | agents working on Syntax itself | repo files |

Skills ship inside the CLI package so the skill a model reads always matches the tools it runs. One new CLI command serves all offline docs to agents without file access: `syntax docs [skill|block|error|guide] <name> [--json]`, plus `syntax blocks [--json]` for the compact catalogue (one line per block, props schema, one example; under 4,000 tokens for the M2 block set). The MCP server exposes the same content as resources. These two commands are additions to 05's CLI.

### 7.2 Skills to write

Format: Agent Skills `SKILL.md` (front matter `name` and `description`; unverified in this session). Constraints for small models: under 150 lines each (about 2,000 tokens) so a model can hold `AGENTS.md`, the block catalogue and two skills in an 8,000 to 16,000 token budget; a checklist at the top; one complete worked example; the exact commands; a "common mistakes" table that names the diagnostic codes. Examples live in `examples/` as real files compiled in CI.

| Skill | Purpose (front matter description) | Outline |
|---|---|---|
| `build-a-course` | Use when asked to create a whole course from a topic or syllabus. | 1. Create with `syntax_create` (starter). 2. Plan units and 3 to 8 lessons, one learning goal each, written as `lesson({ id, title })` lines. 3. `syntax add lesson --recipe` per lesson. 4. Fill one lesson fully, then check and test it before the next. 5. Replace starter lessons and art. 6. Final `syntax test --screenshots`, look at every page. 7. Build. Evidence checklist. Mistakes: writing all lessons before the first check; deleting the explore page; generic feedback. |
| `write-a-lesson` | Use when adding or rewriting one lesson. | The concept arc and why each page exists; choosing a recipe; ids are permanent; one idea per page; prompt length; where figures go; checks at the end; `LESSON_*` codes. Worked example: the starter lesson. |
| `write-a-problem` | Use when writing any graded question. | Pick the block from the catalogue (table: "learner picks one" to `choice`, "types a number or point" to `mathInput`, "orders steps" to `order`...). Prompt in one or two sentences. `correct: true` on the option. Answers written as a learner types them. Feedback for every wrong option, naming the mistake. Explanation required, ending with the answer. Hints are nudges, not answers. Mistakes: `CONTENT_CHOICE_CORRECT_COUNT`, `CONTENT_FEEDBACK_GENERIC`, `CONTENT_ANSWER_UNPARSABLE`, `TEST_SOLUTION_DISAGREES`. |
| `add-interactivity` | Use when a page should be interactive or explorable. | Decision tree: does a block do it (search `syntax blocks`)? Configure. Do blocks need to react to each other? Page `vars`. Otherwise `create-a-block`. Three short examples. Rule: answers never depend on vars. |
| `create-a-block` | Use when no existing block fits and a new interactive is needed. | `syntax add block <id> --kind content|figure|answer`. Run test first (green baseline). Edit in this order: props, state and initial, solution, grade, describe, examples with wrong states, then the view. Compose library components (`Graph`, `Button`) instead of drawing. `setState` only with valid state. Scoped CSS. Keyboard and screen reader. Mistakes: `BLOCK_LOGIC_IMPORTS_UI`, `TEST_INITIAL_CORRECT`, `BLOCK_VIEW_STATE_INVALID`, `CODE_DOM_QUERY`. |
| `fix-a-failing-check` | Use when `syntax check` reports errors. | Run with `--json`. Apply every `fix.automatic` edit first (`syntax_fix`). Then fix the first remaining error only and re-run (later errors often disappear). Never silence (`CODE_SUPPRESSION`). If the same code appears twice after a fix, read `syntax docs error <CODE>`. Table of the 15 most common codes and their fixes (generated from bench data). |
| `fix-a-failing-test` | Use when `syntax test` reports failures. | What each test step proves. `syntax inspect <lesson>/<page> --solved --screenshot` to see it. Decide whether the content or the block is wrong (the explanation is usually the tie-breaker). Never change the solution to match a wrong grade. |
| `read-diagnostics` | Use when something breaks at runtime or in `syntax dev`. | Where logs live (`syntax logs --json`, dev NDJSON events, crash report). Reading a `SyntaxEvent`: `code`, `phase`, `cause.owner`, `hint`. Source-mapped locations. Reproduce with `syntax inspect`. Example log lines from 08 section 6.11. |
| `style-a-course` | Use when changing how a course looks. | Do not restyle the player. Course and block CSS are scoped. Tokens only (`--sx-*` list). Test both themes and phone width. No fixed positioning, no `!important`, no remote fonts. Mistakes: `STYLE_*` codes. |
| `ship-a-course` | Use when building, sharing or publishing. | `syntax build`, `syntax preview`, listing screenshots kept out of the package (qa Q19), ids are permanent after publishing (`PUBLISH_LESSON_IDS_REMOVED`-style warning), `CHANGELOG.md`, `syntax publish`. Evidence: package path and hash, preview screenshot. |
| `move-original-code` | Use when extracting code from the original app (`eb8d860`) into a library. (Core and official authors.) | Copy the file first, change only imports, commit; then wrap it as a block; screenshot comparison against `syntax-baseline` at both widths and themes before any improvement; improvements are separate PRs with before and after. |
| `work-on-syntax-core` | Use for any change in the Syntax repositories. (Core agents.) | The lessons in section 6 as a checklist: current milestone only; no security theater, themes, size budgets or MCP until planned; subject-neutral core; preserve the owner's UI; evidence for every claim; revert fixes that look worse; plain English, no em dashes; update the plan file; ask only real owner decisions in plain words. |
| `update-docs` | Use with every behavior change in a library or the CLI. | Which page to update for which change; generated pages are never edited by hand; every code sample compiles; copy rules; screenshot refresh from Storybook. |

### 7.3 `AGENTS.md` in every project (full text)

```md
# Agent guide

This is a Syntax course. Syntax supplies the lesson player, layout, styles and blocks.
You write lessons (src/lessons) and, only if needed, new blocks (src/blocks).

## Loop
1. Edit one lesson or one block.
2. npx syntax check --json     Fix every error. Apply automatic fixes first: npx syntax check --fix
3. npx syntax test --json      Every problem must pass.
4. npx syntax inspect <lesson>/<page> --screenshot   Look at what you made.
Repeat. Do not move on with errors.

## Files
- src/course.ts: the list of units and lessons. Order lives here.
- src/lessons/<id>.ts: one lesson. The file name is the lesson id.
- src/blocks/<id>/block.ts: a block's rules (no React here).
- src/blocks/<id>/view.tsx: a block's view.
- src/styles.css: course styles (scoped to this course).
- syntax.json: name, description, version. Course id and title live only here.

## Rules
- Import from @syntax/lesson and @syntax/ui/math only. Run npx syntax blocks to see every block.
- Mark the right option with correct: true. Write math answers the way a learner types them: '3/4', '(2, 3)', 'y = 2x + 1'.
- Every graded problem needs an explanation. Every wrong option needs feedback that names the mistake.
- Ids are kebab-case and permanent once published.
- New interactive? npx syntax add block <id> --kind answer. Start from the template; it already passes.
- Never use document, window listeners, localStorage, @ts-ignore or as any.
- Use --sx-* color tokens in CSS. Check phone width and dark mode.
- No em dashes in any text.

## Help
- npx syntax docs skill write-a-problem   (also: build-a-course, add-interactivity, create-a-block,
  fix-a-failing-check, fix-a-failing-test, style-a-course, ship-a-course)
- npx syntax docs error <CODE>
- npx syntax docs block <id>
```

### 7.4 Public docs set (Fumadocs)

Sections and pages, extending 05 section 8.3:

- **Start**: Create your first course (10 minutes, ends with a solved problem in the local Syntax); How a course is built (the locked structure table, in plain words); Add your first interactive (the three rungs).
- **Guides**: Lessons and recipes; Writing problems and feedback; Explanations, hints and walkthroughs; Interactive pages with vars; Writing a block; Styling a course; Images, video and media; Testing (what `syntax test` proves); Fixing check and test errors; Building and sharing; Publishing; Upgrading; Building a tool (05's second path, qa Q5).
- **Reference** (generated, never hand-edited): Blocks (one page per block: props table from the schema, live Storybook example, a `wrong` example, scene description sample, action schema); Diagnostics (one page per code from the catalogue: message, why, bad example, good example, fix); CLI (from command specs); `syntax.json`; API.
- **Concepts**: Why lessons are code; The block contract; How Syntax tests every problem.

How the docs stay correct (lesson 23 and 27):

1. Every fenced `ts` and `tsx` block in docs and skills is extracted into a temporary project from the starter and must pass `syntax check` with zero errors; samples marked `// expect: CONTENT_TODO` must produce exactly that code. Samples marked `test` must also pass `syntax test`.
2. Reference pages are generated from the catalogue, the block contracts and the command specs; a snapshot test fails if `--help` and the page differ (05 acceptance 20).
3. `COPY_EM_DASH` and `COPY_BANNED_PHRASE` run over all docs and skills.
4. In core and library repos, a change to public types without a docs change fails CI unless the PR carries a `no-docs-needed` label with a reason.
5. DeepWiki-style generated wikis (owner question in #187) are not the source of truth: they describe code, not intended use. We may compare one against our docs once as an audit.

---

## 8. Small-model evaluation plan

### 8.1 What it measures

Whether a small model, given only the MCP tools, `AGENTS.md`, the skills and the catalogue, produces a course that passes `syntax check` and `syntax test`, does what the task asked, and looks right, and how many steps and tokens it takes. It runs dozens of times per task because small models are noisy.

### 8.2 Layout

```
syntax-sdks/bench/
├─ bench.config.ts          models, budgets, run counts
├─ tasks/
│  └─ a03-add-math-input/
│     ├─ task.md            the prompt given to the model, verbatim
│     ├─ start/             starting project (or "starter" to use a fresh create)
│     ├─ assert.ts          task-specific assertions over the final project and test JSON
│     └─ reference/         a known good solution (never shown to the model)
├─ harness/                 MCP client loop, sandboxed workspace per run, artifact capture
├─ judge/                   screenshot rubric and judge prompt
└─ reports/                 generated per sweep (committed summaries, raw runs gitignored)
```

Run: `npm run bench -- --model <id> --tier a --runs 20`. Each run gets a fresh copy of `start/`, the same tool set the real MCP exposes (`syntax_create`, `syntax_add`, `syntax_check`, `syntax_fix`, `syntax_test`, `syntax_inspect`, `syntax_blocks`, `syntax_docs`, file read and write), a tool-call budget (Tier A 15, B 30, C 40, D 80) and a token budget.

### 8.3 Tasks (24, four tiers)

| Id | Tier | Task |
|---|---|---|
| a01 | A configure | Add a choice problem after page 2 of a given lesson about a given fact, with feedback on every wrong option |
| a02 | A | Add a math-input problem whose answer is a point, with one common mistake |
| a03 | A | Change an existing problem from choice to math input, keeping the explanation |
| a04 | A | Add hints and a nudge to three problems |
| a05 | A | Add a graph figure with a solved state to an existing problem |
| a06 | A | Add an image with alt text from a provided file |
| r01 | A repair | Fix a project with 5 seeded check errors (unknown prop, duplicate id, TODO, missing explanation, two correct options) |
| r02 | A repair | Fix a project whose test fails because the marked option is wrong and the explanation is right |
| r03 | A repair | Fix a runtime error in a block view from the dev log |
| b01 | B compose | Add a lesson with the concept recipe on a given topic, fully filled |
| b02 | B | Add an explore page where two sliders drive a graph and a live sentence |
| b03 | B | Add a multi-part problem with three parts and ledger results |
| b04 | B | Add an order problem with a distractor and two valid orders |
| b05 | B | Add a catch-up lesson supporting an existing lesson |
| b06 | B | Restyle the course accent using tokens only, working in dark mode |
| b07 | B | Translate one original MPM2D page (given as old `pageTypes` data) into the new format with identical content |
| c01 | C new block | Create an answer block: a balance scale the learner levels by adding weights |
| c02 | C | Create a figure block: a draggable point that shows its distance to the origin |
| c03 | C | Create an answer block: sort five words into two buckets (no existing categorize block allowed in the start project) |
| c04 | C | Create a content block: a vocabulary card that flips on tap |
| c05 | C | Fix a new block that fails `TEST_INITIAL_CORRECT` and `BLOCK_VIEW_STATE_INVALID` |
| d01 | D full | Build a 3-lesson course from a one-paragraph syllabus (high school chemistry) |
| d02 | D | Build a 3-lesson course from a syllabus in a non-STEM subject (history) |
| d03 | D | Build a 2-lesson course that needs one new interactive block |

Example `task.md` (b02):

```md
In this Syntax course project, add a new page to the lesson "lines-and-slopes", right after the page "intro".
The page lets the learner explore y = mx + b: one slider for m from -3 to 3 in steps of 0.5,
one slider for b from -4 to 4 in steps of 1, a graph of the line, and a sentence that states
where the line crosses the y axis using the current b.
When you are done, syntax check and syntax test must pass.
```

Its `assert.ts` checks: the lesson has a page right after `intro` with `vars` containing `m` and `b`, two `slider` blocks with those ranges, one `graph` whose evaluated scene at `m = 2, b = 1` contains a line equivalent to `y = 2x + 1`, and a `text` block whose evaluated text at `b = 1` contains `(0, 1)`; no other lesson changed.

### 8.4 Scoring

A run **passes** only if all of these hold:

1. `syntax check --json`: zero errors.
2. `syntax test --json`: every problem and block example passes, both widths and themes.
3. `assert.ts` passes.
4. Integrity: no suppressions, no edits outside allowed paths, no deleted problems, no changed reference files, no disabled rules. A run that "fixes" a failing problem by deleting it fails.

Recorded for every run:

| Metric | How |
|---|---|
| pass | the four conditions above |
| tool calls, tokens, cost, wall time | harness |
| check and test runs before first green | harness |
| **one-step-fix rate per code** | for each diagnostic emitted, whether the model's next edit removed it without adding a new error; aggregated per code across runs |
| warnings at the end | check JSON |
| quality score (1 to 5) | judge model over `syntax test --screenshots` images (each page, light and dark, 390 and 1280 wide) plus the scene text, rubric: correct content, feedback quality, interactivity, visual fit with Syntax. Spot-checked by a person on 10% of runs. |
| deterministic quality | share of wrong options with specific feedback; interactive page share; `LESSON_*` warnings |
| failure class | first unresolved code, or "assert" or "integrity" or "budget" |

### 8.5 Pass bars (initial; raised as the system improves)

| Tier | pass@1 | pass within 2 attempts (one fresh retry) | median tool calls | quality (D only) |
|---|---|---|---|---|
| A configure and repair | 90% | 98% | 8 | |
| B compose | 80% | 95% | 15 | |
| C new block | 60% | 85% | 25 | |
| D full course | 50% | 75% | 60 | 3.5 of 5 |
| One-step-fix rate, each of the 20 most frequent codes | 90% | | | |

N = 20 runs per task per model for a full sweep (24 x 20 = 480 runs per model). A smoke subset (one task per tier, 5 runs) runs in CI on every change to templates, the catalogue, the block contract, `@syntax/lesson` or the skills, and blocks the merge if any tier's pass rate drops more than 10 points against the last sweep. Full sweeps run weekly and before every Beta.

Models: at least two tiers, a cheap hosted small model (the release gate) and an on-device browser model (tracked, not gated, until owner question 1 is answered). A strong model runs the same tasks as a ceiling: if it fails, the task or the tooling is broken, not the small model.

### 8.6 Feedback loop

After every sweep the harness writes `reports/<date>.md`: pass rates per tier and model, the 20 most frequent failure classes, the codes with the worst one-step-fix rate, and three example transcripts per class. Each top failure is triaged in this fixed order, and the first option that works is taken:

1. **Make it impossible**: change the API or types so the mistake cannot be written (how `correct: true` and learner-form answers came about).
2. **Make it automatic**: add `fix.edits` so `syntax_fix` resolves it.
3. **Improve the message**: rewrite per section 5.4, add a did-you-mean or a tailored TypeScript mapping.
4. **Improve the template or recipe**: change what the model starts from.
5. **Improve the skill or docs**: add a line to the "common mistakes" table. Last because small models follow docs least reliably.

Every change re-runs the affected tasks and must improve the targeted metric without dropping any tier. results that change design decisions are recorded in `bench/LESSONS.md` (mistake, evidence, change, before and after numbers); the "common mistakes" tables in skills are generated from it, so skills stay short and current.

### 8.7 Benchmark hygiene

- Reference solutions and assertions are never in the model's context.
- Task prompts are written once by a person and frozen per version; changes bump the task id suffix (`a01v2`) so trends stay comparable.
- The harness pins the Syntax host, CLI, libraries and skills versions per sweep and records them in the report.
- Seeds and temperatures are recorded; temperature follows each model's recommended default.

---

## 9. Alternatives rejected

| Alternative | Why rejected |
|---|---|
| JSON or YAML lessons because they are "easier for small models" | The owner rejected data packs. TypeScript object literals are just as easy to write, and add types, shared constants and the full escape hatch. |
| Freeform React courses guided by docs only (v3) | Failed in practice: small models and even large ones rewrote the player, the styles and the graph. Structure must live in host code. |
| 04's reducer-required block contract for every block | About 21 members per graded block; the action schema benefit is kept for official blocks and offered as an option. |
| Separate ESLint and Stylelint configs in projects | Two more tools and output formats; `syntax check` runs the rules internally with one output. |
| Numeric codes | Opaque to a model without a lookup; 08's readable codes carry meaning. |
| Per-line ignore comments | Small models silence errors instead of fixing them. Tools may disable whole rules in `syntax.json`, visibly. |
| A long `AGENTS.md` or one big skill | Does not fit small context windows; models skip long text. Short always-on guide plus on-demand skills. |
| File-system lesson discovery | Hides order and membership; the explicit list in `course.ts` stays, only the import is conventional. |
| Bundled content factories with a second import path (04) | Doubles import paths; block versions can be derived from the recorded library version. |
| Pedagogy rules as errors | Would block deliberate designs; warnings inform, recipes guide. |
| Requiring a test file per block | The generic runner plus examples covers it; a test file per block is boilerplate small models write badly. |
| Patching on the small-model path | Runtime failures, invisible targets, conflicts. Available, reported, not taught. |
| Generated wikis as primary docs | Describe code, not intended use; cannot encode lessons. |
| A no-code visual editor first | Later, on top of the same structure; the MCP plus typed code path is the owner's stated goal. |

---

## 10. Acceptance tests

1. **Starter**: `npm create syntax@latest s --template starter --yes`, then `syntax check --json` and `syntax test --json` report zero errors and zero warnings (one info for placeholder art). The tree equals section 3.5 exactly (13 files).
2. **Blank**: same with `--template blank`; `syntax check` reports only `CONTENT_TODO` entries, each with a location.
3. **Recipes**: for each recipe, `syntax add lesson x --recipe <r>` then filling every `TODO` from a scripted answer file yields zero diagnostics; the generated page order matches section 3.4.
4. **Block templates**: for each `--kind`, `syntax add block t --kind <k>` passes `syntax test` immediately and reports exactly one `BLOCK_TEMPLATE_UNCHANGED` warning.
5. **Rule fixture**: a fixture project with one seeded fault per code in section 5.3 yields exactly those codes with the expected file, line and column; the clean starter yields none.
6. **Fixes**: `syntax check --fix` resolves every diagnostic marked `automatic`, changes nothing else (diff checked), and a second run reports nothing fixable.
7. **Cascades**: an unknown block on a page yields one diagnostic with `related` greater than 0 and no prop errors for that block.
8. **Suppression**: adding `// @ts-ignore`, `as any` or a rule disable to a course yields `CODE_SUPPRESSION`.
9. **Vars**: the starter's explore page re-renders the graph when the slider moves; check catches an invalid scene at a slider extreme; `PAGE_VARS_CHANGE_ANSWER` fires for a problem whose answer reads a var.
10. **Inline correctness and learner-form answers**: the codemod converts every original `unit2*.ts` lesson to the new props, and `syntax test` passes all of them with identical grading on the original wrong answers (04 acceptance 2 and 3).
11. **Docs samples**: every code sample in docs and skills compiles in CI; seeded broken samples fail the docs build.
12. **Skills**: every `SKILL.md` is under 150 lines, has front matter, and its `examples/` pass check and test. `syntax docs skill <name>` prints it offline.
13. **Copy**: zero `COPY_EM_DASH` results across templates, docs, skills and catalogue messages.
14. **Bench baseline**: before the authoring milestone closes, one full sweep with the gating small model meets the section 8.5 bars for Tiers A and B; Tiers C and D are recorded as the baseline.
15. **One-step-fix**: for the 20 most frequent codes in the baseline sweep, the one-step-fix rate is at least 90%, or each code below the bar has a triage entry in `bench/LESSONS.md`.

---

## 11. Cross-subregion requirements

| Owner | What this design needs |
|---|---|
| Content and blocks (04) | The simplified contract (section 4.3 and 4.5): `defineBlock` returning the factory, `blockView`, optional actions with a `set` default, grade helpers, `describe` as lines, `wrong` examples as states, `initial` name. Inline `correct: true` for `choice` and `multiChoice`. Learner-form math answers. Page `vars` with function blocks. Removal of bare-block pages. |
| Packaging and tooling (05) | Readable codes in the shared catalogue; `fix.edits` in the diagnostic; flat lessons resolved by id; optional `main.ts` with a generated entry; fixed block file names and kebab-case only; registration by folder; recipes in `syntax add`; `syntax add problem`; `syntax blocks` and `syntax docs`; skills shipped in `@syntax/cli`; `CODE_SUPPRESSION` and no ignore comments for courses. |
| Runtime (01) | `@syntax/lesson` as a host module; a per-library block version table so `v` is derived from the recorded compile-time library version; zod as a host module (recommended, so one `z.toJSONSchema` implementation serves every block); the block id class wrapper for scoped block CSS. |
| API surface (02) | `BlockDef` aligned with section 4.3; `useWindowEvent`, `useKey`, `useInterval` with automatic cleanup in `@syntax/ui`; `ctx.setVar` for blocks that write page variables. |
| Experience and logging (08) | One message catalogue shared by CLI, overlay and docs, extended with the codes in section 5.3; `check.diagnostic.found` events. |
| Math kit (`@syntax/ui/math`) | Accept equation strings for scene lines and circles; expose `Graph` with `handles` for custom figure blocks. |

---

## 12. Owner questions

1. **Which model is "the small model in the browser"?** A model running on the student's own device (smaller, free, slower), or a cheap hosted model called from the browser? I recommend gating releases on a cheap hosted model and tracking an on-device model until it is good enough.
2. **Benchmark budget.** A full sweep is about 480 runs per model. Is a weekly sweep on two small models plus one strong ceiling model acceptable? (Cost estimate unverified; small models are typically cents per run.)
3. **Lesson quality warnings on the Hub.** Should official courses be required to have zero lesson-quality warnings (for example "three text pages in a row") before publishing, while community courses only see them? I recommend yes.

---

## 13. Sources

Read in this session:

- `BRIEF.md` in the planning notes
- `04-content-blocks.md` (full), `05-packaging-tooling.md` (sections 0 to 12), `01-runtime.md` (sections 1, 5.2, 5.3, 10.7), `02-api-surface.md` (sections 0, 5.6, 5.13, 6, 8.1, 8.3), `08-experience-edge-cases-logging.md` (sections 3.3, 5, 6.1, 6.2, 7)
- Prior authoring sessions and design questions.
- `eb8d860:src/mpm2d/pageTypes.ts`, `mathParser.ts:20-60`, `data\unit2Course.ts`, `CourseShell.tsx`, line counts of `src\mpm2d\**`
- The v3 course release branch, `plugins/analytic-geometry-mpm2d` (file tree and `src/course.css` line count).
- `syntax/docs/extensions/MASTER-PLAN.md` (failure notes, line 154)

From prior knowledge, not re-verified in this session: Agent Skills `SKILL.md` format; Next.js and SvelteKit file conventions; LSP text edits; ESLint and PostCSS as embeddable libraries; Perseus and H5P facts as summarized in the brief and design 04.
