> Detailed design spec. Where this file and docs/v1/DECISIONS.md differ, DECISIONS.md wins.

# Design 04: Content, lessons and blocks

Design lead: content, lessons and blocks subregion of Syntax Extensions V1.
Status: proposal for critique. Date: 2026-11-29.
Ranking used for every trade-off: functionality, then reliability, then simplicity, then extensibility.

## 0. Summary

A course is real TypeScript. Its lessons are typed data built from **blocks**, the same layering that made the original MPM2D course good, with no ceiling: any page or block can be arbitrary React.

Five decisions carry the design:

1. **Lessons are typed TypeScript data made of pages, problems and block nodes.** Authors (and small models) write `problem({ prompt, figure, answer: choice({...}), explanation })`, not programs. The page kinds of the original `pageTypes.ts` become compositions of a problem and an answer block, so adding a new interaction never touches the player.
2. **A block is two halves: pure logic and a React view.** The logic half (`defineBlockLogic`) holds the zod props schema, state schema, `initialState`, a reducer `apply(props, state, action)`, `grade`, `solution`, `solve` (an action script), `describe` (scene graph), upgrades and lint. It imports no React, so it runs in Node. The view half renders state and calls `dispatch(action)`. Because the UI dispatches the same typed actions that tests and agents use, the action schema cannot drift from the real interaction.
3. **The player owns the protocol.** Check, Try again, Reveal, Start over, Next/Previous step, hints, explanations, sounds, attempts, progress and events are implemented once in Syntax (moved from the tuned `GeoLessonPlayer.tsx`), on top of a headless runtime that courses can restyle, extend through slots, or replace entirely.
4. **One generic runner tests every problem.** Tier 1 (Node, milliseconds per problem) proves for every graded block: the start state is not correct, the solution is correct, the action script reaches a correct state, every authored wrong answer produces its authored feedback, state is serializable, upgrades work. Tier 2 (browser) drives the real player through the same driver API that the future MCP server will expose to agents.
5. **Move, don't rewrite.** `BrilliantChoice`, `BrilliantMathInput` plus `mathParser`, `BrilliantPlanBuilder`, `BrilliantWorkedCard`, `BrilliantGraph`, `GeoExplanationModal`, `MathText`, the footer, `CheckmarkGate`, completion and the sound vocabulary are wrapped as blocks and player parts with minimal changes, guarded by visual comparison against `eb8d860`.

## 1. Evidence

### 1.1 The original course (commit `eb8d860`)

| Fact | Source |
| --- | --- |
| Lessons are typed data: `GeoLesson { id, level, number, title, shortTitle, subtitle, completionColor, completionRiveColor, pages, checks }`. | `src/mpm2d/pageTypes.ts:198-210` |
| Eight page kinds in one discriminated union: `explore`, `worked`, `choice`, `multi-choice`, `math-input`, `plan-order`, `read-plan`, `multi-step`. | `pageTypes.ts:44-196` |
| Figures are declarative `GeoScene` objects (points, segments, lines `ax+by+c=0`, polygons, circles, right angles, rise/run), with a `solvedScene` drawn in after solving. | `src/mpm2d/types.ts:1-102`, `pageTypes.ts:76-77` |
| Explanations are steps of `{ text, math?, scene }`. | `pageTypes.ts:14-22` |
| Answer specs are typed and graded by a pure function: `StepAnswerSpec` kinds `number`, `point`, `line`, `circle`, `choice`; `commonMistakes` give targeted feedback; `isFormatError` means "do not burn an attempt". | `src/mpm2d/mathParser.ts:20-60`, `gradeAnswer` at `:366` |
| Usage across the shipped data: `math-input` 37, `choice` 18, `worked` 16, `explore` 12, `plan-order` 9, `multi-choice` 8, `multi-step` 7, `read-plan` 1. | counted from `src/mpm2d/data/*.ts` |
| The player is 1,901 lines and switches on `page.kind` in every handler: `canCheck` (`GeoLessonPlayer.tsx:497-514`), `handleCheck` (`:638-730`), multi-step (`:516-636`), retry (`:732-742`), guided hints (`:198-240`). Every new page kind meant editing all of them. | `src/mpm2d/GeoLessonPlayer.tsx` |
| Attempt policy: lesson pages allow 3 attempts then final `incorrect` (`:700-707`); checks allow 1 (`retryable = !isCheck`, `:650`); multi-step sub-steps allow 2 in lessons and 1 in checks (`:581`); "Why?" opens during retry after 2 attempts (`:949`, `:1794`). | `GeoLessonPlayer.tsx` |
| Retry behaviour differs by interaction: choice clears the selection, multi-choice keeps it, math input keeps the value and pins the hint (`:732-742`). | `GeoLessonPlayer.tsx` |
| Resume is by page id with an index fallback, saved per lesson (`:54-102`, `:298-310`). | `GeoLessonPlayer.tsx` |
| Completion reports `(lessonId, correctChecks, totalChecks, missedCheckIds)`; if a lesson has no checks, its interactive pages are graded instead (`:744-760`). | `GeoLessonPlayer.tsx` |
| Sounds are a fixed vocabulary: `drag-started`, `drag-released`, `highlight-node`, `toggle-on`, `toggle-off`, `lightweight-choice`, `correct`, `hint`, `continue`, `incorrect`, `lesson-complete`, `skill-check-failed`, plus `course-complete`, `xp-tally-1..5`, `xp-tally-final`, `grid-snap`. | `src/services/lessonSounds.ts:4-27` |
| Sema reacts to the evaluation phase (correct: proud; retry: confused; final incorrect: sad). | `GeoLessonPlayer.tsx:944-955` |
| Components are already controlled (`selected`, `evaluation`, `onToggle`), which maps directly onto a block view. Number keys select choices. | `components/BrilliantChoice.tsx:33-80` |
| Pen (draw) availability was guessed by a regex over prompt text. | `pageTypes.ts:224-254` |
| Catch-up lessons branch off a lesson (`supportsLessonId`, `branchSide`, `minutes`, `skillTag`). | `src/mpm2d/data/catchupCourses.ts:3-9` |
| A second lesson model existed for Thinking in Code (`IllustrationPage | GridPage`, `checks`, `xpPerProblem`). | `src/lessons/types.ts:1-50` |

### 1.2 Interactive lesson platforms

An industry study of interactive lesson platforms informed the choices on lesson structure, interaction contracts and testing below. The runner grades the solution state directly to verify every problem is solvable.
### 1.3 Khan Academy Perseus (read via GitHub API, `Khan/perseus` main)

| Fact | File |
| --- | --- |
| Packages split by concern: `perseus-core` (types, parsers, widget logic), `perseus-score` (scoring, no rendering), `perseus` (renderer), `perseus-editor`, `perseus-linter`. | `packages/` |
| Naming convention: `UserInput` (learner state), `ValidationData` (answerless), `Rubric` (answer data). Validator returns "invalid" if input is not ready; scorer returns `{ type: "invalid", message }` or `{ type: "points", earned, total, message }`. | `packages/perseus-core/src/validation.types.ts` |
| Scorers live in a registry separate from widgets (`registerWidget(type, scorer, validator)`); a widget without a scorer does not count toward the score. | `packages/perseus-score/src/widgets/widget-registry.ts` |
| `WidgetLogic { name, version: {major, minor}, defaultWidgetOptions, accessible, getPublicWidgetOptions }`; only the major version triggers migrations through a `WidgetOptionsUpgradeMap`. | `packages/perseus-core/src/widgets/logic-export.types.ts`, `widgets/radio/index.ts` |
| `WidgetExports` include `getCorrectUserInput(options)` and `getStartUserInput(options)`. | `packages/perseus/src/types.ts:409-445` |
| `getPromptJSON()` returns a documented JSON view of a widget for AI tools (`RadioPromptJSON { options[{value,id,rationale}], userInput }`). | `packages/perseus/src/widget-ai-utils/radio/radio-ai-utils.ts` |
| About 50 lint rules over content: image alt text, math without dollars, unbalanced delimiters, table missing caption, per-widget error rules, inaccessible widget. | `packages/perseus-linter/src/rules/` |

### 1.4 H5P (read via GitHub API, `h5p/h5p-multi-choice`)

| Fact | File |
| --- | --- |
| `library.json` declares `machineName`, `majorVersion/minorVersion/patchVersion`, `preloadedDependencies` (including `H5P.Question`). | `library.json` |
| `semantics.json` is a field schema (group, text, list, `library` for nesting other content types, `showWhen` conditional fields) used to validate content and generate the editor. | `semantics.json` |
| Question contract implemented as instance methods: `getAnswerGiven`, `getScore`, `getMaxScore`, `showSolutions`, `resetTask`, `getXAPIData`, `getCurrentState`, `getTitle`. | `js/multichoice.js:530-1125` |
| `upgrades.js` maps `major -> minor -> contentUpgrade(params, finished)`, migrating content step by step. | `upgrades.js` |

### 1.5 What we take, and what we change

| Idea | From | Our form |
| --- | --- | --- |
| Pages of typed components; Problem with prompt, one solvable, explanation steps, difficulty | Industry study | `Page`, `ProblemNode` (section 3) |
| Scoring separate from rendering, runnable on a server | Perseus | `BlockLogic` imports no React; the runner imports logic only |
| `invalid` result that does not cost an attempt | Perseus, original `isFormatError` | `Grade.kind = 'invalid'` |
| Start input and correct input | Perseus `getStartUserInput`, `getCorrectUserInput`; H5P `resetTask`, `showSolutions` | `initialState(props)`, `solution(props)` |
| Scene graph and user action schema | Industry study | `describe()` and `actions` (zod, emitted as JSON Schema) |
| Major-only versions with stepwise upgrades | Perseus, H5P | `version: number`, `upgrades: { [fromVersion]: fn }` |
| Schema drives validation and editors | H5P `semantics.json` | zod props schema, `z.toJSONSchema()` (zod 4 is already a dependency: `syntax/package.json:38`, `"zod": "^4.6.7"`) |
| Content lint with fix hints | Perseus linter | `lint()` per block plus content rules, coded errors (section 8) |
| Interactive to interactive values | Industry study | page-scoped `ctx.shared` store |
| What we drop | | One compiled program per problem; H5P's stateful instances (they need mounting to test); the original's page-kind switch statements |

## 2. Packages and where code lives

The runtime and API leads own the loader and the host-module mechanism. This design assumes the brief's model: official libraries are provided live by the host. One refinement is required by versioning (section 5.6): **content factories are bundled into the course; implementations are host-provided.**

