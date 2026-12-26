// What the course server can be asked to do, written once. The server runs every action through one
// door (server/src/door.ts), the website calls them by name, and the MCP lists them as its tools.
// Inputs check the shape only: the course core checks courses and edits and says where and what to write.
import { z } from 'zod'
import { Course, PageContent, type CourseDoc, type LessonDoc, type PageDoc } from './doc.js'
import { DOES } from './directions.js'
import { listOps, type OpCall } from './ops.js'
import { PlanInput, PlannedWord } from './plan.js'
import { ROUTES } from './routes.js'

/**
 * The contract between a course server and whatever calls it: the website, the MCP. Beta's and Stable's may be of
 * different ages, so an action keeps accepting what it accepted (scripts/mcp/compat.mjs proves it before a merge).
 * One that no longer can raises this number, and `src/remote.ts` in the MCP's repository then has to speak both.
 */
export const CONTRACT = 1

export const ERROR_CODES = [
  'not_signed_in', 'not_allowed', 'lesson_locked', 'not_found', 'bad_input', 'conflict', 'stale_version', 'id_taken', 'refused', 'too_many', 'server_error',
] as const
export type ErrorCode = (typeof ERROR_CODES)[number]

export function codeOf(status: number): ErrorCode {
  const byStatus: Record<number, ErrorCode> = {
    400: 'bad_input', 401: 'not_signed_in', 403: 'not_allowed', 404: 'not_found', 409: 'conflict', 413: 'bad_input', 422: 'refused', 429: 'too_many',
  }
  return byStatus[status] ?? 'server_error'
}

export const ROLES = ['viewer', 'commenter', 'editor', 'owner'] as const
export const LINK_ACCESS = ['none', 'viewer', 'commenter', 'editor'] as const
export type Role = (typeof ROLES)[number]

export const JOB_STATES = ['working', 'finished', 'stopped'] as const
export type JobState = (typeof JOB_STATES)[number]

export const COURSE_STATUSES = ['draft', 'published'] as const
export type CourseStatus = (typeof COURSE_STATUSES)[number]

export const MCP_APP_RESOURCE_URI = 'ui://syntax/course-window-3.html'
/** Chats made before the card last changed ask for it here. They get today's card. */
export const MCP_APP_OLDER_URIS = ['ui://syntax/course-window-1.html', 'ui://syntax/course-window-2.html']
export const MCP_APP_MIME_TYPE = 'text/html;profile=mcp-app'

export interface JobPlace {
  courseId: string
  courseName?: string
  lessonId: string | null
  lessonName?: string | null
  pageId: string | null
  pageNumber?: number | null
}

export interface CourseWindowPage {
  lessonId: string
  lessonName: string
  page: PageDoc
}

export interface CourseJobOutline {
  lessons: readonly {
    id: string
    name: string
    pages: readonly { id: string; kind: string; task: string }[]
  }[]
}

/**
 * The one shared snapshot of a course being worked on by an AI, imported by the server,
 * the chat card and Create. Sent to the card in `_meta.syntax` so model text stays small.
 */
export interface CourseJobSnapshot {
  runId: string
  aiName: string
  connected: boolean
  state: JobState
  line: string | null
  startedAt: number
  updatedAt: number
  endedAt: number | null
  courseId: string | null
  courseName: string | null
  courseStatus: CourseStatus
  version: number | null
  publishedVersion: number | null
  maker: Maker | null
  active: JobPlace | null
  outline?: CourseJobOutline | null
  pages?: readonly CourseWindowPage[]
  problems?: readonly { pageId?: string; message: string; fix?: string }[]
  /** What the course looks like: its own id, which its picture comes from, and the colour and picture it chose. */
  look?: { id: string; colour?: string; picture?: string }
  /** The pages this call changed, as they were before it, by "lessonId/pageId". A page it added is not here. */
  was?: Readonly<Record<string, PageDoc>>
  urls?: { publish: string; create: string; open?: string }
}

const CourseId = z.string().min(1).max(64).describe('From list_courses.')
const RequestId = z
  .string()
  .regex(/^[A-Za-z0-9_-]{1,64}$/, 'A requestId is 1 to 64 letters, digits, underscores or hyphens.')
  .optional()
  .describe('Your own id: resent, the change is made once.')
