// What the course server can be asked to do, written once. The server runs every action through one
// door (server/src/door.ts), the website calls them by name, and the MCP lists them as its tools.
// Inputs check the shape only: the course core checks courses and edits and says where and what to write.
import { z } from 'zod'
import type { CourseDoc, LessonDoc } from './doc.js'
import type { KindRegistry } from './kinds.js'
import { listOps, type OpCall } from './ops.js'
import { courseJsonSchema } from './schema.js'

export const ERROR_CODES = [
  'not_signed_in', 'not_allowed', 'not_found', 'bad_input', 'conflict', 'stale_version', 'id_taken', 'refused', 'too_many', 'server_error',
] as const
export type ErrorCode = (typeof ERROR_CODES)[number]

export function codeOf(status: number): ErrorCode {
  const byStatus: Record<number, ErrorCode> = {
    400: 'bad_input', 401: 'not_signed_in', 403: 'not_allowed', 404: 'not_found', 409: 'conflict', 422: 'refused', 429: 'too_many',
  }
  return byStatus[status] ?? 'server_error'
}

export const ROLES = ['viewer', 'commenter', 'editor', 'owner'] as const
export type Role = (typeof ROLES)[number]

const CourseId = z.string().min(1).max(64).describe("The course's id on the server, from list_courses.")
const RequestId = z
  .string()
  .regex(/^[A-Za-z0-9_-]{1,64}$/, 'A requestId is 1 to 64 letters, digits, underscores or hyphens.')
  .optional()
  .describe('Any id of your own. Send the same one again to retry safely: the change is made once.')
const Version = z.int().min(1)
const Course = z.custom<CourseDoc>(value => !!value && typeof value === 'object')
const ProblemShape = z.object({ code: z.string(), at: z.string(), message: z.string(), fix: z.string().optional() })
/** Who made something: the account it belongs to, never words inside the document. Only an admin makes an account official. */
const MakerShape = z.object({ id: z.string(), name: z.string(), official: z.boolean() })
export type Maker = z.infer<typeof MakerShape>
const Actor = z.object({ kind: z.enum(['person', 'ai', 'cli']), id: z.string(), runId: z.string().optional() })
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

/** Who may call an action: anyone, anyone signed in, or someone with at least this role on the course. */
export type Gate = 'anyone' | 'signed-in' | Role

interface Action {
  does: string
  method: 'GET' | 'POST'
  /** Words after a colon are input fields. */
  path: string
  gate: Gate
  input: z.ZodObject
  answer: z.ZodObject
}