| Package | Contents | Bundled into course or host-provided |
| --- | --- | --- |
| `@syntax/lesson` | Course model types, `defineCourse/defineUnit/defineLesson`, `page`, `problem`, `custom`, `defineBlockLogic`, `defineBlock`, the headless runtime `useLessonRuntime`, the default `LessonPlayer` and its parts, the driver | host-provided |
| `@syntax/lesson/content` | Pure factory functions and types only (`page`, `problem`, `lesson`, `custom`) | bundled (tiny) |
| `@syntax/lesson/testing` | Tier 1 runner core and helpers (Node) | dev dependency |
| `@syntax/blocks` | Core blocks (logic plus views): text, image, choice, order, match... | host-provided |
| `@syntax/blocks/content` | Generated factories: `choice()`, `text()`... each stamps `{ block, v }` at build time | bundled |
| `@syntax/ui/math` | Math UI components and shared math logic | host-provided |
| `@syntax/blocks/math` | `graph`, `math-input`, `number-line`, `plot`, `explore-graph` | host-provided, with factories bundled through `@syntax/blocks/content` |

The original code is moved from `eb8d860:src/mpm2d/*`, with components in `@syntax/ui/math` and blocks in `@syntax/blocks/math`, rather than using the V3 rewrites in `syntax-sdks/packages/ui/src/core/*`.

## 3. The course model (TypeScript declarations)

```ts
// @syntax/lesson : model.ts
import type { ComponentType, ReactNode } from 'react'

/** kebab-case, unique in its scope. Stable: progress and resume are keyed by it. */
export type Id = string
/** Namespaced like Fabric registries: 'syntax:choice', 'math:graph', 'mpm2d:slope-perp-explorer'. */
export type BlockId = `${string}:${string}`
/**
 * Rich text: a Markdown subset (bold, italic, lists, links, inline code), the original
 * MathText typography (stacked fractions, m_AB subscripts, x^2 superscripts), and $TeX$ / $$TeX$$.
 */
export type Rich = string
export type Difficulty = 'basic' | 'intermediate' | 'advanced'

// ---------- Course and outline (loaded eagerly; no lesson content here) ----------

export interface Course {
  /** Must equal the manifest id. */
  id: Id
  title: string
  units: Unit[]
  /** Course-wide player configuration (section 6.6). */
  player?: PlayerConfig
  /** Course-scoped view overrides: restyle a core block everywhere in this course. */
  views?: Partial<Record<BlockId, BlockView<any, any, any>>>
  /** Defaults applied to every lesson unless a lesson or problem overrides them. */
  policy?: Partial<AttemptPolicy>
  xp?: Partial<Record<Difficulty, number>>
}

export interface Unit {
  id: Id
  /** Short label on the path, e.g. "Level 1". */
  label?: string
  title: string
  lessons: LessonEntry[]
}

export type LessonKind = 'lesson' | 'review' | 'catch-up' | 'practice' | 'mock'

export interface LessonEntry {
  id: Id
  title: string
  shortTitle?: string
  subtitle?: string
  kind?: LessonKind                 // default 'lesson'
  /** catch-up and review lessons: the lesson they support, and where the branch draws on the path */
  supports?: Id
  branch?: 'left' | 'right'
  minutes?: number
  skillTag?: string
  completion?: { color: string; rive?: number }
  /** Code-split lesson content. The outline never waits for it. */
  load: () => Promise<{ default: Lesson }>
}

// ---------- Lesson content ----------

export interface Lesson {
  /** Bump when pages change in ways that should drop saved answers. Default 1. */
  version?: number
  pages: PageInput[]
  /** Mastery checks at the end. One attempt each by default. */
  checks?: PageInput[]
  /** A practice set drawn after the lesson or used by review lessons. */
  practice?: PracticeSet
  policy?: Partial<AttemptPolicy>
}

/** Convenience: a lone problem, block or custom page becomes a one-item page with the same id. */
export type PageInput = Page | ProblemNode | BlockNode | CustomPageNode

export interface Page {
  readonly node: 'page'
  id: Id
  /** Shown as the small source tag, e.g. "Handout W2 · #1a". */
  source?: string
  /** Draw workspace toggle for this page. Default: from the answer block's drawDefault. */
  draw?: boolean
  /** Ordered content. At most one ProblemNode (lint error CONTENT_MULTIPLE_PROBLEMS otherwise). */
  blocks: Array<BlockNode | ProblemNode>
}

export interface ProblemNode {
  readonly node: 'problem'
  id: Id
  source?: string
  draw?: boolean
  show?: Visibility
  difficulty?: Difficulty           // default 'basic'
  xp?: number                       // default from course.xp[difficulty]
  /** String shorthand becomes one syntax:text block. */
  prompt: Rich | BlockNode[]
  /** Optional numbered plan shown above the work and stampable onto the draw canvas. */
  plan?: string[]
  /** Phase-aware figure: receives the problem phase and can draw a solved state. */
  figure?: BlockNode
  /** One graded block, or ordered parts (multi-step with ledger). */
  answer: BlockNode | Part[]
  /** Non-spoiling nudge appended to feedback after the first wrong attempt. */
  nudge?: Rich
  /** Progressive hints behind "Get help". */
  hints?: Rich[]
  /** Steps behind "Why?". Required for graded problems (error LESSON_EXPLANATION_MISSING). */
  explanation?: ExplanationStep[]
  walkthrough?: VideoRef
  policy?: Partial<AttemptPolicy>
}

export interface Part {
  id: Id
  /** Short ledger label, e.g. "Midpoint of BC". */
  label: string
  prompt: Rich
  answer: BlockNode
  /** Figure while this part is active; may define its own solved state. */
  figure?: BlockNode
  /** Clean result written on the completed ledger line, e.g. "M = (3, 1)". */
  result: Rich
  nudge?: Rich
}

export interface ExplanationStep {
  text: Rich
  math?: string
  figure?: BlockNode
  blocks?: BlockNode[]
}

export interface PracticeSet {
  id: Id
  title?: string
  problems: ProblemNode[]
  /** How many to draw per session. Default: all. */
  draw?: number
  shuffle?: boolean
}

export type Visibility = 'always' | 'after-solve' | 'draw-open'

export interface BlockNode<P = unknown> {
  readonly node: 'block'
  readonly block: BlockId
  /** Block major version the content was authored against. Stamped by the factory at build time. */
  readonly v: number
  readonly props: P
  /** Optional; generated as `${pageId}.${index}` when absent. */
  id?: Id
  show?: Visibility
}

export interface VideoRef { src: string; poster?: string; captions?: string }

// ---------- Escape hatch: a custom page ----------

export interface CustomPageNode {
  readonly node: 'custom'
  id: Id
  component: ComponentType<CustomPageProps>
  /** True if this page reports a graded result. */
  graded?: boolean
  /** Lets the runner cover the page; without it the runner warns CONTENT_CUSTOM_PAGE_UNTESTED "untested custom page". */
  test?: (driver: PageDriver) => Promise<void>
}

export interface CustomPageProps {
  /** The same runtime the default player uses: set canCheck, register a check, report results, play sounds. */
  runtime: PageRuntimeApi
}

export interface PageRuntimeApi {
  setReady(ready: boolean): void
  /** Called by the footer's Check. Return a Grade; the player applies the attempt policy. */
  onCheck(handler: () => Grade | Promise<Grade>): () => void
  onCommand(handler: (cmd: PlayerCommand) => void): () => void
  sound(cue: SoundCue): void
  track(name: string, data?: Record<string, unknown>): void
  /** Scene and actions for agents, if the page wants to be drivable. */
  expose?(api: { describe(): SceneNode; actions?: JsonSchema; act?(a: unknown): void }): () => void
}

// ---------- Authoring helpers ----------

export declare function defineCourse(course: Course): Course
export declare function defineUnit(unit: Unit): Unit
export declare function lesson(entry: LessonEntry): LessonEntry
export declare function defineLesson(lesson: Lesson): Lesson
export declare function page(p: Omit<Page, 'node'>): Page
export declare function problem(p: Omit<ProblemNode, 'node'>): ProblemNode
export declare function custom(p: Omit<CustomPageNode, 'node'>): CustomPageNode
```

Notes on the model:

- **Course, unit, lesson, page, problem** follow layering identified in an industry study and the original's level and lesson layering. "Level" in the original is a `Unit` with `label: 'Level 1'`.
- **Outline and content are split.** `LessonEntry` (title, kind, branch) lives in the unit file; `load()` code-splits the pages. The Library path, catch-up branches and progress summary render without loading any lesson. The runner checks that every `load()` resolves and that ids match.
- **One problem per page** keeps the footer unambiguous (one Check button, one phase). Multi-part questions use `Part[]`, which is exactly the original `multi-step` page.
- **Draw** replaces the regex guess (`pageTypes.ts:224-254`) with an explicit value or the answer block's declared `drawDefault`.
- **Checks** are just pages run under the check policy (one attempt, no hints, no reveal before submitting).

## 4. How the original page kinds map

| Original kind | New form | Player code it removes |
| --- | --- | --- |
| `explore` | `page({ blocks: [text(prompt), <exploration block>] })` | explore branches |
| `worked` | `page({ blocks: [worked({ plan, steps }), problem({ show: 'draw-open', answer: choice(...) })] })` | `workedStepIndex`, `checkChoice` branches |
| `choice` | `problem({ prompt, figure: graph({ scene, solved }), answer: choice({ options, correct }) })` | choice branch in `canCheck`/`handleCheck` |
| `choice` with `layout: 'steps'` | same with `choice({ layout: 'steps' })` | |
| `multi-choice` | `problem({ answer: multiChoice({ options, correct: [...] }) })` | multi-choice branch |
| `math-input` | `problem({ answer: mathInput({ placeholder, answer: StepAnswerSpec }) })` | math-input branch |
| `plan-order` | `problem({ answer: order({ pool, validPlans, missingFeedback, orderFeedback }) })` | `evaluatePlanOrder` moves into the block's `grade` |
| `read-plan` | `problem({ figure: stepsFigure({ steps }), answer: choice(...) })` | `readStep`, `peekedScene` |
| `multi-step` | `problem({ plan, answer: [part(...), ...] })` | `handleMultiStepCheck` moves into the player's part runner, once |

The player no longer contains a single `page.kind` switch. New interactions are new blocks.

## 5. The block contract

### 5.1 Declarations