const Version = z.int().min(1)
const CourseAnswer = z.custom<CourseDoc>(value => !!value && typeof value === 'object')
/** The course's level, beside it and not inside (level.ts), because an older Syntax refuses a course with a field it does not know. */
const BesideLevel = z.string().optional().describe('Who the course is for, like "high-school".')
const ProblemShape = z.object({ code: z.string(), at: z.string(), message: z.string(), fix: z.string().optional() })
/** Who made something: the account it belongs to, never words inside the document. Only an admin makes an account official. */
const MakerShape = z.object({ id: z.string(), name: z.string(), official: z.boolean() })
export type Maker = z.infer<typeof MakerShape>
const Actor = z.object({
  kind: z.enum(['person', 'ai', 'cli']),
  id: z.string(),
  connectionId: z.string().optional(),
  aiName: z.string().optional(),
  runId: z.string().optional(),
})
const Change = z.object({
  version: Version,
  kind: z.enum(['create', 'edit', 'undo', 'redo', 'remove']),
  undoes: Version.nullable(),
  actor: Actor,
  summary: z.string().nullable(),
  ops: z.array(z.custom<OpCall>()),
  createdAt: z.number(),
})
const Changed = z.object({ version: Version, change: Change })
const Checked = z.object({ ok: z.boolean(), problems: z.array(ProblemShape), warnings: z.array(ProblemShape), notes: z.array(z.string()) })

const ProgressEntryShape = z.object({
  completedLessonIds: z.array(z.string().min(1).max(64)),
  lastOpenedLessonId: z.string().min(1).max(64).nullable().optional(),
  lastOpenedAt: z.number().finite().nullable().optional(),
  lastPlayedAt: z.number().finite().nullable().optional(),
  finishedAt: z.number().finite().nullable().optional(),
  clearedAt: z.number().finite().nullable().optional(),
})
const ActivityEntryShape = z.object({
  courseId: z.string().min(1).max(64),
  lessonId: z.string().min(1).max(64),
  localDay: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
})
const LearnerPreferencesShape = z.object({
  theme: z.enum(['system', 'light', 'dark']).optional(),
  soundOn: z.boolean().optional(),
  homeLayout: z.record(z.string(), z.unknown()).nullable().optional(),
  prefs: z.object({
    logoClickTarget: z.enum(['home', 'library']).optional(),
    showSema: z.boolean().optional(),
    semaShape: z.string().max(40).optional(),
    semaTail: z.string().max(40).optional(),
    semaExpression: z.string().max(40).optional(),
    questionSide: z.enum(['left', 'top', 'right']).optional(),
  }).optional(),
  updatedAt: z.number().finite().nullable().optional(),
})
const LearnerProgressSnapshot = z.object({
  progress: z.record(z.string().min(1).max(64), ProgressEntryShape),
  activity: z.array(ActivityEntryShape),
  library: z.array(z.string().min(1).max(64)),
  preferences: LearnerPreferencesShape.optional(),
  firstLessonDay: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  updatedAt: z.number().nullable(),
})

/** Who may call an action: anyone, anyone signed in, or someone with at least this role on the course. */
export type Gate = 'anyone' | 'signed-in' | Role

interface Action {
  does: string
  method: 'GET' | 'POST' | 'DELETE'
  /** Words after a colon are input fields. */
  path: string
  gate: Gate
  /** Only the course card calls it, never the model: the MCP marks it for the app alone. */
  appOnly?: true
  /** It works, but the model is not told of it: another tool does its job, and fewer tools are easier to choose from. */
  quiet?: true
  /** Web app HTTP only: never listed or callable over MCP, and requires a Clerk browser session. */
  httpOnly?: true
  input: z.ZodObject
  answer: z.ZodType
}

