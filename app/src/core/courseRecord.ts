import { z } from 'zod'
import { channelStateKey } from './channelState.ts'

/**
 * One course on the maker's Syntax account.
 *
 * `connectCourse(accountId, course)` writes one course onto the account record
 * the sync stores at `syntaxCloudV1`, when that write can hold it.
 * Canvas Connect is not this call.
 * The study library loads that same record with `loadAccountLibrary(accountId)`.
 * Opening a course reads it with `readAccountCourse(accountId, courseId)`.
 *
 * A course is the list of filled pieces, public unless set private.
 * A piece may be only the id of a lesson the study app already renders.
 * The graph source is not stored here.
 * A 38,869-byte lesson does not fit in the account write and is not compressed.
 */

const COURSE_ID_MAX = 64
const TITLE_MAX = 120

export const FilledPieceSchema = z.object({
  id: z.string().min(1).max(COURSE_ID_MAX),
  /**
   * Screen text, when this piece carries it.
   * A lesson the study app already renders is stored as its id alone.
   */
  screen: z.string().min(1).optional(),
})

export type FilledPiece = z.infer<typeof FilledPieceSchema>

export const CourseRecordSchema = z.object({
  id: z.string().min(1).max(COURSE_ID_MAX),
  title: z.string().min(1).max(TITLE_MAX),
  visibility: z.enum(['public', 'private']).default('public'),
  pieces: z.array(FilledPieceSchema).min(1),
  updatedAt: z.string().min(1),
})

export type CourseRecord = z.infer<typeof CourseRecordSchema>

const AccountCourseFileSchema = z.object({
  v: z.literal(1),
  courses: z.array(CourseRecordSchema),
})

type AccountCourseFile = z.infer<typeof AccountCourseFileSchema>

export interface CourseInput {
  id: string
  title: string
  pieces: Array<{ id: string; screen?: string }>
  /** Omitted means public on a new course, and leaves the current visibility on a later connect. */
  visibility?: 'public' | 'private'
}

function storageKey(accountId: string): string {
  return channelStateKey(`syntax.account.v3:${accountId}`)
}

function readFile(accountId: string): AccountCourseFile | null {
  if (!accountId || typeof localStorage === 'undefined') return null
  try {
    const raw = localStorage.getItem(storageKey(accountId))
    if (!raw) return null
    const parsed = AccountCourseFileSchema.safeParse(JSON.parse(raw))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

function writeFile(accountId: string, file: AccountCourseFile): void {
  if (!accountId || typeof localStorage === 'undefined') {
    throw new Error('This course cannot be saved on this account.')
  }
  localStorage.setItem(storageKey(accountId), JSON.stringify(file))
}

function requireText(value: unknown, missing: string, max: number, tooLong: string): string {
  if (typeof value !== 'string') throw new Error(missing)
  const text = value.trim()
  if (!text) throw new Error(missing)
  if (text.length > max) throw new Error(tooLong)
  return text
}

function courseFromInput(
  existing: CourseRecord | undefined,
  input: CourseInput,
  now: string,
): CourseRecord {
  const id = requireText(input?.id, 'A course needs an id.', COURSE_ID_MAX, 'A course id is too long.')
  const title = requireText(
    input?.title,
    'A course needs a title.',
    TITLE_MAX,
    'A course title must be 120 characters or fewer.',
  )
  if (!input || !Array.isArray(input.pieces) || input.pieces.length === 0) {
    throw new Error('A course is a list of filled pieces.')
  }
  if (
    input.visibility !== undefined &&
    input.visibility !== 'public' &&
    input.visibility !== 'private'
  ) {
    throw new Error('A course is public unless set private.')
  }

  const seen = new Set<string>()
  const pieces: FilledPiece[] = input.pieces.map(piece => {
    if (!piece || typeof piece !== 'object') {
      throw new Error('A filled piece needs the screen the student sees.')
    }
    const pieceId = requireText(piece.id, 'A piece needs an id.', COURSE_ID_MAX, 'A piece id is too long.')
    if (seen.has(pieceId)) throw new Error('Each piece is one screen, so piece ids must be unique.')
    seen.add(pieceId)
    if (piece.screen === undefined) return { id: pieceId }
    if (typeof piece.screen !== 'string' || !piece.screen.trim()) {
      throw new Error('A piece with nothing on the screen is not filled.')
    }
    return { id: pieceId, screen: piece.screen.trim() }
  })

  const visibility = input.visibility ?? existing?.visibility ?? 'public'
  return CourseRecordSchema.parse({
    id,
    title,
    visibility,
    pieces,
    updatedAt: now,
  })
}

/**
 * Connect. Writes one course onto the account.
 * The same id replaces that record. Public unless `visibility` is `'private'`.
 */
export function connectCourse(
  accountId: string,
  course: CourseInput,
  options?: { now?: string },
): CourseRecord {
  if (typeof accountId !== 'string' || !accountId.trim()) {
    throw new Error('Sign in to attach this course to your Syntax account.')
  }
  const id = accountId.trim()
  const file = readFile(id) ?? { v: 1 as const, courses: [] }
  const index = file.courses.findIndex(item => item.id === (typeof course?.id === 'string' ? course.id.trim() : ''))
  const record = courseFromInput(
    index >= 0 ? file.courses[index] : undefined,
    course,
    options?.now ?? new Date().toISOString(),
  )
  const courses = [...file.courses]
  const at = courses.findIndex(item => item.id === record.id)
  if (at === -1) courses.push(record)
  else courses[at] = record
  writeFile(id, { v: 1, courses })
  return record
}

/**
 * The study library for this account.
 * Each call reads the stored record again. There is no second copy.
 */
export function loadAccountLibrary(accountId: string): CourseRecord[] {
  if (typeof accountId !== 'string' || !accountId.trim()) return []
  return readFile(accountId.trim())?.courses ?? []
}

/**
 * A client that only has the synced account courses writes that list and nothing else.
 * The same file is what the library and an opened course read.
 */
export function applySyncedAccountCourses(accountId: string, courses: CourseRecord[]): void {
  if (typeof accountId !== 'string' || !accountId.trim()) return
  const parsed = z.array(CourseRecordSchema).safeParse(courses)
  if (!parsed.success) return
  writeFile(accountId.trim(), { v: 1, courses: parsed.data })
}

/** One course from the library load. */
export function readAccountCourse(accountId: string, courseId: string): CourseRecord | null {
  if (typeof courseId !== 'string' || !courseId.trim()) return null
  return loadAccountLibrary(accountId).find(course => course.id === courseId.trim()) ?? null
}
