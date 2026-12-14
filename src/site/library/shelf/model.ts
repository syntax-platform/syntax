// What a person has on the second tab besides course files and progress: schools, classes, pins, done marks,
// their own assignments and how each library is viewed (plan/library-v2/data-today-and-needed.md, 3.1). The
// courses they added stay in today's course list (3.4). Plain data, checked on the way in. Everything a screen
// shows is worked out from it by the functions in rules.ts, so each rule is tested with a fixed day.
import { z } from 'zod'

export const COLOURS = [
  'blue', 'violet', 'amber', 'rose', 'green', 'teal', 'indigo', 'emerald', 'sky', 'orange', 'coral', 'plum', 'neutral',
] as const
export type Colour = (typeof COLOURS)[number]

const Id = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(64)
/** A calendar day, "2026-12-18", read in the person's own time. */
const Day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const Time = z.number().int().nonnegative()
const Name = z.string().trim().min(1).max(80)

/** `syntax:<course id>` for Syntax's own, `course:<server id>@<release>` for a published one. */
export const Ref = z.string().regex(/^(syntax:[a-z0-9-]{1,64}|course:[A-Za-z0-9-]{1,64}@[1-9]\d{0,8})$/)

export const School = z.object({
  id: Id,
  name: Name,
  mark: z.string().min(1).max(40),
  colour: z.enum(COLOURS),
  grades: z.array(z.string().min(1).max(20)).max(20),
  years: z.array(z.object({ id: z.string().min(1).max(20), starts: Day, ends: Day })),
  classes: z.array(z.object({ class: Id, year: z.string(), official: z.object({ by: Name }).optional() })),
})
export type School = z.infer<typeof School>

export const ClassDoc = z.object({
  schemaVersion: z.literal(1),
  kind: z.literal('class'),
  id: Id,
  name: Name,
  subject: z.string().min(1).max(40),
  grades: z.array(z.string().min(1).max(20)),
  teacher: Name.optional(),
  colour: z.enum(COLOURS).optional(),
  maker: Name.optional(),
  topics: z.array(z.object({ id: Id, name: Name, outdated: z.boolean().optional() })),
  work: z.array(z.object({
    id: Id,
    topic: Id,
    kind: z.enum(['course', 'assignment']),
    ref: Ref.optional(),
    title: Name.optional(),
    text: z.string().max(500).optional(),
    due: Day.optional(),
    outdated: z.boolean().optional(),
    for: Id.optional(),
  })),
})
export type ClassDoc = z.infer<typeof ClassDoc>
export type Work = ClassDoc['work'][number]

export const CourseCard = z.object({
  ref: Ref,
  name: Name,
  subject: z.string().max(40).nullable(),
  /** One sentence about the course, shown on its card (look-1.md 3); the card shows the subject when there is none. */
  about: z.string().max(140).optional(),
  colour: z.enum(COLOURS),
  picture: z.string().max(64),
  lessons: z.number().int().nonnegative(),
  by: z.string().max(80),
  updated: Day,
})
export type CourseCard = z.infer<typeof CourseCard>

const Gone = { gone: Time.optional() }

export const Shelf = z.object({
  v: z.literal(1),
  schools: z.array(z.object({ id: Id, grade: z.string().optional(), addedAt: Time, ...Gone })),
  classes: z.array(z.object({
    id: Id,
    school: Id.nullable(),
    release: z.number().int().positive(),
    waiting: z.number().int().positive().optional(),
    addedAt: Time,
    past: z.object({ at: Time, why: z.enum(['year', 'you']) }).optional(),
    state: z.enum(['kept', 'no-longer-updated', 'removed']).optional(),
    ...Gone,
  })),
  pins: z.array(z.object({ id: Id, at: Time, ...Gone })),
  marks: z.record(z.string(), z.object({ done: z.boolean(), at: Time })),
  own: z.array(z.object({ id: z.string().min(1).max(64), class: Id, title: Name, due: Day.optional(), text: z.string().max(500).optional(), at: Time, ...Gone })),
  views: z.record(z.string(), z.object({ order: z.string().max(20), hideFinished: z.boolean(), grade: z.string().optional(), at: Time })),
  seen: z.object({ classesArrived: Time.optional() }),
})
export type Shelf = z.infer<typeof Shelf>

export function emptyShelf(): Shelf {
  return { v: 1, schools: [], classes: [], pins: [], marks: {}, own: [], views: {}, seen: {} }
}

/** Where a mark is kept: the class and the piece of work, so a work id may repeat across classes. */
export const markKey = (classId: string, workId: string) => `${classId}/${workId}`

/** The course id a reference points at on this device. */
export function courseIdOf(ref: string, byServerId: (serverId: string) => string | undefined): string | undefined {
  if (ref.startsWith('syntax:')) return ref.slice('syntax:'.length)
  const serverId = ref.slice('course:'.length).split('@')[0]!
  return byServerId(serverId)
}