export const ACTIONS = {
  list_courses: {
    does: 'List the courses you own or were given, newest change first.',
    method: 'GET', path: '/api/courses', gate: 'signed-in',
    input: z.object({}),
    answer: z.object({
      courses: z.array(z.object({
        id: z.string(), name: z.string(), description: z.string().nullable(), lessons: z.int(),
        role: z.enum(ROLES).optional(), version: Version, updatedAt: z.number(),
        maker: MakerShape.nullable().describe('The account the course belongs to. Null until its owner chooses a maker name.'),
      })),
    }),
  },
  read_course: {
    does: 'Read a whole course with its version. For a long course, read_outline and read_lesson are shorter.',
    method: 'GET', path: '/api/courses/:courseId', gate: 'viewer',
    input: z.object({ courseId: CourseId }),
    answer: z.object({ id: z.string(), version: Version, course: Course, role: z.enum(ROLES) }),
  },
  read_outline: {
    does: "Read a course's fields and each lesson and page by id, kind and task line, with the checker's warnings. No page contents.",
    method: 'GET', path: '/api/courses/:courseId/outline', gate: 'viewer',
    input: z.object({ courseId: CourseId }),
    answer: z.object({
      version: Version,
      name: z.string(),
      lessons: z.array(z.object({ id: z.string(), name: z.string(), pages: z.array(z.object({ id: z.string(), kind: z.string(), task: z.string() })) })),
      warnings: z.array(z.object({ code: z.string(), message: z.string() })),
    }),
  },
  read_lesson: {
    does: 'Read one lesson of a course whole, with every page.',
    method: 'GET', path: '/api/courses/:courseId/lessons/:lessonId', gate: 'viewer',
    input: z.object({ courseId: CourseId, lessonId: z.string().min(1) }),
    answer: z.object({ version: Version, lesson: z.custom<LessonDoc>() }),
  },
  list_kinds: {
    does: 'List the page kinds a course can use and the edits there are, a line each. read_kind gives one kind whole.',
    method: 'GET', path: '/api/reference', gate: 'anyone',
    input: z.object({}),
    answer: z.object({
      version: z.string(),
      kinds: z.array(z.object({ kind: z.string(), purpose: z.string(), task: z.string() })),
      ops: z.array(z.object({ op: z.string(), purpose: z.string() })),
    }),
  },
  read_kind: {
    does: "Read one page kind whole: its input's schema, its answer, an example that passes the checker, and advice.",
    method: 'GET', path: '/api/reference/:kind', gate: 'anyone',
    input: z.object({ kind: z.string().min(1).describe('A kind from list_kinds, like "choose-one".') }),
    answer: z.object({
      version: z.string(), kind: z.string(), purpose: z.string(), task: z.string(),
      input: z.unknown(), answer: z.unknown().optional(), example: z.unknown(), advice: z.unknown(),
    }),
  },
  check_course: {
    does: 'Check a whole course as saving it would, without saving. Every problem says where it is and what to write.',
    method: 'POST', path: '/api/check-course', gate: 'anyone',
    input: z.object({ course: z.unknown().optional() }),
    answer: Checked,
  },
  create_course: {
    does: 'Make a new course from a whole course document. It is checked first and refused with every problem. Read it back with read_outline.',
    method: 'POST', path: '/api/courses', gate: 'signed-in',
    input: z.object({ course: z.unknown().optional(), requestId: RequestId }),
    answer: z.object({ id: z.string(), version: Version }),
  },
  edit_course: {
    does: 'Change a course with checked edits, all or none. Each is refused with what to write instead if it would add a problem.',
    method: 'POST', path: '/api/courses/:courseId/ops', gate: 'editor',
    input: z.object({
      courseId: CourseId,
      ops: z.unknown().optional().describe('The edits, in order, like [{ "op": "lesson.rename", "args": { "lessonId": "intro", "name": "Start Here" } }].'),
      baseVersion: Version.optional().describe('The version you read. If the course has changed since, nothing is changed and you are told.'),
      summary: z.string().optional().describe('One line saying what this change does, kept in the history.'),
      requestId: RequestId,
    }),
    answer: Changed,
  },
  undo: {
    does: 'Undo your latest change on a course, or the change at a version. Undoing an undo redoes it.',
    method: 'POST', path: '/api/courses/:courseId/undo', gate: 'editor',
    input: z.object({ courseId: CourseId, version: Version.optional(), requestId: RequestId }),
    answer: Changed,
  },
  redo: {
    does: 'Redo your latest undo on a course, if you made no change since.',
    method: 'POST', path: '/api/courses/:courseId/redo', gate: 'editor',
    input: z.object({ courseId: CourseId, requestId: RequestId }),
    answer: Changed,
  },
  undo_run: {
    does: 'Take back a whole job: every change made with this run id, on every course, newest first. Courses it made go to Removed.',
    method: 'POST', path: '/api/runs/:runId/undo', gate: 'signed-in',
    input: z.object({ runId: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/, 'A runId is 1 to 64 letters, digits, underscores or hyphens.') }),
    answer: z.object({
      undone: z.array(z.object({ id: z.string(), name: z.string() })),
      kept: z.array(z.object({ id: z.string(), name: z.string(), reason: z.string() })),
    }),
  },
} as const satisfies Record<string, Action>

export type ActionName = keyof typeof ACTIONS
export type ActionInput<N extends ActionName> = z.infer<(typeof ACTIONS)[N]['input']>
export type ActionAnswer<N extends ActionName> = z.infer<(typeof ACTIONS)[N]['answer']>
export interface ActionRefusal {
  code: ErrorCode
  error: string
  problems?: z.infer<typeof ProblemShape>[]
}

/**
 * The JSON Schema an AI is shown for an action's input, with the real edits and the real course
 * schema in place of the shapes the door checks, which leave those to the course core.
 */
export function inputJsonSchema(name: ActionName, kinds: KindRegistry): Record<string, unknown> {
  // `ops` and `course` are optional to the door only so the course core can say what is missing.
  const schema = z.toJSONSchema(ACTIONS[name].input, { unrepresentable: 'any' }) as { properties?: Record<string, { description?: string }>; required?: string[] }
  const properties: Record<string, unknown> = { ...schema.properties }
  if (schema.properties?.ops) {
    const edits = listOps().map(op => ({
      type: 'object', description: op.purpose, required: ['op', 'args'], additionalProperties: false,
      properties: { op: { const: op.op }, args: op.args },
    }))
    properties.ops = { type: 'array', minItems: 1, items: { anyOf: edits }, description: schema.properties.ops.description }
  }
  if (schema.properties?.course) properties.course = courseJsonSchema(kinds)
  const required = [...(schema.required ?? []), ...['ops', 'course'].filter(key => key in properties)]
  return { ...schema, properties, required }
}