```ts
// @syntax/lesson : block.ts
import type { z } from 'zod'
import type { ReactNode } from 'react'

export type BlockRole = 'content' | 'figure' | 'answer'

export type Grade =
  /** Not gradeable yet (format error, incomplete). Does not cost an attempt. */
  | { kind: 'invalid'; message: Rich }
  | {
      kind: 'scored'
      correct: boolean
      /** 0..1; correct implies score === 1 (checked by the runner). */
      score: number
      /** Authored feedback for this exact answer. */
      feedback?: Rich
      /** Per-target marks for the view, keyed by scene names, e.g. { 'choice:b': 'incorrect' }. */
      marks?: Record<string, 'correct' | 'incorrect' | 'missing'>
    }

export interface GradeContext {
  locale: string
  attempt: number        // 1-based attempt being graded
  isCheck: boolean
}

/** Scene graph for tutors, tests and agents. `name` values are the targets actions refer to. */
export interface SceneNode {
  role: string                       // 'choice-list', 'choice', 'point', 'slot', 'graph', 'text'...
  name?: string                      // stable, unique within the block: 'choice:c', 'point:A'
  label?: string                     // what a learner sees or hears
  value?: string | number | [number, number]
  flags?: string[]                   // 'selected', 'disabled', 'draggable', 'snaps-to-grid', 'correct-answer'
  constraints?: string               // 'horizontal only', 'integer grid, x in [-5, 5]'
  children?: SceneNode[]
}
export interface SceneView { phase: ProblemPhase; step: number }
export declare function sceneToText(node: SceneNode): string

export interface BlockExample<PIn> {
  name: string
  props: PIn
  /** Version the example was written for; old examples prove upgrades still work. Default: current. */
  v?: number
  /** Optional wrong answers with the feedback they must produce. */
  wrong?: Array<{ actions: unknown[]; feedback?: string }>
}

export interface LintIssue {
  level: 'error' | 'warning'
  code: string                       // block-local code, e.g. 'choice/duplicate-label'
  path: (string | number)[]          // path inside props
  message: string
  fix: string                        // one-line fix hint, always present
}

type ActionMap = Record<string, z.ZodObject<any>>
/** Actions are { type: key, ...fields }. */
export type ActionOf<A extends ActionMap> = {
  [K in keyof A]: { type: K } & z.output<A[K]>
}[keyof A]

export interface BlockLogic<
  P extends z.ZodType = z.ZodType,
  S extends z.ZodType = z.ZodType,
  A extends ActionMap = ActionMap,
> {
  id: BlockId
  /** Major version. Bump only when old props need an upgrade. */
  version: number
  title: string
  /** One paragraph for docs, the catalogue, and AI authoring context. */
  description: string
  role: BlockRole
  props: P
  /** Stepwise upgrades keyed by the version they upgrade FROM: { 1: v1 => v2, 2: v2 => v3 }. */
  upgrades?: Record<number, (old: any) => unknown>
  lint?(props: z.output<P>): LintIssue[]
  /** At least one. Used by Storybook, the runner, the docs and AI few-shot prompts. */
  examples: BlockExample<z.input<P>>[]
  a11y: { keyboard: string; screenReader: string; motion?: string }

  // ----- stateful blocks (interactive figures and answers) -----
  state?: S
  initialState?(props: z.output<P>): z.output<S>
  actions?: A
  /** Pure reducer. The view and the driver both go through it. */
  apply?(props: z.output<P>, state: z.output<S>, action: ActionOf<A>): z.output<S>
  describe?(props: z.output<P>, state: z.output<S> | undefined, view: SceneView): SceneNode
  /** Internal steps (worked solutions, stepped figures). Continue advances steps before pages. */
  steps?(props: z.output<P>): number

  // ----- answer blocks only (runner error CHECK_CONTRACT_MISSING if missing) -----
  /** Check is enabled only when true. Mirrors Perseus validators. */
  isReady?(props: z.output<P>, state: z.output<S>): boolean
  grade?(props: z.output<P>, state: z.output<S>, ctx: GradeContext): Grade
  /** A correct state (shown by Reveal and after the final miss). */
  solution?(props: z.output<P>): z.output<S>
  /** Actions that take initialState to a correct state. Proves the action schema can solve the problem. */
  solve?(props: z.output<P>): ActionOf<A>[]
  /** State after "Try again". Default: keep the state. Choice returns an empty selection. */
  onRetry?(props: z.output<P>, state: z.output<S>): z.output<S>
  /** Draw workspace default for pages whose answer is this block. */
  drawDefault?: boolean
}

export interface BlockViewProps<P, S, A extends ActionMap> {
  props: P
  state: S
  dispatch(action: ActionOf<A>): void
  phase: ProblemPhase
  /** Last grade, for inline feedback and marks. */
  grade?: Grade
  /** Present when phase is 'incorrect' or 'revealed', so the view can show the correct answer. */
  solution?: S
  step: number
  /** False when another surface (explanation modal, dialog) has focus: ignore global keys. */
  active: boolean
  ctx: BlockContext
}

export type BlockView<P, S, A extends ActionMap> = (p: BlockViewProps<P, S, A>) => ReactNode

export interface BlockContext {
  courseId: Id
  lessonId: Id
  pageId: Id
  blockId: Id
  theme: 'light' | 'dark'
  reducedMotion: boolean
  locale: string
  sound(cue: SoundCue): void
  track(name: string, data?: Record<string, unknown>): void
  /** Mark the block busy (an animation or drag in progress): Check is disabled while busy. */
  setBusy(busy: boolean): void
  /** Page-scoped shared values. */
  shared: { get<T>(key: string): T | undefined; set<T>(key: string, value: T): void; use<T>(key: string): T | undefined }
  /** Render a nested block node (worked steps, concept boxes, explanation figures). */
  render(node: BlockNode, opts?: { phase?: ProblemPhase }): ReactNode
  /** Resolve a course asset path to a URL. */
  asset(path: string): string
}

export interface BlockDefinition<P extends z.ZodType = z.ZodType, S extends z.ZodType = z.ZodType, A extends ActionMap = ActionMap>
  extends BlockLogic<P, S, A> {
  View: BlockView<z.output<P>, z.output<S>, A>
}

export declare function defineBlockLogic<P extends z.ZodType, S extends z.ZodType, A extends ActionMap>(
  logic: BlockLogic<P, S, A>,
): BlockLogic<P, S, A>

export declare function defineBlock<P extends z.ZodType, S extends z.ZodType, A extends ActionMap>(
  logic: BlockLogic<P, S, A>,
  view: { View: BlockView<z.output<P>, z.output<S>, A> },
): BlockDefinition<P, S, A>

/** Builds the bundled content factory: (props) => BlockNode, with `v` frozen at build time. */
export declare function blockFactory<P extends z.ZodType>(
  logic: Pick<BlockLogic<P>, 'id' | 'version' | 'props'>,
): (props: z.input<P>, opts?: { id?: Id; show?: Visibility }) => BlockNode<z.input<P>>

/** Nested block nodes inside props (worked steps, concept boxes). Validated recursively through the registry. */
export declare function blockNode(opts?: { roles?: BlockRole[] }): z.ZodType<BlockNode>

/** JSON Schema for props, state and actions of every registered block (zod 4 z.toJSONSchema). */
export declare function blockSchemas(ids?: BlockId[]): Record<BlockId, {
  props: JsonSchema; state?: JsonSchema; actions?: JsonSchema; description: string; examples: unknown[]
}>
export type JsonSchema = Record<string, unknown>
```

### 5.2 Why a reducer and not a callback component

The view never owns graded state. It renders `state` and calls `dispatch`. Transient interaction state (a drag in flight, a hover) stays local, and the drag commits one action on release (`move_tile`, `move_point`). Consequences:

- The same `apply` serves the UI, the runner (Node, no DOM), the browser driver and future agents. The user action schema is `z.toJSONSchema` of `actions`; it cannot disagree with the real UI because the real UI dispatches it.
- Resume is exact: state is plain JSON, validated by the `state` schema on load.
- Start over is `initialState(props)`; Reveal is `solution(props)`; both need no special code in the block.
- The original components already work this way (`BrilliantChoice` takes `selected` and `onToggle`), so the move is an adapter, not a rewrite.

Escape inside the contract: a block may declare `actions: { set: z.object({ state: <state schema> }) }` and dispatch whole states. It stays fully testable through `solution`; lint warns `BLOCK_ACTIONS_COARSE coarse actions: agents can only set whole states`.

### 5.3 Example: `syntax:choice` (moved from `BrilliantChoice.tsx` and `GeoLessonPlayer.tsx:655-668`)

```ts
// packages/interactive/src/choice/logic.ts
import { z } from 'zod'
import { defineBlockLogic, richText } from '@syntax/lesson'

const option = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  label: richText(),
  /** Feedback shown when this option is picked and it is wrong (original `hint`). */
  feedback: richText().optional(),
})

export const choiceLogic = defineBlockLogic({
  id: 'syntax:choice',
  version: 1,
  title: 'Multiple choice',
  description: 'Pick one option. Wrong options can carry targeted feedback.',
  role: 'answer',
  props: z.object({
    options: z.array(option).min(2).max(6),
    correct: z.string(),
    layout: z.enum(['default', 'steps']).default('default'),
    shuffle: z.boolean().default(false),
  }).superRefine((p, ctx) => {
    if (!p.options.some(o => o.id === p.correct)) ctx.addIssue({
      code: 'custom', path: ['correct'],
      message: `"${p.correct}" is not one of the option ids (${p.options.map(o => o.id).join(', ')}). Fix: set correct to one of them.`,
    })
  }),
  state: z.object({ selected: z.string().nullable() }),
  actions: { select_choice: z.object({ choice: z.string() }) },
  initialState: () => ({ selected: null }),
  apply: (_p, _s, a) => ({ selected: a.choice }),
  isReady: (_p, s) => s.selected !== null,
  grade: (p, s) => s.selected === p.correct
    ? { kind: 'scored', correct: true, score: 1 }
    : {
        kind: 'scored', correct: false, score: 0,
        feedback: p.options.find(o => o.id === s.selected)?.feedback
          ?? 'Look closely at what the diagram and numbers tell us, and try again.',
        marks: { [`choice:${s.selected}`]: 'incorrect' },
      },
  solution: p => ({ selected: p.correct }),
  solve: p => [{ type: 'select_choice', choice: p.correct }],
  onRetry: () => ({ selected: null }),
  describe: (p, s, view) => ({
    role: 'choice-list', label: 'Answer choices',
    children: p.options.map((o, i) => ({
      role: 'choice', name: `choice:${o.id}`, label: o.label,
      flags: [
        s?.selected === o.id ? 'selected' : 'not-selected',
        (view.phase === 'revealed' || view.phase === 'incorrect') && o.id === p.correct ? 'correct-answer' : '',
      ].filter(Boolean),
      value: `key ${i + 1}`,
    })),
  }),
  lint: p => {
    const issues: LintIssue[] = []
    const wrongWithoutFeedback = p.options.filter(o => o.id !== p.correct && !o.feedback)
    if (wrongWithoutFeedback.length) issues.push({
      level: 'warning', code: 'choice/missing-feedback', path: ['options'],
      message: `Wrong options without feedback: ${wrongWithoutFeedback.map(o => o.id).join(', ')}.`,
      fix: 'Add feedback that names the likely mistake behind each wrong option.',
    })
    return issues
  },
  examples: [{ name: 'basic', props: { options: [{ id: 'a', label: '2' }, { id: 'b', label: '3', feedback: 'Count again.' }], correct: 'a' } }],
  drawDefault: false,
  a11y: {
    keyboard: 'Tab to the group, arrows move, Space selects. Number keys 1 to 6 select directly when no input has focus.',
    screenReader: 'role=radiogroup; each option role=radio with aria-checked; feedback announced through the player live region.',
    motion: 'Selection pulse disabled under prefers-reduced-motion.',
  },
})
```