export const ACTIONS = {
  list_courses: {
    does: DOES.list_courses,
    ...ROUTES.list_courses, gate: 'signed-in',
    input: z.object({}),
    answer: z.object({
      courses: z.array(z.object({
        id: z.string(), name: z.string(), description: z.string().nullable(), lessons: z.int(),
        colour: z.string().nullable(), picture: z.string().nullable(),
        role: z.enum(ROLES).optional(), version: Version, updatedAt: z.number(),
        status: z.enum(['draft', 'published']),
        listed: z.boolean(), publishedVersion: Version.nullable(),
        lastAi: z.string().nullable().describe('The AI app that last worked on this course, or null.'),
        pages: z.int(),
        run: z.object({ state: z.enum(JOB_STATES), aiName: z.string().nullable() }).nullable().describe('The newest AI run on it.'),
        maker: MakerShape.nullable().describe('The account the course belongs to. Null until its owner chooses a maker name.'),
      })),
    }),
  },
  read_course: {
    does: DOES.read_course,
    ...ROUTES.read_course, gate: 'viewer', quiet: true,
    // A caller from before levels refuses an answer that has one, so it comes only when asked for.
    input: z.object({ courseId: CourseId, knows: z.literal('level').optional() }),
    answer: z.object({
      id: z.string(), version: Version, course: CourseAnswer, level: BesideLevel, role: z.enum(ROLES),
      linkAccess: z.enum(LINK_ACCESS).describe('What anyone with the link may do.'),
      status: z.enum(['draft', 'published']),
      listed: z.boolean().describe('Whether the course is listed in Community.'),
      publishedVersion: Version.nullable().describe('The version learners get, or null before the first publish.'),
      maker: MakerShape.nullable().describe('The account the course belongs to. Null until its owner chooses a maker name.'),
    }),
  },
  read_outline: {
    does: DOES.read_outline,
    ...ROUTES.read_outline, gate: 'viewer',
    input: z.object({ courseId: CourseId }),
    answer: Course.omit({ lessons: true, level: true }).extend({
      version: Version,
      lessons: z.array(z.object({ id: z.string(), name: z.string(), pages: z.array(z.object({ id: z.string(), kind: z.string(), task: z.string() })) })),
      warnings: z.array(z.object({
        lessonId: z.string().optional(), pageId: z.string().optional(), field: z.string().optional(),
        code: z.string(), message: z.string(), fix: z.string(),
      })),
    }),
  },
  read_lesson: {
    does: DOES.read_lesson,
    ...ROUTES.read_lesson, gate: 'viewer',
    input: z.object({ courseId: CourseId, lessonId: z.string().min(1) }),
    answer: z.object({ version: Version, lesson: z.custom<LessonDoc>(), asSaved: z.array(z.unknown()).optional().describe('Pages this chat shows only in words, as they are saved. Change these.') }),
  },
  list_kinds: {
    does: DOES.list_kinds,
    ...ROUTES.list_kinds, gate: 'anyone', quiet: true,
    input: z.object({}),
    answer: z.object({
      version: z.string(),
      kinds: z.array(z.object({ kind: z.string(), purpose: z.string(), task: z.string() })),
      ops: z.array(z.object({ op: z.string(), purpose: z.string() })),
    }),
  },
  guide: {
    does: DOES.guide,
    ...ROUTES.guide, gate: 'anyone',
    input: z.object({ topic: z.string().optional().describe('One topic, or several with commas between them.') }),
    answer: z.object({
      topics: z.array(z.object({ topic: z.string(), title: z.string() })),
      text: z.string().optional().describe("The topic's words."),
    }),
  },
  read_kind: {
    does: DOES.read_kind,
    ...ROUTES.read_kind, gate: 'anyone',
    input: z.object({ kind: z.string().min(1).describe('One, like "read-code". Several, with commas, come in short.') }),
    answer: z.object({
      version: z.string(), kind: z.string(), purpose: z.string(), task: z.string(),
      input: z.unknown(), answer: z.unknown().optional(), example: z.unknown(), advice: z.unknown(),
    }).or(z.object({ version: z.string(), kinds: z.array(z.unknown()), more: z.string().optional() })),
  },
  check_course: {
    does: DOES.check_course,
    ...ROUTES.check_course, gate: 'anyone', quiet: true,
    input: z.object({ course: z.unknown().optional() }),
    answer: Checked,
  },
  plan_course: {
    does: DOES.plan_course,
    ...ROUTES.plan_course, gate: 'signed-in',
    input: PlanInput.extend({ asked: z.string().max(500).optional().describe('What the person asked for, in one sentence.'), courseId: CourseId.optional().describe('A course to go on with or add to.') }),
    answer: z.object({
      courseId: z.string().nullable().describe('What write_lesson takes. Null until a plan is kept.'),
      text: z.string().describe('How to go on, for an AI to read.'),
    }),
  },
  write_lesson: {
    does: DOES.write_lesson,
    ...ROUTES.write_lesson, gate: 'signed-in',
    input: z.object({
      courseId: z.string().min(1).max(64).describe('From plan_course.'),
      lessonId: z.string().min(1).max(64).describe('From the last answer.'),
      pages: z.unknown().optional().describe('The pages in order.'),
      words: z.array(PlannedWord).max(12).optional().describe('New words this lesson explains that the plan did not have.'),
    }),
    answer: z.object({ courseId: z.string(), version: Version, text: z.string(), change: Change.optional() }),
  },
  create_course: {
    does: DOES.create_course,
    // An AI plans first. The website, the CLI and an older MCP still make a course whole.
    ...ROUTES.create_course, gate: 'signed-in', quiet: true,
    input: z.object({
      course: z.unknown().optional(),
      level: BesideLevel,
      asked: z.string().max(500).optional().describe('The request, in one sentence, with its first change.'),
      requestId: RequestId,
    }),
    answer: z.object({ id: z.string(), version: Version }),
  },
  edit_course: {
    does: DOES.edit_course,
    ...ROUTES.edit_course, gate: 'editor',
    input: z.object({
      courseId: CourseId,
      ops: z.unknown().optional().describe('Edits in order, all or none.'),
      baseVersion: Version.optional().describe('Version you read; refused if stale.'),
      summary: z.string().optional().describe('One-line summary kept in history.'),
      asked: z.string().max(500).optional().describe('The request, in one sentence, with its first change.'),
      requestId: RequestId,
    }),
    answer: Changed,
  },
  person_edit: {
    does: DOES.person_edit,
    // Over HTTP a signed-in person's edit_course is already theirs, so this is the same route.
    ...ROUTES.person_edit, gate: 'editor', appOnly: true,
    input: z.object({
      courseId: CourseId,
      ops: z.unknown().optional().describe('page.set, lesson.rename or course.rename edits.'),
      baseVersion: Version.optional(),
      summary: z.string().optional(),
      requestId: RequestId,
    }),
    answer: Changed,
  },
  undo: {
    does: DOES.undo,
    ...ROUTES.undo, gate: 'editor',
    input: z.object({ courseId: CourseId, version: Version.optional(), requestId: RequestId }),
    answer: Changed,
  },
  redo: {
    does: DOES.redo,
    ...ROUTES.redo, gate: 'editor', quiet: true,
    input: z.object({ courseId: CourseId, requestId: RequestId }),
    answer: Changed,
  },
  undo_run: {
    does: DOES.undo_run,
    ...ROUTES.undo_run, gate: 'signed-in',
    input: z.object({ runId: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/, 'A runId is 1 to 64 letters, digits, underscores or hyphens.') }),
    answer: z.object({
      undone: z.array(z.object({ id: z.string(), name: z.string() })),
      kept: z.array(z.object({ id: z.string(), name: z.string(), reason: z.string() })),
    }),
  },
  allow_publish: {
    does: DOES.allow_publish,
    ...ROUTES.allow_publish, gate: 'owner', appOnly: true,
    input: z.object({ courseId: CourseId }),
    answer: z.object({ courseId: z.string(), until: z.number().describe('When the permission ends.'), guide: z.string() }),
  },
  publish_course: {
    does: DOES.publish_course,
    ...ROUTES.publish_course, gate: 'editor',
    input: z.object({
      courseId: CourseId,
      shownName: z.string().trim().min(1).max(80).optional(),
    }),
    answer: z.object({
      courseId: z.string(), number: z.int(), publishedVersion: Version,
      shownName: z.string().describe('The name it is shown under; the person\'s own when they had one.'),
      url: z.string(),
    }),
  },
  take_back: {
    does: DOES.take_back,
    ...ROUTES.take_back, gate: 'owner', appOnly: true,
    input: z.object({ courseId: CourseId }),
    answer: z.object({ courseId: z.string() }),
  },
  read_session: {
    does: DOES.read_session,
    ...ROUTES.read_session, gate: 'editor', quiet: true,
    input: z.object({
      courseId: CourseId,
      before: z.coerce.number().int().min(1).optional().describe('An earlierPosition.'),
    }),
    answer: z.object({
      course: z.object({
        name: z.string(), status: z.enum(COURSE_STATUSES), version: Version, publishedVersion: Version.nullable(),
        mayPublish: z.boolean().describe('The person allowed you to publish it, and the permission still holds.'),
      }),
      entries: z.array(z.object({
        position: z.int(), at: z.number(), who: z.string(), kind: z.string(), text: z.string(),
        version: Version.nullable(), run: z.string().nullable(),
      })),
      earlierPosition: z.int().nullable(),
      hasMore: z.boolean(),
      note: z.string(),
    }),
  },
  read_progress: {
    does: DOES.read_progress,
    ...ROUTES.read_progress, gate: 'signed-in', httpOnly: true,
    input: z.object({}),
    answer: LearnerProgressSnapshot,
  },
  sync_progress: {
    does: DOES.sync_progress,
    ...ROUTES.sync_progress, gate: 'signed-in', httpOnly: true,
    input: z.object({
      progress: z.record(z.string().min(1).max(64), ProgressEntryShape).optional(),
      activity: z.array(ActivityEntryShape).optional(),
      library: z.array(z.string().min(1).max(64)).optional(),
      preferences: LearnerPreferencesShape.optional(),
      firstLessonDay: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
      since: z.number().finite().nullable().optional()
        .describe('The updatedAt of the last answer this device applied. Library changes made elsewhere after it are kept.'),
    }),
    answer: LearnerProgressSnapshot.extend({
      locked: z.array(z.object({
        courseId: z.string(), lessonId: z.string(),
        prerequisite: z.object({ id: z.string(), name: z.string(), number: z.int() }),
      })).optional().describe('Lessons left out because an earlier one is not finished. Everything else was saved.'),
    }),
  },
  clear_progress: {
    does: DOES.clear_progress,
    ...ROUTES.clear_progress, gate: 'signed-in', httpOnly: true,
    input: z.object({}),
    answer: z.object({ ok: z.literal(true) }),
  },
  delete_account: {
    does: DOES.delete_account,
    ...ROUTES.delete_account, gate: 'signed-in', httpOnly: true,
    input: z.object({}),
    answer: z.object({ deleted: z.boolean() }),
  },
  publish_course_direct: {
    does: DOES.publish_course_direct,
    ...ROUTES.publish_course_direct, gate: 'owner', httpOnly: true,
    input: z.object({ courseId: CourseId, note: z.unknown().optional() }),
    answer: z.object({ number: z.int(), publishedVersion: Version }),
  },
  unpublish_course: {
    does: DOES.unpublish_course,
    ...ROUTES.unpublish_course, gate: 'owner', httpOnly: true,
    input: z.object({ courseId: CourseId }),
    answer: z.object({}),
  },
  remove_course: {
    does: DOES.remove_course,
    ...ROUTES.remove_course, gate: 'owner', httpOnly: true,
    input: z.object({ courseId: CourseId }),
    answer: z.object({}),
  },
  restore_course: {
    does: DOES.restore_course,
    ...ROUTES.restore_course, gate: 'signed-in', httpOnly: true,
    input: z.object({ courseId: CourseId }),
    answer: z.object({ id: z.string() }),
  },
} as const satisfies Record<string, Action>

