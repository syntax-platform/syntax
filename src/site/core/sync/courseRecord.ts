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
export const ACCOUNT_COURSES_EVENT = 'syntax:account-courses-changed'

export interface FilledPiece {
  id: string
  /**
   * Screen text, when this piece carries it.
   * A lesson the study app already renders is stored as its id alone.
   */
  screen?: string
}

export interface CourseRecord {
  id: string
  title: string
  visibility: 'public' | 'private'
  pieces: FilledPiece[]
  updatedAt: string
}

export interface CourseInput {
  id: string
  title: string
  pieces: FilledPiece[]
  visibility?: 'public' | 'private'
}

interface AccountCourseFile {
  v: 1
  courses: CourseRecord[]
}

function accountCourseKey(accountId: string): string {
  return `syntax.account.courses.v1:${accountId}`
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

export function parseFilledPiece(raw: unknown): FilledPiece | null {
  if (!isRecord(raw)) return null
  if (typeof raw.id !== 'string' || raw.id.length < 1 || raw.id.length > COURSE_ID_MAX) return null
  if (raw.screen === undefined) return { id: raw.id }
  if (typeof raw.screen !== 'string' || raw.screen.length < 1) return null
  return { id: raw.id, screen: raw.screen }
}

export function parseCourseRecord(raw: unknown): CourseRecord | null {
  if (!isRecord(raw)) return null
  if (typeof raw.id !== 'string' || raw.id.length < 1 || raw.id.length > COURSE_ID_MAX) return null
  if (typeof raw.title !== 'string' || raw.title.trim().length < 1 || raw.title.length > TITLE_MAX) {
    return null
  }
  const visibility = raw.visibility === undefined ? 'public' : raw.visibility
  if (visibility !== 'public' && visibility !== 'private') return null
  if (!Array.isArray(raw.pieces) || raw.pieces.length < 1) return null
  const pieces: FilledPiece[] = []
  for (const piece of raw.pieces) {
    const parsed = parseFilledPiece(piece)
    if (!parsed) return null
    pieces.push(parsed)
  }
  const updatedAt = typeof raw.updatedAt === 'string' && raw.updatedAt ? raw.updatedAt : ''
  if (!updatedAt) return null
  return {
    id: raw.id,
    title: raw.title.trim(),
    visibility,
    pieces,
    updatedAt,
  }
}

export function parseCourseRecords(raw: unknown): CourseRecord[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const courses: CourseRecord[] = []
  const seen = new Set<string>()
  for (const item of raw) {
    const course = parseCourseRecord(item)
    if (!course || seen.has(course.id)) continue
    seen.add(course.id)
    courses.push(course)
  }
  return courses.length > 0 ? courses : undefined
}

function readAccountFile(accountId: string): AccountCourseFile {
  try {
    const raw = localStorage.getItem(accountCourseKey(accountId))
    if (!raw) return { v: 1, courses: [] }
    const parsed = JSON.parse(raw) as unknown
    if (!isRecord(parsed) || parsed.v !== 1) return { v: 1, courses: [] }
    return { v: 1, courses: parseCourseRecords(parsed.courses) ?? [] }
  } catch {
    return { v: 1, courses: [] }
  }
}

function writeAccountFile(accountId: string, file: AccountCourseFile): void {
  localStorage.setItem(accountCourseKey(accountId), JSON.stringify(file))
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(ACCOUNT_COURSES_EVENT, { detail: { accountId } }))
  }
}

function requireAccountId(accountId: string): void {
  if (!accountId.trim()) {
    throw new Error('A course needs a Syntax account.')
  }
}

function normalizeCourse(course: CourseInput): CourseRecord {
  const id = course.id.trim()
  const title = course.title.trim()
  if (!id || id.length > COURSE_ID_MAX) {
    throw new Error('A course needs an id.')
  }
  if (!title || title.length > TITLE_MAX) {
    throw new Error('A course needs a title.')
  }
  if (!Array.isArray(course.pieces) || course.pieces.length < 1) {
    throw new Error('A course needs at least one filled piece.')
  }
  const pieces: FilledPiece[] = []
  for (const piece of course.pieces) {
    const parsed = parseFilledPiece(piece)
    if (!parsed) {
      throw new Error('A course piece needs an id, and a blank screen is refused.')
    }
    pieces.push(parsed)
  }
  const visibility = course.visibility ?? 'public'
  if (visibility !== 'public' && visibility !== 'private') {
    throw new Error('A course is public or private.')
  }
  return {
    id,
    title,
    visibility,
    pieces,
    updatedAt: new Date().toISOString(),
  }
}

/** Writes one course onto this account. The same id replaces that one record. */
export function connectCourse(accountId: string, course: CourseInput): CourseRecord {
  requireAccountId(accountId)
  const record = normalizeCourse(course)
  const file = readAccountFile(accountId)
  const courses = file.courses.filter(existing => existing.id !== record.id)
  courses.push(record)
  writeAccountFile(accountId, { v: 1, courses })
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('syntax:cloud-dirty'))
  }
  return record
}

/** Courses on this account, in the order they were written. */
export function loadAccountLibrary(accountId: string): CourseRecord[] {
  if (!accountId.trim()) return []
  return readAccountFile(accountId).courses
}

export function readAccountCourse(accountId: string, courseId: string): CourseRecord | null {
  return loadAccountLibrary(accountId).find(course => course.id === courseId) ?? null
}

/**
 * Applies courses that arrived on this account's synced record.
 * A payload with no courses leaves the account record already on this device.
 */
export function applySyncedAccountCourses(accountId: string, courses: CourseRecord[] | undefined): void {
  requireAccountId(accountId)
  if (!courses || courses.length === 0) return
  const file = readAccountFile(accountId)
  const byId = new Map(file.courses.map(course => [course.id, course]))
  for (const course of courses) {
    byId.set(course.id, course)
  }
  writeAccountFile(accountId, { v: 1, courses: [...byId.values()] })
}

export function clearAccountCourses(): void {
  try {
    const keys: string[] = []
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i)
      if (key?.startsWith('syntax.account.courses.v1:')) keys.push(key)
    }
    for (const key of keys) localStorage.removeItem(key)
  } catch {
    // Ignore storage errors.
  }
}
