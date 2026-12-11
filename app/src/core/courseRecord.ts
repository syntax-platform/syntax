import { z } from 'zod'
import { channelStateKey } from './channelState.ts'

/**
 * One course on the maker's Syntax account.
 * Connect attaches this record. The study app and Syntax Canvas both read it
 * from the account (`unsafeMetadata.syntaxCoursesV1`), beside the existing
 * cloud payload. A course is the list of filled pieces, public unless set private.
 */
export const SYNTAX_COURSES_METADATA_KEY = 'syntaxCoursesV1'

/** Same ceiling Clerk sync already uses for the account metadata object. */
export const ACCOUNT_METADATA_LIMIT = 7200

const COURSE_ID_MAX = 64
const TITLE_MAX = 120

export const FilledPieceSchema = z.object({
  id: z.string().min(1).max(COURSE_ID_MAX),
  /** The screen the student sees. Empty text is not a filled piece. */
  screen: z.string().min(1),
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

export const AccountCoursesSchema = z.object({
  v: z.literal(1),
  courses: z.array(CourseRecordSchema),
})

export type AccountCourses = z.infer<typeof AccountCoursesSchema>

export interface AttachCourseInput {
  id: string
  title: string
  pieces: Array<{ id: string; screen: string }>
  /** Omitted means public on a new course, and leaves the current visibility on a re-attach. */
  visibility?: 'public' | 'private'
}

export function extractRemoteAccountCourses(
  unsafeMetadata: Record<string, unknown> | null | undefined,
): AccountCourses | null {
  if (!unsafeMetadata || typeof unsafeMetadata !== 'object') return null
  const raw = unsafeMetadata[SYNTAX_COURSES_METADATA_KEY]
  if (raw == null) return null
  const parsed = AccountCoursesSchema.safeParse(raw)
  return parsed.success ? parsed.data : null
}

export function fingerprintAccountCourses(records: AccountCourses | null): string {
  if (!records) return ''
  return JSON.stringify(records)
}

export function accountCoursesBytes(records: AccountCourses, occupiedBytes: number): number {
  return occupiedBytes + JSON.stringify({ [SYNTAX_COURSES_METADATA_KEY]: records }).length
}

function storageKey(accountId: string): string {
  return channelStateKey(`syntax.account-courses.v1:${accountId}`)
}

export function readStoredAccountCourses(accountId: string): AccountCourses | null {
  if (!accountId || typeof localStorage === 'undefined') return null
  try {
    const raw = localStorage.getItem(storageKey(accountId))
    if (!raw) return null
    const parsed = AccountCoursesSchema.safeParse(JSON.parse(raw))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

export function writeStoredAccountCourses(accountId: string, records: AccountCourses): void {
  if (!accountId || typeof localStorage === 'undefined') {
    throw new Error('This course cannot be saved on this account.')
  }
  localStorage.setItem(storageKey(accountId), JSON.stringify(records))
}

function requireText(value: unknown, missing: string, max: number, tooLong: string): string {
  if (typeof value !== 'string') throw new Error(missing)
  const text = value.trim()
  if (!text) throw new Error(missing)
  if (text.length > max) throw new Error(tooLong)
  return text
}

/**
 * Put one course on the account record. The same id replaces that record.
 * Public unless `visibility` is set to private.
 */
export function attachCourse(
  existing: AccountCourses | null,
  input: AttachCourseInput,
  options?: { now?: string; occupiedBytes?: number },
): AccountCourses {
  const id = requireText(input.id, 'A course needs an id.', COURSE_ID_MAX, 'A course id is too long.')
  const title = requireText(
    input.title,
    'A course needs a title.',
    TITLE_MAX,
    'A course title must be 120 characters or fewer.',
  )
  if (!Array.isArray(input.pieces) || input.pieces.length === 0) {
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
    if (typeof piece.screen !== 'string' || !piece.screen.trim()) {
      throw new Error('A piece with nothing on the screen is not filled.')
    }
    return { id: pieceId, screen: piece.screen.trim() }
  })

  const previous = existing?.courses.find(course => course.id === id)
  const visibility = input.visibility ?? previous?.visibility ?? 'public'
  const record = CourseRecordSchema.parse({
    id,
    title,
    visibility,
    pieces,
    updatedAt: options?.now ?? new Date().toISOString(),
  })

  const courses = [...(existing?.courses ?? [])]
  const index = courses.findIndex(course => course.id === id)
  if (index === -1) courses.push(record)
  else courses[index] = record

  const next: AccountCourses = { v: 1, courses }
  if (accountCoursesBytes(next, options?.occupiedBytes ?? 0) > ACCOUNT_METADATA_LIMIT) {
    throw new Error('This course does not fit on the Syntax account.')
  }
  return next
}

/**
 * Attach a course onto one account id and store that record.
 * Connect calls this once it knows who is signed in.
 */
export function saveCourseOnAccount(
  accountId: string,
  input: AttachCourseInput,
  options?: { now?: string; occupiedBytes?: number },
): AccountCourses {
  if (!accountId.trim()) {
    throw new Error('Sign in to attach this course to your Syntax account.')
  }
  const next = attachCourse(readStoredAccountCourses(accountId), input, options)
  writeStoredAccountCourses(accountId, next)
  return next
}

/** Read the account course record and keep the newer copy of each course. */
export function applyRemoteAccountCourses(
  accountId: string,
  unsafeMetadata: Record<string, unknown> | null | undefined,
): AccountCourses | null {
  const merged = mergeAccountCourses(
    readStoredAccountCourses(accountId),
    extractRemoteAccountCourses(unsafeMetadata),
  )
  if (merged) writeStoredAccountCourses(accountId, merged)
  return merged
}

/** Newer `updatedAt` wins per course id. One record per id. */
export function mergeAccountCourses(
  local: AccountCourses | null,
  remote: AccountCourses | null,
): AccountCourses | null {
  if (!local?.courses.length && !remote?.courses.length) return null
  const byId = new Map<string, CourseRecord>()
  const order: string[] = []
  const take = (records: AccountCourses | null) => {
    for (const course of records?.courses ?? []) {
      const prev = byId.get(course.id)
      if (!prev) {
        order.push(course.id)
        byId.set(course.id, course)
        continue
      }
      if (course.updatedAt > prev.updatedAt) byId.set(course.id, course)
    }
  }
  take(remote)
  take(local)
  return { v: 1, courses: order.map(id => byId.get(id)!) }
}