export type ActionName = keyof typeof ACTIONS
export type ActionInput<N extends ActionName> = z.infer<(typeof ACTIONS)[N]['input']>
export type ActionAnswer<N extends ActionName> = z.infer<(typeof ACTIONS)[N]['answer']>

/** Undo and import write the first two: an AI that replaced a whole course would lose what the person changed. A new lesson is planned, then written. */
const NOT_FOR_AN_AI = new Set(['course.replace', 'lesson.restore', 'lesson.add'])

/** An edit and its arguments on one line, like "page.move { lessonId, pageId, toLessonId?, to }". */
const editLine = ({ op, args }: ReturnType<typeof listOps>[number]): string => {
  const { properties = {}, required = [] } = args as { properties?: object; required?: string[] }
  return `${op} { ${Object.keys(properties).map(name => (required.includes(name) ? name : `${name}?`)).join(', ')} }`
}

/** What Syntax fills in, or the person decides. An AI is not asked for them. */
const FILLED_IN = ['schemaVersion', 'kind', 'author', 'picture', 'levelSize', 'freeOrder']

const FIGURE = '{ "figure": { "type": "code", "language", "code" } or { "type": "bars", "title", "bars": [{ "label", "value" }] } }'
const BEFORE = `One thing shown above the question: { "text" }, { "picture", "alt" }, ${FIGURE}, or { "plot" } without a goal.`
const INPUT = 'What read_kind says this kind takes.'

