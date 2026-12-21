export const PREFS_UPDATED_AT_KEY = 'syntax.prefs.updated-at.v1'

export function readPreferencesUpdatedAt(): number {
  try {
    const raw = localStorage.getItem(PREFS_UPDATED_AT_KEY)
    if (!raw) return 0
    const parsed = Number(raw)
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0
  } catch {
    return 0
  }
}

export function setPreferencesUpdatedAt(at: number): void {
  if (!Number.isFinite(at) || at <= 0) return
  try {
    localStorage.setItem(PREFS_UPDATED_AT_KEY, String(Math.floor(at)))
  } catch {
    // Ignore storage errors.
  }
}

export function touchPreferencesUpdatedAt(at: number = Date.now()): void {
  setPreferencesUpdatedAt(at)
}

export interface CloudCourseProgressEntry {
  completedLessonIds: string[]
  lastOpenedLessonId?: string | null
  lastOpenedAt?: number | null
  finishedAt?: number | null
}

export interface CloudActivityEntry {
  courseId: string
  lessonId: string
  localDay: string
}

export interface CloudPrefsPayload {
  logoClickTarget?: 'home' | 'library'
  showSema?: boolean
  semaShape?: string
  semaTail?: string
  semaExpression?: string
}

/**
 * Compact schema stored inside Clerk `user.unsafeMetadata.syntaxCloudV1`.
 * Strictly kept well under Clerk's 8 KB unsafeMetadata ceiling.
 */
export interface SyntaxCloudPayload {
  v: 1
  updatedAt: string
  theme?: 'system' | 'light' | 'dark'
  soundOn?: boolean
  prefs?: CloudPrefsPayload
  progress?: Record<string, CloudCourseProgressEntry>
  activity?: CloudActivityEntry[]
  /**
   * The ids of Syntax's own courses in this account's Library. Courses made on the course server are
   * listed there instead. Absent on accounts saved before the Library was kept on the account.
   */
  library?: string[]
}

/** More than Syntax will ship for a long time, and still well inside the account's room. */
export const LIBRARY_LIMIT = 100

const DAY_KEY_RE = /^\d{4}-\d{2}-\d{2}$/

function parsePrefs(raw: unknown): CloudPrefsPayload | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const rec = raw as Record<string, unknown>
  const out: CloudPrefsPayload = {}
  if (rec.logoClickTarget === 'home' || rec.logoClickTarget === 'library') {
    out.logoClickTarget = rec.logoClickTarget
  }
  if (typeof rec.showSema === 'boolean') {
    out.showSema = rec.showSema
  }
  if (typeof rec.semaShape === 'string' && rec.semaShape.length > 0 && rec.semaShape.length <= 32) {
    out.semaShape = rec.semaShape
  }
  if (typeof rec.semaTail === 'string' && rec.semaTail.length > 0 && rec.semaTail.length <= 32) {
    out.semaTail = rec.semaTail
  }
  if (
    typeof rec.semaExpression === 'string' &&
    rec.semaExpression.length > 0 &&
    rec.semaExpression.length <= 32
  ) {
    out.semaExpression = rec.semaExpression
  }
  return Object.keys(out).length > 0 ? out : undefined
}

function parseProgress(raw: unknown): Record<string, CloudCourseProgressEntry> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const out: Record<string, CloudCourseProgressEntry> = Object.create(null)
  for (const [courseId, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!courseId || courseId.length > 64 || !val || typeof val !== 'object' || Array.isArray(val)) {
      continue
    }
    const rec = val as Record<string, unknown>
    const completedLessonIds = Array.isArray(rec.completedLessonIds)
      ? Array.from(
          new Set(
            rec.completedLessonIds.filter(
              (id): id is string => typeof id === 'string' && id.length > 0 && id.length <= 64,
            ),
          ),
        )
      : []
    const lastOpenedLessonId =
      typeof rec.lastOpenedLessonId === 'string' && rec.lastOpenedLessonId.length <= 64
        ? rec.lastOpenedLessonId
        : null
    const lastOpenedAt =
      typeof rec.lastOpenedAt === 'number' && Number.isFinite(rec.lastOpenedAt)
        ? rec.lastOpenedAt
        : null
    const finishedAt =
      typeof rec.finishedAt === 'number' && Number.isFinite(rec.finishedAt)
        ? rec.finishedAt
        : null
    out[courseId] = {
      completedLessonIds,
      lastOpenedLessonId,
      lastOpenedAt,
      finishedAt,
    }
  }
  return Object.keys(out).length > 0 ? out : undefined
}

function parseActivity(raw: unknown): CloudActivityEntry[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const out: CloudActivityEntry[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue
    const rec = item as Record<string, unknown>
    if (
      typeof rec.courseId === 'string' &&
      rec.courseId.length > 0 &&
      rec.courseId.length <= 64 &&
      typeof rec.lessonId === 'string' &&
      rec.lessonId.length > 0 &&
      rec.lessonId.length <= 64 &&
      typeof rec.localDay === 'string' &&
      DAY_KEY_RE.test(rec.localDay)
    ) {
      out.push({
        courseId: rec.courseId,
        lessonId: rec.lessonId,
        localDay: rec.localDay,
      })
    }
    if (out.length >= 120) break
  }
  return out.length > 0 ? out : undefined
}

function parseLibrary(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const ids = raw.filter((id): id is string => typeof id === 'string' && id.length > 0 && id.length <= 64)
  return [...new Set(ids)].slice(0, LIBRARY_LIMIT)
}

export function parseSyntaxCloudPayload(raw: unknown): SyntaxCloudPayload | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const rec = raw as Record<string, unknown>
  if (rec.v !== 1 || typeof rec.updatedAt !== 'string' || !rec.updatedAt) return null

  const theme =
    rec.theme === 'system' || rec.theme === 'light' || rec.theme === 'dark' ? rec.theme : undefined
  const soundOn = typeof rec.soundOn === 'boolean' ? rec.soundOn : undefined
  const prefs = parsePrefs(rec.prefs)
  const progress = parseProgress(rec.progress)
  const activity = parseActivity(rec.activity)
  const library = parseLibrary(rec.library)

  return {
    v: 1,
    updatedAt: rec.updatedAt,
    ...(theme !== undefined ? { theme } : {}),
    ...(soundOn !== undefined ? { soundOn } : {}),
    ...(prefs ? { prefs } : {}),
    ...(progress ? { progress } : {}),
    ...(activity ? { activity } : {}),
    ...(library ? { library } : {}),
  }
}

export function extractRemoteCloudPayload(
  unsafeMetadata: Record<string, unknown> | null | undefined,
): SyntaxCloudPayload | null {
  if (!unsafeMetadata || typeof unsafeMetadata !== 'object') return null
  return parseSyntaxCloudPayload(unsafeMetadata.syntaxCloudV1)
}

/** Fingerprint ignoring `updatedAt` so identical snapshots do not spam Clerk API writes. */
export function fingerprintCloudPayload(payload: SyntaxCloudPayload): string {
  const { updatedAt: _ignored, ...rest } = payload
  return JSON.stringify(rest)
}