```tsx
// packages/interactive/src/choice/index.tsx
import { defineBlock } from '@syntax/lesson'
import { choiceLogic } from './logic'
import { BrilliantChoice } from './BrilliantChoice'   // moved file, unchanged except the import of MathText

export const choiceBlock = defineBlock(choiceLogic, {
  View: ({ props, state, dispatch, phase, solution, active }) => (
    <BrilliantChoice
      options={props.options.map(o => ({ id: o.id, label: o.label, hint: o.feedback }))}
      selected={state.selected ? [state.selected] : []}
      layout={props.layout}
      evaluation={toEvaluation(phase)}              // 'unsubmitted' | 'incorrect-retry' | 'incorrect' | 'correct'
      correctIds={solution?.selected ? [solution.selected] : phase === 'correct' ? [props.correct] : []}
      active={active}
      onToggle={id => dispatch({ type: 'select_choice', choice: id })}
    />
  ),
})
```

### 5.4 Reskinning and replacing blocks

- **Reskin**: reuse the logic with a new view: `defineBlock(choiceLogic_withNewId, { View: FancyChoice })` under the course namespace (`mycourse:fancy-choice`). Tests come for free.
- **Course-wide restyle**: `defineCourse({ views: { 'syntax:choice': MyChoiceView } })` swaps the view for every `syntax:choice` in that course only. The logic, grading and tests are unchanged.
- **New block**: any course or tool calls `defineBlock` with its own namespace and registers it through its extension entry (the API lead defines `registerBlock`). A tool can ship blocks that several courses use (cross-compatibility); a course that depends on them declares the dependency in its manifest.

### 5.5 Separation rules (enforced)

- `logic.ts` files may not import `react`, `react-dom`, or any `*.tsx` (runner error `BLOCK_LOGIC_IMPORTS_UI logic imports React`). This is what makes Node-side testing and future server grading possible, as in Perseus.
- `grade`, `apply`, `solution`, `describe`, `initialState`, `upgrades` must be pure and deterministic. The runner deep-freezes props and state and calls each twice.

### 5.6 Versions and upgrades

- Each block has an integer major `version`. Bump only when existing props would no longer parse or mean the same thing; additive optional fields with defaults need no bump.
- The bundled factory stamps `v` at build time (section 2). This is why factories are bundled: if the host provided them, `v` would always equal the host's version and old content could not be recognised.
- At load the host upgrades each node: for `v < current`, apply `upgrades[v]`, `upgrades[v+1]`... then parse with the current schema. For `v > current`, the page shows "This page needs a newer version of Syntax." and the install view lists `requires syntax:choice v3 (installed: v2)`.
- Every block keeps at least one example per old version (`examples[].v`); runner check `TEST_UPGRADE_FAILED` proves each still upgrades to valid props. This is H5P's `upgrades.js` and Perseus's upgrade map, with a test that keeps them honest.

## 6. The lesson player and its protocol

### 6.1 Layering

```
LessonPlayer (default view, moved from GeoLessonPlayer + LessonControls)
  uses useLessonRuntime(lesson, options)   headless: state machine, policy, persistence, events
    uses the block registry (logic for grading, views for rendering)
```

A course can configure the default player, fill slots, or render its own player with `useLessonRuntime` (section 6.6). The runtime is the protocol; the view is replaceable.

### 6.2 Phases and transitions

```ts
export type ProblemPhase = 'answering' | 'retry' | 'correct' | 'incorrect' | 'revealed'

export interface AttemptPolicy {
  maxAttempts: number              // lesson pages 3, checks 1           (GeoLessonPlayer.tsx:700-707, :650)
  partMaxAttempts: number          // multi-step parts: lessons 2, checks 1 (:581)
  explanationAfterAttempts: number // "Why?" during retry after N misses: 2 (:949, :1794)
  reveal: 'never' | 'after-final' | 'anytime'   // default 'after-final'
  startOver: boolean               // default true in lessons, false in checks after a submit
  hints: boolean                   // default true in lessons, false in checks
}
```

| From | Command | Condition | To | Effects |
| --- | --- | --- | --- | --- |
| answering | `check` | `isReady` false or block busy | answering | none (Check is disabled) |
| answering, retry | `check` | grade `invalid` | unchanged | show message inline, sound `hint`, attempts unchanged, event `check_invalid` |
| answering, retry | `check` | correct | correct | sound `correct`, figure draws solved state, Continue enabled, Sema proud, event `check_answer` |
| answering, retry | `check` | wrong, attempts < max | retry | feedback (block feedback, then `nudge` after the first miss), sound `hint`, Sema confused |
| answering, retry | `check` | wrong, attempts = max | incorrect | sound `incorrect`, view receives `solution`, "Why?" offered, Continue enabled, Sema sad |
| retry | `tryAgain` | | answering | `state = onRetry(state)`; feedback stays pinned for inputs that keep their value |
| answering, retry | `reveal` | policy `anytime` | revealed | `state = solution`, counts as not correct, event `see_answer` |
| any | `startOver` | policy allows | answering | `state = initialState`; attempt count is kept for analytics |
| correct, incorrect, revealed | `continue` | | next step or page | sound `continue` |

Retry note: the original lets math input resubmit directly from the retry state without pressing Try again (`allowRetrySubmit`, `:638-645`). Generalised: a block whose `onRetry` keeps the state may be checked directly from `retry`.

Multi-step parts run the same machine per part with `partMaxAttempts`. When a part runs out, the player reveals it, writes the ledger line as revealed, and moves to the next part; the problem is correct only if every part was solved without reveal (`:530-560`).

Checks run with the check policy. The header shows check dots instead of the page track, and previous checks are not revisitable (`LessonControls.tsx`, `LessonNavigation`).

### 6.3 Commands, block signals and events

```ts
export type PlayerCommand =
  | { type: 'check' } | { type: 'tryAgain' } | { type: 'reveal' } | { type: 'startOver' }
  | { type: 'nextStep' } | { type: 'previousStep' }
  | { type: 'continue' } | { type: 'back' } | { type: 'goto'; pageId: Id }
  | { type: 'showHint' } | { type: 'showExplanation' } | { type: 'closeExplanation' }
  | { type: 'toggleDraw' }
  | { type: 'act'; blockId?: Id; action: unknown }     // tests and agents; validated against the action schema

export type SoundCue =
  | 'correct' | 'incorrect' | 'hint' | 'continue' | 'lesson-complete' | 'skill-check-failed' | 'course-complete'
  | 'drag-started' | 'drag-released' | 'highlight-node' | 'toggle-on' | 'toggle-off' | 'lightweight-choice' | 'grid-snap'
  | 'xp-tally-1' | 'xp-tally-2' | 'xp-tally-3' | 'xp-tally-4' | 'xp-tally-5' | 'xp-tally-final'

export type LessonEvent =
  | { type: 'lesson_started'; resumed: boolean }
  | { type: 'page_viewed'; pageId: Id; index: number }
  | { type: 'step_changed'; pageId: Id; step: number }
  | { type: 'block_action'; pageId: Id; blockId: Id; action: unknown }
  | { type: 'check_invalid'; pageId: Id; partId?: Id; message: string }
  | { type: 'check_answer'; pageId: Id; partId?: Id; correct: boolean; score: number; attempt: number; final: boolean }
  | { type: 'try_again' | 'see_answer' | 'start_over' | 'hint_shown' | 'show_explanation' | 'skip_explanation'; pageId: Id }
  | { type: 'block_error'; pageId: Id; blockId: Id; error: string }
  | { type: 'lesson_completed'; result: LessonResult }

export interface LessonResult {
  lessonId: Id
  correctChecks: number
  totalChecks: number
  missedCheckIds: Id[]
  xp: number
  hintsUsed: number
  revealed: number
  durationMs: number
}
```

- **Sounds**: the player plays `correct`, `incorrect`, `hint`, `continue`, `lesson-complete`, `skill-check-failed`. Blocks request interaction cues through `ctx.sound` (`drag-started`, `drag-released`, `toggle-on`...). The vocabulary is the original one (`lessonSounds.ts:4-27`), so the tuned Howler files and the user's sound preference apply everywhere. A course needing a new sound plays its own asset; it is not added to the shared vocabulary.
- **Events** go to an in-app event bus (`host.events.on('lesson:*')`, owned by the API lead), not to a server. The work history tool and Sema subscribe to them; this replaces the direct `recordWorkHistoryVersion` call (`GeoLessonPlayer.tsx:720`).
- **Progress**: the runtime writes a resume snapshot after every state change (debounced) and a completion record on finish, through the host progress API (IndexedDB, per settled decision). The host computes the Library summary from completion records; nothing self-reports `passed: true`.

```ts
export interface LessonSnapshot {
  courseId: Id; lessonId: Id; lessonVersion: number
  pageId: Id; furthestIndex: number
  pages: Record<Id, {
    phase: ProblemPhase; attempts: number; hintsShown: number; step: number
    /** Per block: version and props hash it was saved against. A mismatch drops that block's state only. */
    blocks: Record<Id, { v: number; propsHash: string; state: unknown }>
    parts?: Record<Id, { phase: ProblemPhase; attempts: number }>
  }>
  updatedAt: number
}
```