/** The limits a small AI needs stay; what says nothing (a length of at least 1, the largest whole number) goes. */
function short({ zodSchema, jsonSchema, path }: { zodSchema: unknown; jsonSchema: Record<string, unknown>; path: (string | number)[] }) {
  if (jsonSchema.minLength === 1) delete jsonSchema.minLength
  // Ids are copied from an answer, and nobody counts to 40: the refusal says it when it happens.
  if (Number(jsonSchema.maxLength) <= 80) delete jsonSchema.maxLength
  delete jsonSchema.maxItems
  delete jsonSchema.default
  if (jsonSchema.maximum === Number.MAX_SAFE_INTEGER) delete jsonSchema.maximum
  if (zodSchema === PageContent) {
    for (const key of Object.keys(jsonSchema)) delete jsonSchema[key]
    Object.assign(jsonSchema, { type: 'object', description: BEFORE })
  }
  if (path.join('.').endsWith('pages.items.properties.input')) Object.assign(jsonSchema, { type: 'object', description: INPUT })
}

/**
 * The JSON Schema an AI is shown for an action's input. Every conversation is sent all of them before
 * the AI does anything, so together they are about 6 KB: a page's `input` is left to read_kind, and an
 * edit is named with its arguments. The course core still checks everything and says what to write.
 */
export function inputJsonSchema(name: ActionName): Record<string, unknown> {
  const shown = (input: z.ZodType) => {
    const { $schema: _, ...schema } = z.toJSONSchema(input, { io: 'input', unrepresentable: 'any', override: short })
    return schema as { properties?: Record<string, object>; required?: string[] }
  }
  const schema = shown(ACTIONS[name].input)
  // requestId is for a caller that resends by itself. An AI does not, so it is one thing fewer to fill in.
  const { requestId: _, ...properties } = schema.properties ?? {}
  if (properties.ops) {
    const edits = listOps().filter(edit => !NOT_FOR_AN_AI.has(edit.op))
    properties.ops = {
      ...properties.ops, type: 'array', minItems: 1,
      items: {
        type: 'object', required: ['op', 'args'],
        properties: { op: { enum: edits.map(edit => edit.op) }, args: { type: 'object', description: edits.map(editLine).join('. ') } },
      },
    }
  }
  if (name === 'write_lesson') {
    properties.pages = {
      type: 'array', description: 'The pages in order, 7 to 9. After a refusal, only the pages you change.',
      items: { type: 'object', required: ['kind'], additionalProperties: true, description: 'With the fields its kind takes, as plan_course showed them.', properties: { at: { type: 'integer', description: 'After a refusal only: its number.' }, kind: { type: 'string' }, before: { description: 'Shown above the question: a text, or a list of texts and figures.' } } },
    }
  }
  if (name === 'create_course') {
    const course = shown(Course)
    for (const field of FILLED_IN) delete course.properties![field]
    properties.course = { ...course, required: ['id', 'name', 'lessons'] }
    delete properties.level
  }
  if (name === 'check_course') properties.course = { type: 'object', description: 'A whole course, as create_course takes it.' }
  // Optional to the door only: `ops` and `course` so the course core can say what is missing, `request` for older callers.
  const required = [...(schema.required ?? []), ...['ops', 'course', 'pages', 'request'].filter(key => key in properties)]
  return { ...schema, properties, required }
}