Resume by page id with index fallback is kept from the original (`:298-310`), with one improvement: when an author edits a problem, only that block's saved state is dropped.

### 6.4 Hints, explanations and help

- **Feedback** is chosen in order: the grade's `feedback`, then `nudge` (after the first miss, appended once as in `:691-693`), then the generic line.
- **Get help** menu (moved from `:1060-1120`): progressive `hints` one at a time, the guided plan (problem `plan` or part labels, as `buildGuidedHints` did), and the video `walkthrough` when present.
- **Why?** opens the explanation steps (moved `GeoExplanationModal`; in draw mode it swaps the left pane, as `:1888` does). Available after correct, after the final miss, or during retry after `explanationAfterAttempts`.
- **Keyboard** (moved from `:772-805`): Enter checks or continues, `?` opens Why?, number keys select options (inside the choice view), Escape closes overlays.

### 6.5 Reliability inside the player

- Each block renders inside its own error boundary. A crash shows an in-place card ("This part of the page could not load."), the page becomes non-graded (Continue enabled, excluded from totals), a `block_error` event fires, and the host's crash handling (reliability lead) decides about toasts and auto-disable.
- Content is validated once per lesson load (cached by content hash). An invalid page is replaced by "This page could not load. You can skip it and keep going." with Skip; in Dev builds the full coded error and fix hint are shown.
- `act` commands from the driver are validated against the action schema; invalid actions are rejected with the zod message, never applied.

### 6.6 Customizing or replacing the player

```ts
export interface PlayerConfig {
  /** Replace parts of the default player. Each slot gets the runtime and the default part to wrap. */
  slots?: Partial<{
    header: SlotComponent; footer: SlotComponent; feedback: SlotComponent
    explanation: SlotComponent; completion: SlotComponent; pageFrame: SlotComponent; help: SlotComponent
  }>
  /** Show XP in the header (default false; Thinking in Code turns it on). */
  xp?: boolean
  /** Whole-player replacement. Must use useLessonRuntime so progress, events and tests keep working. */
  component?: ComponentType<{ runtime: LessonRuntime }>
}
export type SlotComponent = ComponentType<{ runtime: LessonRuntime; Default: ComponentType }>

export interface LessonRuntime {
  lesson: Lesson
  page: Page; pageIndex: number; pageCount: number; isCheck: boolean
  phase: ProblemPhase; attempts: number; canCheck: boolean; grade?: Grade
  dispatch(cmd: PlayerCommand): void
  events: { on(fn: (e: LessonEvent) => void): () => void }
  driver: LessonDriver
}
export declare function useLessonRuntime(lesson: Lesson, opts: { courseId: Id; lessonId: Id; policy?: Partial<AttemptPolicy> }): LessonRuntime
```

Course styles stay scoped to the course (brief: no themes). The default player's look is the moved `mpm2dBrilliant.css` (3,578 lines at `eb8d860`) split into player and block stylesheets, not rewritten.

## 7. Block catalogue

Source column: **MOVE** = wrap the `eb8d860` file with minimal change; **ADAPT** = generic parts extracted from original code; **NEW** = original Syntax component built to the same quality bar. Perseus names are widget types in `perseus-core/src/widgets`.

### 7.1 Content and figures

| Block | Role | Source | Industry analogue | Perseus analogue | Phase |
| --- | --- | --- | --- | --- | --- |
| `syntax:text` | content | MOVE `components/MathText.tsx` (125 lines) and `RichText` (`GeoLessonPlayer.tsx:137`); add KaTeX for `$...$` | Text | renderer markdown | M1 |
| `syntax:image` | content | NEW (alt required, dark-mode source, caption, width) | Image | image | M1 |
| `syntax:concept-box` | content | NEW, styled from the callout rules in `mpm2dBrilliant.css` | Callout | none | M1 |
| `syntax:plan` | content | MOVE plan list rendering from the player | None | none | M1 |
| `syntax:worked` | content, stepped | MOVE `components/BrilliantWorkedCard.tsx` (167) | Explanation steps | explanation | M1 |
| `syntax:video` | content | MOVE `walkthrough/WalkthroughPlayer.tsx` (fix known breakage separately) | Video | video | M2 |
| `syntax:table` | content | NEW | Table | table (static) | M2 |
| `syntax:steps-figure` | figure, stepped | MOVE read-plan rendering from the player | None | none | M2 |
| `math:graph` | figure (phase-aware) | MOVE `graph/` (`BrilliantGraph.tsx` 468, layers, `labelLayout`, `useHandlePhysics`); props are the unchanged `GeoScene` | Interactive diagram, function graph | interactive-graph (locked figures) | M1 |
| `math:explore-graph` | figure (interactive, ungraded) | ADAPT generic draggable points with constraints and live readouts from `explorations/CompactExploration.tsx` (909) | Interactive figure | interactive-graph (ungraded) | M2 |
| `syntax:slider` | figure | NEW; publishes to `ctx.shared` | Shared values | none | M3 |

### 7.2 Answer blocks (graded)

| Block | Source | Industry analogue | Perseus analogue | Phase |
| --- | --- | --- | --- | --- |
| `syntax:choice` | MOVE `BrilliantChoice.tsx` (177), grading `GeoLessonPlayer.tsx:655-668` | Multiple choice | radio | M1 |
| `syntax:multi-choice` | MOVE same view with `multiple`, grading `:669-683` ("there are N correct options") | Multiple choice | radio (multipleSelect) | M1 |
| `math:math-input` | MOVE `BrilliantMathInput.tsx` (166) and `mathParser.ts` (answer kinds `number`, `point`, `line`, `circle`, `commonMistakes`, ghost geometry preview) | Math keyboard | numeric-input, expression | M1 |
| `syntax:order` | MOVE `BrilliantPlanBuilder.tsx` (773) with `evaluatePlanOrder` (`:150-196`): several valid orders, missing-step and order feedback | Ordering | orderer, sorter | M1 |
| `syntax:text-input` | NEW: short text, accepted answers, case and whitespace rules | None common | input | M2 |
| `syntax:fill-blanks` | NEW: blanks inside rich text, each an input or a dropdown | Fill in the blanks | fill-in-the-blank, dropdown | M2 |
| `syntax:match` | NEW: pair two columns; reuses the PlanBuilder drag engine | Matching | matcher | M2 |
| `syntax:categorize` | NEW: drag items into buckets; reuses the drag engine | Categorizing | categorizer | M2 |
| `syntax:tile-slots` | NEW: drag or tap tiles into slots (word banks, equation tiles); action `move_tile` | Tile drag | none | M2 |
| `math:plot` | ADAPT graph handles: place or drag points, lines, segments to a target | Function graph | interactive-graph | M2 |
| `math:number-line` | NEW on the graph kit: points, intervals, open or closed ends | Number line | number-line | M2 |
| `math:expression-builder` | NEW: build an expression from tiles | Expression builder | expression | M3 |
| `syntax:table-input` | NEW: fill table cells, each with an answer spec | None common | table, matrix | M3 |
| `syntax:label-image` | NEW: tap regions on an image or diagram | Diagram regions | label-image | M3 |
| `syntax:free-response` | NEW: ungraded reflection; counts as answered | None | free-response | M3 |

Deferred by the brief: code blocks (`@syntax/ui/code`) and Formula Playbook.

Player parts that are not blocks, all MOVE: footer and Check gate (`lessons/LessonControls.tsx` `LessonFooter`, `checkmark/CheckmarkGate.tsx`), navigation and check dots (`LessonNavigation`), explanation modal (`components/GeoExplanationModal.tsx`, 234), guided hints panel (`:1289-1330`), multi-step ledger (`:516-636` and its view), completion (`components/GeoCompletion.tsx`, 119, and `lessons/LessonCompletion.tsx`), draw split view (`pen/WorkspaceSplitter.tsx`, owned by `@syntax/draw`), Sema reactions (`:944-955`).

Count: 11 content and figure blocks plus 15 answer blocks. Interaction types identified in an industry study with an equivalent: multiple choice, multi-select, math keyboard input, ordering, tile drag, matching, categorize, fill-in, function graph, number line, expression building, labelled diagrams, explore graphs, sliders, worked steps, stepped figures, tables. This clears the brief's "at least 20" once M3 lands; M1 already covers every page kind the original course used.

Course-specific blocks stay in the course: the eight explorations (`slope-perp`, `midpoint`, `median`, `length-circle`, `right-triangle`, `shortest-distance`, `three-lines`, `shape-properties`) become `mpm2d:*` custom blocks in the MPM2D extension, built on `math:explore-graph`. Thinking in Code's `GridPage` becomes `thinking-in-code:grid-program` in its own extension. Both prove the escape hatch with real content.

## 8. The generic runner

### 8.1 Tier 1: logic (Node, no DOM)

`syntax test` (command name owned by the authoring lead) loads the course module, resolves every `load()`, normalises pages, upgrades nodes, and runs these checks. Every failure prints a code, a location, a message and a fix hint. `--json` emits the same data for agents.

| Legacy code | Readable code | Check | Level |
| --- | --- | --- | --- |
| S001 | `CHECK_PROPS_INVALID` | Props parse with the block's zod schema (path and zod message) | error |
| S002 | `CONTENT_ID_DUPLICATE` | Page, problem and part ids are kebab-case and unique; problem ids unique across the course | error |
| S003 | `CHECK_BLOCK_UNKNOWN` | Block id is registered; `v` is not newer than the installed block | error |
| S010 | `CONTENT_BLOCK_LINT` | Block `lint()` issues | per issue |
| S011 | `CONTENT_RULE_VIOLATION` | Content rules: image alt present; balanced `**` and `$`; no empty text; option labels unique; at most 6 options | error or warning |
| S020 | `CONTENT_MULTIPLE_PROBLEMS` | At most one problem per page; checks contain graded problems | error |
| S030 | `LESSON_EXPLANATION_MISSING` | Graded problem has an explanation | error |
| B001 | `BLOCK_LOGIC_IMPORTS_UI` | `logic.ts` imports React | error |
| B010 | `CHECK_CONTRACT_MISSING` | Answer block defines `state`, `initialState`, `isReady`, `grade`, `solution` | error |
| B021 | `BLOCK_ACTIONS_COARSE` | Agents can only set whole states | warning |
| T010 | `TEST_ACCEPTS_EMPTY` | `grade(initialState)` is not correct (or `isReady` is false) | error |
| T011 | `TEST_SOLUTION_WRONG` | `grade(solution)` is correct with score 1 | error |
| T012 | `TEST_SOLVE_UNREACHABLE` | `solve()` actions parse against the action schema and `apply` them from `initialState` reaches a correct grade | error (warning for custom blocks) |
| T013 | `TEST_WRONG_FEEDBACK` | Each `wrong` example and each authored wrong path (wrong choice options, `commonMistakes`, `missingFeedback`, `orderFeedback`) grades incorrect with exactly its authored feedback | error |
| T014 | `TEST_IMPURE` | Purity: props and state deep-frozen; every function called twice gives equal results | error |
| T015 | `TEST_DESCRIBE_INVALID` | `describe(initial)` and `describe(solution)` are non-empty and differ; scene names unique; every action field that names a target uses a name present in the scene | error |
| T016 | `TEST_STATE_NOT_SERIALIZABLE` | State survives `JSON.parse(JSON.stringify(state))` and re-parses with the state schema | error |
| T017 | `TEST_UPGRADE_FAILED` | Every old-version example upgrades to valid current props | error |
| T018 | `TEST_PART_FAILED` | Every multi-step part passes TEST_ACCEPTS_EMPTY to TEST_STATE_NOT_SERIALIZABLE | error |
| T040 | `CONTENT_CUSTOM_PAGE_UNTESTED` | Custom page without `test` | warning |

Example output:

```
syntax test

  u2-l1-slopes  l1-p2-choice  syntax:choice
    TEST_SOLUTION_WRONG error  The solution is not graded correct.
         grade(solution) returned { correct: false, feedback: "You flipped the fraction..." }
         Fix: check that `correct` ("a") is the right option. The option labelled "-4/3" has id "c".

  12 lessons, 96 problems, 1 error, 3 warnings  (0.8 s)
```

Built-in wrong paths: blocks expose authored wrong answers through `examples[].wrong`, and for content the runner asks the block: choice-like blocks enumerate wrong options; `math:math-input` enumerates `commonMistakes` values as inputs; `syntax:order` builds each `missingFeedback` and `orderFeedback` case. This makes "every authored hint is reachable and correct" a test, not a hope.

### 8.2 Tier 2: the real player (browser)

`syntax test --browser` starts a test build of Syntax with the course installed (the runtime lead's local install path) and drives each page through the driver, using Playwright (already used in `syntax/tests/e2e/`).

```ts
// Exposed as window.__syntax.lesson in Dev, Infra and test builds; the future MCP server wraps the same calls.
export interface LessonDriver {
  location(): { courseId: Id; lessonId: Id; pageId: Id; index: number; isCheck: boolean }
  scene(): string                    // sceneToText of every block on the page
  sceneTree(): SceneNode[]
  actionSchema(): JsonSchema         // anyOf over the page's interactive blocks, each tagged with blockId
  act(action: unknown, blockId?: Id): { ok: true } | { ok: false; error: string }
  status(): { phase: ProblemPhase; canCheck: boolean; attempts: number; feedback?: string }
  check(): Promise<Grade>            // presses the real Check button
  tryAgain(): void; reveal(): void; startOver(): void
  next(): Promise<void>; back(): void
  events(): LessonEvent[]
}
export interface PageDriver extends LessonDriver {}
```

Per page, per viewport (1280x800 and 390x844), per theme:

| Legacy code | Readable code | Check |
| --- | --- | --- |
| P001 | `TEST_MOUNT_FAILED` | Mounts with no console errors and no error boundary |
| P002 | `TEST_ACCEPTS_EMPTY` | Check is disabled at start |
| P003 | `TEST_SOLUTION_WRONG` | Apply `solve()` through `act`, press Check: correct feedback visible, announced in the live region, `correct` sound requested, Continue enabled |
| P004 | `TEST_RESET_DIRTY` | Start over returns `scene()` to the initial scene |
| P005 | `TEST_WRONG_FEEDBACK` | Each wrong path shows its authored feedback text on screen |
| P006 | `TEST_REVEAL_MISMATCH` | Reveal (or final miss) shows a scene equal to `describe(solution)` |
| P007 | `TEST_VISUAL_CHANGED` | Screenshots per phase compared to goldens; for moved content, goldens come from `eb8d860` |
| P008 | `TEST_A11Y` | axe-core: no serious or critical violations |
| P009 | `TEST_KEYBOARD` | Keyboard only: Tab, Enter, number keys complete choice and input pages |
| P010 | `TEST_RESUME_FAILED` | Whole lesson to completion: completion record written; reload mid-lesson resumes on the same page with the same state |

### 8.3 Basis for agent testing

The driver is the agent interface. An agent authoring a course loops: write TypeScript, run `syntax test --json`, fix by code, then open the live page and call `scene()`, `actionSchema()`, `act()`, `check()` exactly like the runner did. Because tier 1 already proved that `solve()` reaches a correct state through the action schema, an agent can always demonstrate a solution, and because `describe` is pure, the scene it reads in the browser matches the one the runner checked. `blockSchemas()` gives the MCP server JSON Schema and examples for every block, which is the context a small model needs to write valid props on the first try. Tutor actions (highlighting regions) are deliberately left out until a tutor exists; `SceneNode.name` already gives them targets.

## 9. Worked example: original Lesson 1 written the new way

Source: `eb8d860:src/mpm2d/data/unit2Level1.ts:7-353` (Lesson 1, "Slopes & Lines": 5 pages, 3 checks). Content is the owner's own; scenes are copied verbatim, shared viewports are factored out because this is code.

```ts
// plugins/analytic-geometry-mpm2d/src/units/01-core-tools/unit.ts
import { defineUnit, lesson } from '@syntax/lesson/content'

export default defineUnit({
  id: 'core-tools',
  label: 'Level 1',
  title: 'Core Tools',
  lessons: [
    lesson({
      id: 'u2-l1-slopes',
      title: 'Slopes & Lines',
      subtitle: 'Rise over run, isolating y, and perpendicular slopes',
      completion: { color: '#9d62ff', rive: 0 },
      load: () => import('./lessons/01-slopes-and-lines.lesson'),
    }),
    // ...lessons 2 to 4, and catch-up lessons with kind: 'catch-up', supports: 'u2-l1-slopes', branch: 'left'
  ],
})
```

```ts
// plugins/analytic-geometry-mpm2d/src/units/01-core-tools/lessons/01-slopes-and-lines.lesson.ts
import { defineLesson, page, problem } from '@syntax/lesson/content'
import { text, worked } from '@syntax/blocks/content'
import { choice, multiChoice } from '@syntax/blocks/content'
import { graph, mathInput } from '@syntax/blocks/content'
import { slopePerpExplorer } from '../../../blocks/slope-perp-explorer'   // course block, see below

const NOTES = "Class Notes · Oct 20"
const TEST = 'Ch. 2 Test · #15b'

// Shared viewports (pure data; spread into scenes)
const v1 = { xMin: -5, xMax: 5, yMin: -4, yMax: 5 }
const v3 = { xMin: -6, xMax: 8, yMin: -6, yMax: 5 }
const v4 = { xMin: -5, xMax: 5, yMin: -2, yMax: 6 }
const v5 = { xMin: -5, xMax: 7, yMin: -4, yMax: 6 }
const vC1 = { xMin: -6, xMax: 6, yMin: -3, yMax: 9 }
const vC2 = { xMin: -6, xMax: 4, yMin: -2, yMax: 9 }

const P = { id: 'p', x: 6, y: 1, label: 'P', showCoords: true, color: 'amber' } as const
const A = { id: 'a', x: -2, y: 1, label: 'A', showCoords: true, color: 'blue' } as const
const B = { id: 'b', x: 2, y: 4, label: 'B', showCoords: true, color: 'blue' } as const
const perp34 = { ...v1,
  lines: [
    { a: 3, b: -4, c: 0, color: 'blue', dim: true, label: 'm = 3/4' },
    { a: 4, b: 3, c: 0, color: 'teal', label: 'm⊥ = −4/3' },
  ],
  rightAngles: [{ vertex: [0, 0], dir1: [4, 3], dir2: [-3, 4], color: 'green' }],
} as const

export default defineLesson({
  pages: [
    // ---- Page 1: explore ----
    page({
      id: 'l1-p1-explore',
      blocks: [
        text('Drag **A** or **B**. Watch how the **90° slope** always flips the fraction and switches the sign.'),
        slopePerpExplorer({}),
      ],
    }),

    // ---- Page 2: choice ----
    problem({
      id: 'l1-p2-choice',
      source: NOTES,
      prompt: 'A line has slope **3/4**. What is the slope of a line **perpendicular** to it?',
      figure: graph({
        scene: { ...v1,
          lines: [{ a: 3, b: -4, c: 0, color: 'blue', label: 'm = 3/4' }],
          riseRuns: [{ from: [0, 0], to: [4, 3], color: 'blue', showLabels: true }],
        },
        solved: perp34,
      }),
      answer: choice({
        options: [
          { id: 'a', label: '4/3', feedback: 'You flipped the fraction, now also switch the sign.' },
          { id: 'b', label: '−3/4', feedback: 'You switched the sign, now also flip 3/4 upside down.' },
          { id: 'c', label: '−4/3' },
          { id: 'd', label: '3/4', feedback: 'Equal slopes are parallel, not perpendicular.' },
        ],
        correct: 'c',
      }),
      explanation: [{
        text: 'Flip 3/4 upside down to 4/3, then switch positive to negative.',
        math: 'm⊥ = −4/3   (check: 3/4 · (−4/3) = −1)',
        figure: graph({ scene: perp34 }),
      }],
    }),

    // ---- Page 3: worked, with the draw-mode check ----
    page({
      id: 'l1-p3-worked',
      source: NOTES,
      draw: true,
      blocks: [
        worked({
          prompt: 'Find the line **perpendicular** to **3x + y = −3** that passes through **P(6, 1)**.',
          plan: [
            'Isolate y to read the slope m.',
            'Take the negative reciprocal m⊥.',
            'Sub m⊥ and P(6, 1) into y = mx + b to solve for b.',
          ],
          before: graph({ scene: { ...v3, lines: [{ a: 3, b: 1, c: 3, color: 'blue', label: '3x + y = −3' }], points: [P] } }),
          steps: [
            {
              heading: 'Isolate y to read m',
              mathLines: ['3x + y = −3', 'y = −3x − 3  →  m = −3'],
              figure: graph({ scene: { ...v3, lines: [{ a: 3, b: 1, c: 3, color: 'blue', label: 'y = −3x − 3' }], points: [P] } }),
            },
            {
              heading: 'Flip & negate to find m⊥',
              mathLines: ['m = −3 = −3/1', 'Flip & negate  →  m⊥ = +1/3'],
              figure: graph({ scene: { ...v3,
                lines: [
                  { a: 3, b: 1, c: 3, color: 'blue', dim: true, label: 'm = −3' },
                  { a: 1, b: -3, c: -3, color: 'teal', dashed: true, label: 'm⊥ = 1/3' },
                ],
                rightAngles: [{ vertex: [-0.6, -1.2], dir1: [1, -3], dir2: [3, 1], color: 'green' }],
                points: [P],
              } }),
            },
            {
              heading: 'Solve for b using P(6, 1)',
              mathLines: ['1 = (1/3)(6) + b  →  1 = 2 + b  →  b = −1', 'y = 1/3 x − 1'],
              figure: graph({ scene: { ...v3,
                lines: [
                  { a: 3, b: 1, c: 3, color: 'blue', dim: true, label: 'y = −3x − 3' },
                  { a: 1, b: -3, c: -3, color: 'teal', label: 'y = 1/3 x − 1' },
                ],
                rightAngles: [{ vertex: [-0.6, -1.2], dir1: [1, -3], dir2: [3, 1], color: 'green' }],
                points: [P],
              } }),
            },
          ],
        }),
        problem({
          id: 'l1-p3-check',
          show: 'draw-open',   // original: checkChoice only appears with the draw worksheet open
          prompt: 'Which equation did you get on your worksheet?',
          answer: choice({
            options: [
              { id: 'a', label: 'y = 1/3 x − 1' },
              { id: 'b', label: 'y = −1/3 x + 3', feedback: 'Remember to negate AND flip: m = −3 becomes m⊥ = +1/3.' },
              { id: 'c', label: 'y = 1/3 x + 1', feedback: 'Check b: 1 = (1/3)(6) + b gives 1 = 2 + b, so b = −1.' },
            ],
            correct: 'a',
          }),
          explanation: [{ text: 'Step through the worked solution above: m = −3, so m⊥ = 1/3, and P(6, 1) gives b = −1.' }],
        }),
      ],
    }),

    // ---- Page 4: math input (number) ----
    problem({
      id: 'l1-p4-slope',
      source: NOTES,
      prompt: 'Find the slope of segment **AB** from **A(−2, 1)** to **B(2, 4)**.',
      figure: graph({
        scene: { ...v4, segments: [{ from: [-2, 1], to: [2, 4], color: 'blue' }], points: [A, B] },
        solved: { ...v4,
          riseRuns: [{ from: [-2, 1], to: [2, 4], color: 'blue', showLabels: true }],
          segments: [{ from: [-2, 1], to: [2, 4], color: 'blue', label: 'm = 3/4' }],
          points: [A, B],
        },
      }),
      answer: mathInput({
        placeholder: 'e.g. 3/4',
        answer: {
          kind: 'number', expected: 0.75, display: '3/4',
          commonMistakes: [
            { value: 4 / 3, message: 'Put the y-difference on top: (4 − 1) / (2 − (−2)).' },
            { value: -0.75, message: 'Watch the double negative: 2 − (−2) = +4.' },
          ],
        },
      }),
      explanation: [{
        text: 'Subtract y-values on top and x-values on the bottom.',
        math: 'm = (4 − 1) / (2 − (−2)) = 3 / 4',
        figure: graph({ scene: { ...v4,
          riseRuns: [{ from: [-2, 1], to: [2, 4], color: 'blue', showLabels: true }],
          segments: [{ from: [-2, 1], to: [2, 4], color: 'blue' }],
          points: [A, B],
        } }),
      }],
    }),

    // ---- Page 5: math input (line) ----
    problem({
      id: 'l1-p5-perp',
      source: NOTES,
      prompt: 'Write the line **perpendicular** to **AB** (slope 3/4) passing through **C(3, −1)** in **y = mx + b** form.',
      figure: graph({
        scene: { ...v5,
          lines: [{ a: 3, b: -4, c: 10, color: 'blue', dashed: true }],
          segments: [{ from: [-2, 1], to: [2, 4], color: 'blue' }],
          points: [
            { id: 'a', x: -2, y: 1, label: 'A', color: 'blue' },
            { id: 'b', x: 2, y: 4, label: 'B', color: 'blue' },
            { id: 'c', x: 3, y: -1, label: 'C', showCoords: true, color: 'amber', emphasis: true },
          ],
        },
        solved: { ...v5,
          lines: [
            { a: 3, b: -4, c: 10, color: 'blue', dashed: true },
            { a: 4, b: 3, c: -9, color: 'teal', label: 'y = −4/3 x + 3' },
          ],
          segments: [{ from: [-2, 1], to: [2, 4], color: 'blue' }],
          points: [{ id: 'c', x: 3, y: -1, label: 'C', showCoords: true, color: 'amber' }],
        },
      }),
      answer: mathInput({
        placeholder: 'y = ...',
        answer: { kind: 'line', expected: { a: 4, b: 3, c: -9 }, requireSlopeIntercept: true, display: 'y = −4/3 x + 3' },
      }),
      explanation: [{
        text: 'Flip and negate 3/4 to get m⊥ = −4/3, then plug in C(3, −1).',
        math: '−1 = (−4/3)(3) + b  →  −1 = −4 + b  →  b = 3',
        figure: graph({ scene: { ...v5,
          lines: [
            { a: 3, b: -4, c: 10, color: 'blue', dashed: true },
            { a: 4, b: 3, c: -9, color: 'teal', label: 'y = −4/3 x + 3' },
          ],
          points: [{ id: 'c', x: 3, y: -1, label: 'C', showCoords: true, color: 'amber' }],
        } }),
      }],
    }),
  ],

  checks: [
    problem({
      id: 'l1-c1-multi',
      prompt: 'Which equations represent lines **perpendicular** to **y = 2x + 7**?',
      figure: graph({ scene: { ...vC1, lines: [{ a: 2, b: -1, c: 7, color: 'blue', label: 'y = 2x + 7' }] } }),
      answer: multiChoice({
        options: [
          { id: 'a', label: 'y = −1/2 x' },
          { id: 'b', label: 'y = −2x + 7', feedback: '−2 is only negated, not flipped.' },
          { id: 'c', label: 'x + 2y = 6' },
          { id: 'd', label: 'y = 1/2 x − 4', feedback: '1/2 is positive; you also need the opposite sign.' },
        ],
        correct: ['a', 'c'],
      }),
      explanation: [{
        text: 'Any line perpendicular to m = 2 must have slope m⊥ = −1/2. Isolating y in x + 2y = 6 gives y = −1/2 x + 3.',
        math: 'y = −1/2 x  and  y = −1/2 x + 3',
        figure: graph({ scene: { ...vC1,
          lines: [
            { a: 2, b: -1, c: 7, color: 'blue', label: 'y = 2x + 7' },
            { a: 1, b: 2, c: 0, color: 'teal', label: 'y = −1/2 x' },
            { a: 1, b: 2, c: -6, color: 'amber', label: 'x + 2y = 6' },
          ],
        } }),
      }],
    }),
    problem({
      id: 'l1-c2-std',
      source: TEST,
      prompt: 'Rearrange **2x − y + 7 = 0** into **y = mx + b** form.',
      figure: graph({
        scene: { ...vC2, lines: [{ a: 2, b: -1, c: 7, color: 'blue', label: '2x − y + 7 = 0' }] },
        solved: { ...vC2,
          lines: [{ a: 2, b: -1, c: 7, color: 'teal', label: 'y = 2x + 7' }],
          points: [{ id: 'b', x: 0, y: 7, label: '(0, 7)', color: 'amber', emphasis: true }],
        },
      }),
      answer: mathInput({
        placeholder: 'y = ...',
        answer: { kind: 'line', expected: { a: 2, b: -1, c: 7 }, requireSlopeIntercept: true, display: 'y = 2x + 7' },
      }),
      explanation: [{
        text: 'Add y to both sides so y is positive and alone.',
        math: '2x + 7 = y  →  y = 2x + 7',
        figure: graph({ scene: { ...vC2, lines: [{ a: 2, b: -1, c: 7, color: 'blue', label: 'y = 2x + 7' }] } }),
      }],
    }),
    problem({
      id: 'l1-c3-perp-origin',
      source: TEST,
      prompt: 'Write the line **perpendicular** to **y = 2x + 7** passing through **(0, 0)**.',
      figure: graph({
        scene: { ...vC2,
          lines: [{ a: 2, b: -1, c: 7, color: 'blue', label: 'y = 2x + 7' }],
          points: [{ id: 'o', x: 0, y: 0, label: 'O', showCoords: true, color: 'amber' }],
        },
        solved: { ...vC2,
          lines: [
            { a: 2, b: -1, c: 7, color: 'blue', label: 'y = 2x + 7' },
            { a: 1, b: 2, c: 0, color: 'teal', label: 'y = −1/2 x' },
          ],
          rightAngles: [{ vertex: [-2.8, 1.4], dir1: [1, 2], dir2: [2, -1], color: 'green' }],
        },
      }),
      answer: mathInput({
        placeholder: 'y = ...',
        answer: { kind: 'line', expected: { a: 1, b: 2, c: 0 }, requireSlopeIntercept: true, display: 'y = −1/2 x' },
      }),
      explanation: [{
        text: 'The perpendicular slope is −1/2, and passing through (0, 0) means b = 0.',
        math: 'y = −1/2 x',
        figure: graph({ scene: { ...vC2,
          lines: [
            { a: 2, b: -1, c: 7, color: 'blue' },
            { a: 1, b: 2, c: 0, color: 'teal', label: 'y = −1/2 x' },
          ],
          rightAngles: [{ vertex: [-2.8, 1.4], dir1: [1, 2], dir2: [2, -1], color: 'green' }],
        } }),
      }],
    }),
  ],
})
```

The course block used on page 1:

```ts
// plugins/analytic-geometry-mpm2d/src/blocks/slope-perp-explorer/index.tsx
import { z } from 'zod'
import { defineBlock, defineBlockLogic, blockFactory } from '@syntax/lesson'
import { SlopePerpExploration } from './SlopePerpExploration'   // moved from explorations/CompactExploration.tsx

const logic = defineBlockLogic({
  id: 'mpm2d:slope-perp-explorer',
  version: 1,
  title: 'Perpendicular slope explorer',
  description: 'Drag A or B; the perpendicular line and both slopes update live.',
  role: 'figure',
  props: z.object({}),
  state: z.object({ a: z.tuple([z.number(), z.number()]), b: z.tuple([z.number(), z.number()]) }),
  actions: { move_point: z.object({ point: z.enum(['A', 'B']), x: z.number().int(), y: z.number().int() }) },
  initialState: () => ({ a: [-2, 1], b: [2, 4] }),
  apply: (_p, s, a) => a.point === 'A' ? { ...s, a: [a.x, a.y] } : { ...s, b: [a.x, a.y] },
  describe: (_p, s) => ({
    role: 'graph', label: 'Coordinate plane, integer grid',
    children: [
      { role: 'point', name: 'point:A', label: 'A', value: s!.a, flags: ['draggable', 'snaps-to-grid'] },
      { role: 'point', name: 'point:B', label: 'B', value: s!.b, flags: ['draggable', 'snaps-to-grid'] },
    ],
  }),
  examples: [{ name: 'default', props: {} }],
  a11y: { keyboard: 'Tab to a point, arrow keys move it one unit.', screenReader: 'Announces each point and both slopes after a move.' },
})

export const slopePerpExplorerBlock = defineBlock(logic, { View: SlopePerpExploration })
export const slopePerpExplorer = blockFactory(logic)
```

What changed against the original, on purpose:

- `correctId` and `correctIds` become `correct`; option `hint` becomes `feedback` (Perseus calls it rationale; "feedback" is the clearest word for authors and models).
- `checkChoice` becomes an ordinary problem with `show: 'draw-open'`, so it is graded, tested and tracked like every other problem. It gained an explanation (runner rule LESSON_EXPLANATION_MISSING).
- `penEnabled` and the regex become `draw` plus block defaults.
- Everything else (scene data, answer specs, common mistakes, wording) is identical, so pixel comparison against `eb8d860` is meaningful.

Runner result for this lesson, by construction: 8 graded problems (pages 2, 3-check, 4, 5 and three checks) pass TEST_ACCEPTS_EMPTY to TEST_STATE_NOT_SERIALIZABLE; TEST_WRONG_FEEDBACK exercises 3 wrong options on page 2, 2 on the page 3 check, 2 common mistakes on page 4, and 2 wrong options in check 1.

## 10. The generic starter course

Created by the authoring lead's `npm create syntax@latest` course template. It is MPM2D's structure with the analytic geometry content removed; the libraries carry the quality.

```
my-course/
  package.json                      (manifest fields per the packaging lead)
  src/
    course.ts                       defineCourse({ id, title, units: [gettingStarted, practiceUnit] })
    units/
      01-getting-started/
        unit.ts                     defineUnit({ label: 'Level 1', lessons: [...] })
        lessons/
          01-how-lessons-work.lesson.ts   text, image, concept box, choice, multi-choice
          02-typing-answers.lesson.ts     math-input (number, point), text-input, nudge, hints
          03-putting-steps-in-order.lesson.ts  order, worked, multi-step parts with ledger
          04-reading-graphs.lesson.ts     graph with solved scene, explore-graph, plot
      02-review/
        unit.ts
        lessons/
          01-review.lesson.ts       kind: 'review', practice set of 6 problems drawn from units
          01a-catch-up.lesson.ts    kind: 'catch-up', supports: 'how-lessons-work', branch: 'left'
    blocks/
      counter-explorer/             one custom block: logic.ts (pure) + index.tsx (view) + README
    pages/
      welcome.tsx                   one custom page using PageRuntimeApi (escape hatch example)
    assets/
      images/
    styles/
      course.css                    scoped to the course root class
  AGENTS.md                         agent guidance (authoring lead owns content)
```

Rules the template demonstrates: one lesson per file named `NN-slug.lesson.ts`; outline in `unit.ts`, content in lesson files; every graded problem has an explanation; custom blocks keep logic and view in separate files; `syntax test` passes on a fresh project with zero warnings. Content is subject-neutral ("how Syntax lessons work") except lesson 04, which exists to show the math kit.

## 11. Alternatives rejected

Ranked by the brief's order: functionality, reliability, simplicity, extensibility.

| Alternative | Why rejected |
| --- | --- |
| JSON or YAML lesson files | Owner rejected data packs. Loses types, shared constants, computed content and code reuse; no functionality gain. |
| MDX or JSX lessons as the main format | Readable, but the runner would need to render to discover problems; small models break JSX nesting more often than object literals; mixes layout with content. JSX stays fully available inside custom pages and custom blocks. |
| Keep the original discriminated union of page kinds | Typed and proven, but every new interaction edits the union and every handler of a 1,901-line player (`GeoLessonPlayer.tsx:497-730`). Composition keeps the typing and removes the coupling. |
| H5P-style stateful block instances (`getScore`, `showSolutions`, `resetTask` methods) | State hidden in mounted objects: cannot be tested in Node, resumed exactly, or driven without a DOM. Our pure functions cover the same contract (`grade`, `solution`, `initialState`). |
| Hand-written user action schema next to an opaque component | Drifts from the real UI. Making the view dispatch the schema's actions removes the drift by construction. |
| Scene graph built from DOM annotations | Needs a mounted DOM; can be wrong when CSS hides things. A pure `describe` runs in Node; tier 2 cross-checks it against the rendered page. |
| Web components and shadow roots per block | Isolation we do not need (security is out of scope); breaks shared React context, live host styles and simple debugging. |
| Only browser testing | Too slow to run on every save and for agents iterating; tier 1 catches most content errors in milliseconds. |
| Using only the player’s Check and Reveal controls as the universal test | The player may disable Check after Reveal. Grading the solution state directly verifies the answer independently of the controls. |
| Host-provided content factories | Would stamp the host's block version on old content, making upgrades impossible to target. |
| Several problems per page | Ambiguous footer and phase; the original uses one. Multi-part needs are met by `Part[]`. |
| Generic `setState` actions for every block | Easy, but agents and tests learn nothing about the interaction. Allowed as a warned fallback (`BLOCK_ACTIONS_COARSE`) for custom blocks only. |

## 12. Acceptance tests

Milestone M1 (content model, player, M1 blocks, tier 1 runner):

1. **Fidelity**: Lesson 1 translated as in section 9 renders every page in every phase (answering, retry, correct, incorrect, revealed, explanation open) within a 0.1% pixel difference of `eb8d860` at 1280x800 and 390x844, light and dark. Any larger difference is listed and approved by the owner.
2. **All original data**: every lesson in `unit2Level1.ts`, `unit2Level2.ts`, `unit2Conference.ts`, `unit2Mock.ts` and `catchupCourses.ts` is converted by a one-off codemod and passes `syntax test` with zero errors.
3. **Runner catches real mistakes**: each of these mutations to Lesson 1 fails with the stated code and a fix hint: `correct: 'e'` (CHECK_PROPS_INVALID), `correct: 'a'` on page 2 (TEST_SOLUTION_WRONG), a common mistake value equal to the expected answer (TEST_WRONG_FEEDBACK), a removed explanation (LESSON_EXPLANATION_MISSING), a duplicated page id (CONTENT_ID_DUPLICATE), a `logic.ts` that imports React (BLOCK_LOGIC_IMPORTS_UI), a `grade` that mutates state (TEST_IMPURE).
4. **Speed**: tier 1 on the converted MPM2D course (about 100 graded problems) finishes in under 5 seconds on the owner's machine.
5. **Policy parity**: a table-driven test proves the attempt behaviour matches the original: 3 attempts on lesson pages, 1 on checks, 2 per part in lessons and 1 in checks, format errors free, "Why?" after 2 misses, choice clears on Try again, multi-choice and math input keep.
6. **Resume**: reload on page 4 after one wrong attempt restores page 4, the typed value, the pinned feedback and the attempt count. Editing page 4's props drops only page 4's saved state.
7. **Crash containment**: a block view that throws on render shows the in-place card, the lesson continues, completion excludes that page, and a `block_error` event fires.
8. **Upgrades**: a fixture course built against `syntax:choice` v1 renders on a host where `syntax:choice` is v2 with an upgrade, and a v3 fixture shows the "needs a newer version of Syntax" page.
9. **Schemas**: `blockSchemas()` returns valid JSON Schema (draft 2020-12) for props, state and actions of every M1 block, and every block example validates against its own emitted schema.

Milestone M2 (tier 2 runner, driver, M2 blocks, starter):

10. **Agent drive**: a Playwright script completes every starter lesson using only `window.__syntax.lesson` (`scene`, `actionSchema`, `act`, `check`, `next`), with no DOM selectors.
11. **Accessibility**: axe-core reports no serious or critical violations on any starter page in any phase; every starter lesson completes keyboard-only.
12. **Escape hatches**: the starter's custom page and custom block pass `syntax test` (the custom page through its `test`), and a course-level `views` override restyles `syntax:choice` in that course only.
13. **Fresh project**: `npm create syntax@latest` then `syntax test` passes with zero errors and zero warnings.
14. **Event contract**: completing Lesson 1 emits, in order, `lesson_started`, `page_viewed` per page, `check_answer` per check, and `lesson_completed` with `correctChecks`, `totalChecks` and `missedCheckIds` equal to the original `onComplete` values for the same answers.

## 13. Cross-subregion requirements

- **Runtime and loading**: block registration from extensions; bundled factories, host-provided implementations; a test build where the runner can install a local course.
- **API surface**: `registerBlock`, the progress API (snapshot and completion records in IndexedDB), the event bus, the sound service, the draw toggle from `@syntax/draw`.
- **Reliability**: per-block and per-page error boundaries feed the crash handler; the host computes completion from recorded grades.
- **Authoring tools**: `syntax test [--browser] [--json]`, Storybook stories generated from `examples`, the course template in section 10, `blockSchemas()` for the MCP server.
- **Packaging**: manifest declares block dependencies on tools (`requires` with block ids and versions).

## 14. Owner questions

1. **Worked-page check**: the original shows "Which equation did you get?" only when the draw worksheet is open. Keep that (my recommendation, `show: 'draw-open'`), or show it on every worked page?
2. **TeX in text**: add `$...$` with KaTeX alongside the original MathText typography? Recommended yes: general courses need real notation, and MathText stays the default for plain text.
3. **Show answer before the last attempt**: the original only reveals after the final miss. Keep that as the default with a course opt-in to "anytime" (recommended), or offer it on every problem?
4. **Starter topic**: a neutral "how Syntax lessons work" course plus one graph lesson (recommended), or a small real subject?
