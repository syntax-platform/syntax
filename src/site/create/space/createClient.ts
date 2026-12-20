// One typed client for Create once connected: listing, reading, renaming, editing words, publishing,
// unpublishing, removing with undo, and reading a maker's public profile from the real course server
// (plan/blueprints/create-data.md). Dev presets in sessionStorage exist only for States.
import type { CourseDoc } from '@syntax-platform/course'
import { getSiteAccount } from '../../account'
import { openAccountLiveRoom, type LiveRoom } from '../../ai/liveRoom'
import { inDevHome } from '../../core/dev/devHome'
import { logInfo, logWarn } from '../../core/log'
import { callAction, callServer, serverUrl } from '../../core/server'
import { installSiteExtension, readInstalledExtensions, removeSiteExtension } from '../../courses/deviceStore'
import { realCourses } from '../../courses/realCourses'
import { coverOfDoc } from '../../courses/fromDoc'
import { syncCoursesWithServer } from '../../courses/serverCourses'
import type { Activity, AiConnection, AiJob, ProblemKind, Result } from '../../ai/types'
import { draftStore } from '../drafts'

export const DEV_CREATE_PRESET_KEY = 'syntax.dev.create.preset.v1'
export const DEV_CREATE_COURSES_KEY = 'syntax.dev.create.courses.v1'

export interface MakerInfo {
  id: string
  name: string
  official: boolean
}

/** The picture a course wears in Create and on a profile: the one its document names, as in the Library. */
export function coverOfMade({ id, name, doc, colour, picture }: MadeCourse) {
  return coverOfDoc({ id, name, colour: (doc?.colour ?? colour ?? undefined) as CourseDoc['colour'], picture: doc?.picture ?? picture ?? undefined })
}

export interface MadeCourse {
  id: string
  serverId?: string
  draftId?: string
  name: string
  description: string | null
  subject: string | null
  /** The colour and picture its document names, for a course listed without its document. */
  colour?: string | null
  picture?: string | null
  lessons: number
  version: number
  updatedAt: number
  listed: boolean
  publishedVersion: number | null
  maker: MakerInfo | null
  doc?: CourseDoc
  aiName?: string
}

export interface PublishOutcome {
  courseId: string
  listed: boolean
  publishedVersion: number
  makerName: string
  profilePath: string
}

export interface MakerProfileData {
  maker: MakerInfo
  courses: MadeCourse[]
}

export type DevCreatePreset =
  | 'none'
  | 'connecting'
  | 'connected-empty'
  | 'connected-quiet'
  | 'working'
  | 'stopped'
  | 'offline'
  | 'disconnected'
  | 'signed-out'
  | 'two-ais'
  | 'many-courses'

const listeners = new Set<() => void>()
let accountRoom: LiveRoom | null = null

function emit() {
  for (const listener of listeners) listener()
}

function startAccountRoomIfNeeded() {
  if (accountRoom || readDevCreatePreset() || !serverUrl() || !getSiteAccount()) return
  if (typeof WebSocket === 'undefined') return
  accountRoom = openAccountLiveRoom({
    message: message => {
      if (message.type === 'course' || message.type === 'run' || message.type === 'connection_revoked') {
        emit()
      }
    },
  })
}

export function subscribeMadeCourses(listener: () => void): () => void {
  listeners.add(listener)
  if (listeners.size === 1) startAccountRoomIfNeeded()
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0 && accountRoom) {
      accountRoom.close()
      accountRoom = null
    }
  }
}

/** States' pretend Create. Only Dev's own home has one: Beta, the public site and a real account never do. */
export function readDevCreatePreset(): DevCreatePreset | null {
  if (!inDevHome()) return null
  try {
    const raw = sessionStorage.getItem(DEV_CREATE_PRESET_KEY)
    return raw ? (raw as DevCreatePreset) : null
  } catch {
    return null
  }
}

export function setDevCreatePreset(preset: DevCreatePreset | null): void {
  try {
    if (preset === null) {
      sessionStorage.removeItem(DEV_CREATE_PRESET_KEY)
      sessionStorage.removeItem(DEV_CREATE_COURSES_KEY)
    } else {
      sessionStorage.setItem(DEV_CREATE_PRESET_KEY, preset)
      sessionStorage.removeItem(DEV_CREATE_COURSES_KEY)
    }
  } catch {
    // Ignore storage errors in restricted contexts.
  }
  emit()
}

function nowMinus(ms: number): number {
  return Date.now() - ms
}

const HOUR = 3_600_000
const DAY = 24 * HOUR

/** Builds real CourseDoc-backed courses from Syntax's own courses for dev presets. */
function seedDevCourses(preset: DevCreatePreset): MadeCourse[] {
  if (preset === 'none' || preset === 'connecting' || preset === 'connected-empty' || preset === 'signed-out') {
    return []
  }
  const account = getSiteAccount()
  const maker: MakerInfo = {
    id: account?.uid ?? 'dev-account',
    name: account?.displayName || 'Dev Account',
    official: false,
  }
  const available = [...realCourses().values()]
  if (available.length === 0) return []

  if (preset === 'many-courses') {
    const list: MadeCourse[] = []
    for (let i = 0; i < 40; i += 1) {
      const base = available[i % available.length]!
      const isLong = i === 0
      const name = isLong
        ? 'An Exceptionally Thorough Introduction to Modular Clocks, Wave Harmonics, and Repeating Patterns in Everyday Science'
        : `${base.name} ${i >= available.length ? `Part ${Math.floor(i / available.length) + 1}` : ''}`.trim()
      const id = `dev-made-${i + 1}`
      list.push({
        id,
        serverId: id,
        name,
        description: base.description ?? null,
        subject: base.subject ?? null,
        lessons: base.lessons.length,
        version: 3 + (i % 5),
        updatedAt: nowMinus((i + 1) * HOUR * 3),
        listed: i % 3 === 0,
        publishedVersion: i % 3 === 0 ? 1 : null,
        maker,
        doc: { ...base, id, name },
        aiName: i % 2 === 0 ? 'Claude' : 'ChatGPT',
      })
    }
    return list
  }

  const picked = available.slice(0, 4)
  return picked.map((doc, index) => {
    const id = `dev-made-${doc.id}`
    const listed = index === 0
    return {
      id,
      serverId: id,
      name: doc.name,
      description: doc.description ?? null,
      subject: doc.subject ?? null,
      lessons: doc.lessons.length,
      version: 4 - index,
      updatedAt: nowMinus(index === 0 ? 25 * 60_000 : index === 1 ? DAY : index * 3 * DAY),
      listed,
      publishedVersion: listed ? 1 : null,
      maker,
      doc: { ...doc, id },
      aiName: preset === 'two-ais' && index % 2 === 1 ? 'ChatGPT' : 'Claude',
    }
  })
}

function readDevCourseList(): MadeCourse[] {
  const preset = readDevCreatePreset()
  try {
    const raw = sessionStorage.getItem(DEV_CREATE_COURSES_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as MadeCourse[]
      if (Array.isArray(parsed)) return parsed
    }
  } catch {
    // Fall through to seed.
  }
  const seeded = preset ? seedDevCourses(preset) : []
  if (preset) {
    try {
      sessionStorage.setItem(DEV_CREATE_COURSES_KEY, JSON.stringify(seeded))
    } catch {
      // Ignore quota errors for 40 courses; keep in memory via return value.
    }
  }
  return seeded
}

let devCoursesMemory: MadeCourse[] | null = null

function getDevCourses(): MadeCourse[] {
  if (devCoursesMemory !== null) return devCoursesMemory
  const list = readDevCourseList()
  devCoursesMemory = list
  return list
}

function writeDevCourses(next: MadeCourse[]): void {
  devCoursesMemory = next
  try {
    // Store without full doc if too large for sessionStorage.
    sessionStorage.setItem(DEV_CREATE_COURSES_KEY, JSON.stringify(next))
  } catch {
    // Kept in memory for the session.
  }
  emit()
}

export function resetDevCreateMemory(): void {
  devCoursesMemory = null
}

/** The AI that a Create state in States pretends is connected. */
export function readDevAiOverride(): {
  connections:
    | { status: 'loading' }
    | { status: 'ready'; list: AiConnection[] }
    | { status: 'problem'; why: ProblemKind; say: string }
  activity: Activity
  connecting?: boolean
  disconnected?: boolean
} | null {
  const preset = readDevCreatePreset()
  if (!preset) return null

  const claude: AiConnection = {
    id: 'conn-claude',
    name: 'Claude',
    allowedAt: nowMinus(8 * DAY),
    lastUsedAt: nowMinus(18 * 60_000),
  }
  const chatgpt: AiConnection = {
    id: 'conn-chatgpt',
    name: 'ChatGPT',
    allowedAt: nowMinus(2 * DAY),
    lastUsedAt: nowMinus(5 * HOUR),
  }

  const courses = getDevCourses()
  const first = courses[0]
  const second = courses[1]
  const firstId = first?.id ?? 'dev-made-1'
  const firstName = first?.name ?? 'Modular Clocks'
  const secondId = second?.id ?? 'dev-made-2'
  const secondName = second?.name ?? 'Orbits and Gravity'

  const doneJobs: AiJob[] = first
    ? [
        {
          id: 'run-1',
          aiName: 'Claude',
          state: 'done',
          line: null,
          startedAt: nowMinus(35 * 60_000),
          lastAt: nowMinus(25 * 60_000),
          canUndo: true,
          undone: false,
          steps: [
            {
              id: 's1',
              words: `Made ${firstName}`,
              place: { courseId: firstId, courseName: firstName },
              at: nowMinus(25 * 60_000),
              madeCourse: true,
            },
          ],
        },
        ...(second
          ? [
              {
                id: 'run-2',
                aiName: preset === 'two-ais' ? 'ChatGPT' : 'Claude',
                state: 'done' as const,
                line: null,
                startedAt: nowMinus(DAY + HOUR),
                lastAt: nowMinus(DAY),
                canUndo: true,
                undone: false,
                steps: [
                  {
                    id: 's2',
                    words: `Added a lesson to ${secondName}`,
                    place: { courseId: secondId, courseName: secondName },
                    at: nowMinus(DAY),
                    madeCourse: false,
                  },
                ],
              },
            ]
          : []),
      ]
    : []

  if (preset === 'none') {
    return { connections: { status: 'ready', list: [] }, activity: { jobs: [], people: {}, live: true } }
  }
  if (preset === 'connecting') {
    return { connections: { status: 'loading' }, activity: { jobs: [], people: {}, live: true }, connecting: true }
  }
  if (preset === 'signed-out') {
    return {
      connections: { status: 'problem', why: 'signed-out', say: 'Sign in to connect an AI.' },
      activity: { jobs: [], people: {}, live: false },
    }
  }
  if (preset === 'offline') {
    return {
      connections: { status: 'problem', why: 'offline', say: "You're offline. Reconnect to see your AI." },
      activity: { jobs: doneJobs, people: {}, live: false },
    }
  }
  if (preset === 'disconnected') {
    return {
      connections: { status: 'ready', list: [] },
      activity: { jobs: doneJobs, people: {}, live: true },
      disconnected: true,
    }
  }
  if (preset === 'connected-empty') {
    return {
      connections: { status: 'ready', list: [{ ...claude, lastUsedAt: null }] },
      activity: { jobs: [], people: {}, live: true },
    }
  }
  if (preset === 'working') {
    const workingJob: AiJob = {
      id: 'run-live',
      aiName: 'Claude',
      state: 'working',
      line: 'Adding a practice question to Lesson 2',
      startedAt: nowMinus(2 * 60_000),
      lastAt: nowMinus(10_000),
      canUndo: true,
      undone: false,
      steps: [
        {
          id: 's-live-1',
          words: `Added a question to ${firstName}`,
          place: { courseId: firstId, courseName: firstName },
          at: nowMinus(10_000),
          madeCourse: false,
        },
      ],
    }
    return {
      connections: { status: 'ready', list: [claude] },
      activity: { jobs: [workingJob, ...doneJobs], people: {}, live: true },
    }
  }
  if (preset === 'stopped') {
    const stoppedJob: AiJob = {
      id: 'run-stopped',
      aiName: 'Claude',
      state: 'stopped',
      line: null,
      startedAt: nowMinus(12 * 60_000),
      lastAt: nowMinus(9 * 60_000),
      canUndo: true,
      undone: false,
      steps: [
        {
          id: 's-stop-1',
          words: `Started editing ${firstName}`,
          place: { courseId: firstId, courseName: firstName },
          at: nowMinus(9 * 60_000),
          madeCourse: false,
        },
      ],
    }
    return {
      connections: { status: 'ready', list: [claude] },
      activity: { jobs: [stoppedJob, ...doneJobs], people: {}, live: true },
    }
  }
  if (preset === 'two-ais') {
    return {
      connections: { status: 'ready', list: [claude, chatgpt] },
      activity: { jobs: doneJobs, people: {}, live: true },
    }
  }
  return {
    connections: { status: 'ready', list: [claude] },
    activity: { jobs: doneJobs, people: {}, live: true },
  }
}

/** Lists courses the signed-in person made (server courses + any local drafts kept on this device). */
export async function listMadeCourses(): Promise<Result<MadeCourse[]>> {
  const preset = readDevCreatePreset()
  if (preset) {
    if (preset === 'signed-out') return { ok: false, why: 'signed-out', say: 'Sign in to see your courses.' }
    if (preset === 'offline') return { ok: true, value: getDevCourses() }
    return { ok: true, value: getDevCourses() }
  }

  const drafts = draftStore.list().map<MadeCourse>(draft => ({
    id: draft.libraryId ?? draft.id,
    draftId: draft.id,
    name: draft.course?.name.trim() || draft.ask.words.trim() || 'Untitled Course',
    description: draft.course?.description ?? null,
    subject: draft.course?.subject ?? null,
    lessons: draft.course?.lessons.length ?? 0,
    version: 1,
    updatedAt: draft.changedAt,
    listed: false,
    publishedVersion: null,
    maker: null,
    doc: draft.course,
    aiName: draft.ai === 'claude' ? 'Claude' : draft.ai === 'gemini' ? 'Gemini' : 'ChatGPT',
  }))

  if (!serverUrl() || !getSiteAccount()) {
    return { ok: true, value: drafts }
  }

  const reply = await callAction('list_courses', {})
  if (!reply.ok) {
    if (drafts.length > 0) return { ok: true, value: drafts }
    return { ok: false, why: reply.why, say: reply.say }
  }

  const serverItems: MadeCourse[] = reply.value.courses.map(item => {
    const localCopy = readInstalledExtensions().find(ext => ext.serverId === item.id)
    const listed = item.status === 'published' || item.listed
    return {
      id: item.id,
      serverId: item.id,
      name: item.name,
      description: item.description,
      subject: localCopy?.doc?.subject ?? null,
      colour: item.colour,
      picture: item.picture,
      lessons: item.lessons,
      version: item.version,
      updatedAt: item.updatedAt,
      listed,
      publishedVersion: item.publishedVersion,
      maker: item.maker ?? null,
      doc: localCopy?.doc,
      aiName: item.lastAi ?? undefined,
    }
  })

  // Include local drafts that are not already represented on the server.
  const seen = new Set(serverItems.map(item => item.id))
  const merged = [...serverItems, ...drafts.filter(d => !seen.has(d.id))]
  merged.sort((a, b) => b.updatedAt - a.updatedAt)
  return { ok: true, value: merged }
}

/** Reads the full CourseDoc for a made course so its pages can be drawn really and edited. */
export async function readMadeCourseDoc(course: MadeCourse): Promise<Result<CourseDoc>> {
  if (course.doc) return { ok: true, value: course.doc }
  const preset = readDevCreatePreset()
  if (preset) {
    const found = getDevCourses().find(item => item.id === course.id)
    if (found?.doc) return { ok: true, value: found.doc }
    return { ok: false, why: 'failed', say: 'This course could not be opened.' }
  }
  if (course.serverId) {
    const reply = await callAction('read_course', { courseId: course.serverId })
    if (!reply.ok) return { ok: false, why: reply.why, say: reply.say }
    return { ok: true, value: reply.value.course as unknown as CourseDoc }
  }
  return { ok: false, why: 'failed', say: 'This course has no pages yet.' }
}

/** Renames a course. Uses `edit_course` (`course.rename`) on the server. */
export async function renameMadeCourse(course: MadeCourse, nextName: string): Promise<Result<MadeCourse>> {
  const name = nextName.trim()
  if (!name) return { ok: false, why: 'failed', say: 'Enter a course name.' }

  if (readDevCreatePreset()) {
    const list = getDevCourses()
    const updated = list.map(item =>
      item.id === course.id
        ? { ...item, name, updatedAt: Date.now(), doc: item.doc ? { ...item.doc, name } : undefined }
        : item,
    )
    writeDevCourses(updated)
    const found = updated.find(item => item.id === course.id)!
    logInfo('create', 'create.course_renamed', `Renamed course to "${name}".`, { id: course.id })
    return { ok: true, value: found }
  }

  if (course.serverId) {
    const reply = await callAction('edit_course', {
      courseId: course.serverId,
      baseVersion: course.version,
      ops: [{ op: 'course.rename', args: { name } }],
      summary: `Renamed to ${name}`,
    })
    if (!reply.ok) return { ok: false, why: reply.why, say: reply.say }
    void syncCoursesWithServer()
    emit()
    return {
      ok: true,
      value: { ...course, name, version: reply.value.version, updatedAt: Date.now(), doc: course.doc ? { ...course.doc, name } : undefined },
    }
  }

  if (course.draftId) {
    const draft = draftStore.get(course.draftId)
    if (draft?.course) {
      const nextDoc = { ...draft.course, name }
      const saved = draftStore.save({ ...draft, course: nextDoc, changedAt: Date.now() })
      if (!saved.ok) return { ok: false, why: 'failed', say: saved.say }
      emit()
      return { ok: true, value: { ...course, name, updatedAt: Date.now(), doc: nextDoc } }
    }
  }
  return { ok: false, why: 'failed', say: 'This course could not be renamed.' }
}

/** Saves edited page words directly to the course. */
export async function saveCourseWords(course: MadeCourse, nextDoc: CourseDoc): Promise<Result<MadeCourse>> {
  if (readDevCreatePreset()) {
    const list = getDevCourses()
    const updated = list.map(item =>
      item.id === course.id ? { ...item, name: nextDoc.name, updatedAt: Date.now(), doc: nextDoc } : item,
    )
    writeDevCourses(updated)
    return { ok: true, value: updated.find(item => item.id === course.id)! }
  }

  if (course.serverId) {
    const reply = await callAction('edit_course', {
      courseId: course.serverId,
      baseVersion: course.version,
      ops: [{ op: 'course.replace', args: { course: nextDoc } }],
      summary: 'Edited words in Syntax Create',
    })
    if (!reply.ok) return { ok: false, why: reply.why, say: reply.say }
    void syncCoursesWithServer()
    emit()
    return { ok: true, value: { ...course, version: reply.value.version, updatedAt: Date.now(), doc: nextDoc } }
  }

  if (course.draftId) {
    const draft = draftStore.get(course.draftId)
    if (draft) {
      const saved = draftStore.save({ ...draft, course: nextDoc, changedAt: Date.now() })
      if (!saved.ok) return { ok: false, why: 'failed', say: saved.say }
      emit()
      return { ok: true, value: { ...course, updatedAt: Date.now(), doc: nextDoc } }
    }
  }
  return { ok: false, why: 'failed', say: 'Changes could not be saved.' }
}

/** Publishes a course as the signed-in person (N81: only a person can publish). */
export async function publishMadeCourse(course: MadeCourse): Promise<Result<PublishOutcome>> {
  const account = getSiteAccount()
  if (!account) return { ok: false, why: 'signed-out', say: 'Sign in to publish a course.' }
  const makerName = account.displayName || 'Your Profile'

  if (readDevCreatePreset()) {
    const list = getDevCourses()
    const nextVersion = (course.publishedVersion ?? 0) + 1
    const updated: MadeCourse[] = list.map(item =>
      item.id === course.id
        ? { ...item, listed: true, publishedVersion: nextVersion, updatedAt: Date.now(), maker: { id: account.uid ?? 'dev-account', name: makerName, official: false } }
        : item,
    )
    writeDevCourses(updated)
    logInfo('create', 'create.course_published', `Published "${course.name}" on ${makerName}'s profile.`, { id: course.id })
    return {
      ok: true,
      value: {
        courseId: course.id,
        listed: true,
        publishedVersion: nextVersion,
        makerName,
        profilePath: '/profile',
      },
    }
  }

  if (!course.serverId) {
    return { ok: false, why: 'failed', say: 'Save this course to your account before publishing.' }
  }

  // Ensure the account has a maker name set from the account before publishing.
  await callServer('PUT', '/api/maker', { displayName: makerName })
  const reply = await callServer<{ number: number; version: number }>('POST', `/api/courses/${encodeURIComponent(course.serverId)}/publish`, { note: '' })
  if (!reply.ok) {
    logWarn('create', 'create.publish_failed', reply.say, { id: course.id })
    return { ok: false, why: reply.why, say: reply.say }
  }
  void syncCoursesWithServer()
  emit()
  logInfo('create', 'create.course_published', `Published "${course.name}" on ${makerName}'s profile.`, { id: course.id })
  return {
    ok: true,
    value: {
      courseId: course.id,
      listed: true,
      publishedVersion: reply.value.number,
      makerName,
      profilePath: '/profile',
    },
  }
}

/** Unpublishes a course via POST /api/courses/:id/unpublish, returning it to Only You. */
export async function unpublishMadeCourse(course: MadeCourse): Promise<Result<MadeCourse>> {
  if (readDevCreatePreset()) {
    const list = getDevCourses()
    const updated = list.map(item =>
      item.id === course.id ? { ...item, listed: false, updatedAt: Date.now() } : item,
    )
    writeDevCourses(updated)
    logInfo('create', 'create.course_unpublished', `Unpublished "${course.name}".`, { id: course.id })
    return { ok: true, value: updated.find(item => item.id === course.id)! }
  }

  if (course.serverId) {
    const reply = await callServer<{ ok: true }>('POST', `/api/courses/${encodeURIComponent(course.serverId)}/unpublish`)
    if (!reply.ok) {
      logWarn('create', 'create.unpublish_failed', reply.say, { id: course.id })
      return { ok: false, why: reply.why, say: reply.say }
    }
    void syncCoursesWithServer()
    emit()
    logInfo('create', 'create.course_unpublished', `Unpublished "${course.name}".`, { id: course.id })
    return { ok: true, value: { ...course, listed: false, updatedAt: Date.now() } }
  }

  return { ok: false, why: 'failed', say: 'This course is not published.' }
}

/** Soft-removes a course via DELETE /api/courses/:id, reversible via POST /api/courses/:id/restore. */
export async function removeMadeCourse(course: MadeCourse): Promise<Result<{ undo: () => Promise<Result<null>> }>> {
  if (readDevCreatePreset()) {
    const before = getDevCourses()
    writeDevCourses(before.filter(item => item.id !== course.id))
    logInfo('create', 'create.course_removed', `Removed "${course.name}".`, { id: course.id })
    return {
      ok: true,
      value: {
        async undo() {
          writeDevCourses(before)
          logInfo('create', 'create.course_restored', `Restored "${course.name}".`, { id: course.id })
          return { ok: true, value: null }
        },
      },
    }
  }

  if (course.draftId && !course.serverId) {
    const handle = draftStore.remove(course.draftId)
    emit()
    return {
      ok: true,
      value: {
        async undo() {
          handle.undo()
          emit()
          return { ok: true, value: null }
        },
      },
    }
  }

  if (course.serverId) {
    const reply = await callServer<{ ok: true }>('DELETE', `/api/courses/${encodeURIComponent(course.serverId)}`)
    if (!reply.ok) {
      logWarn('create', 'create.remove_failed', reply.say, { id: course.id })
      return { ok: false, why: reply.why, say: reply.say }
    }
    const localCopy = readInstalledExtensions().find(ext => ext.serverId === course.serverId)
    if (localCopy) removeSiteExtension(localCopy.id)
    emit()
    logInfo('create', 'create.course_removed', `Removed "${course.name}".`, { id: course.id })
    return {
      ok: true,
      value: {
        async undo() {
          const restored = await callServer<{ id: string }>('POST', `/api/courses/${encodeURIComponent(course.serverId!)}/restore`)
          if (!restored.ok) return { ok: false, why: restored.why, say: restored.say }
          void syncCoursesWithServer()
          emit()
          logInfo('create', 'create.course_restored', `Restored "${course.name}".`, { id: course.id })
          return { ok: true, value: null }
        },
      },
    }
  }

  return { ok: false, why: 'failed', say: 'This course could not be removed.' }
}

/** Ensures a made course is installed on this device so pressing Open launches it immediately in Syntax. */
export async function ensureCourseOpenable(course: MadeCourse): Promise<Result<string>> {
  const existing = readInstalledExtensions().find(ext => ext.id === course.id || (course.serverId && ext.serverId === course.serverId))
  if (existing) return { ok: true, value: existing.id }

  const loaded = await readMadeCourseDoc(course)
  if (!loaded.ok) return loaded
  const doc = loaded.value
  const saved = installSiteExtension({
    id: doc.id,
    kind: 'course',
    name: course.name,
    subject: doc.subject ?? null,
    author: course.maker?.name ?? getSiteAccount()?.displayName ?? 'You',
    quietLine: doc.description?.trim() || 'A course you made.',
    cover: coverOfDoc(doc),
    doc: { ...doc, name: course.name },
    source: 'device',
    serverId: course.serverId,
    serverVersion: course.version,
    maker: course.maker,
  })
  if (!saved.ok) return { ok: false, why: 'failed', say: 'This device is full, so the course could not be opened.' }
  return { ok: true, value: saved.record.id }
}

interface PublicMakerReply {
  maker: MakerInfo
  courses: Array<{
    id: string
    name: string
    description: string | null
    lessons: number
    picture?: string | null
    colour?: string | null
    subject: string | null
    number: number
    publishedAt: number
  }>
}

/** Lists published courses for a maker's profile via GET /api/makers/:makerId (public) or own courses. */
export async function listMakerPublishedCourses(userId: string): Promise<Result<MakerProfileData>> {
  const account = getSiteAccount()
  const isOwn = Boolean(account && (userId === account.uid || userId === 'me'))

  if (readDevCreatePreset()) {
    const courses = getDevCourses().filter(item => item.listed)
    const maker: MakerInfo = isOwn
      ? { id: account?.uid ?? 'dev-account', name: account?.displayName || 'Dev Account', official: false }
      : { id: userId, name: userId === 'empty-maker' ? 'Alex Rivera' : 'Samira Patel', official: false }
    return {
      ok: true,
      value: {
        maker,
        courses: userId === 'empty-maker' ? [] : courses,
      },
    }
  }

  if (isOwn) {
    const [mine, makerReply] = await Promise.all([
      listMadeCourses(),
      serverUrl() ? callServer<{ id: string; displayName: string | null; official: boolean }>('GET', '/api/maker') : Promise.resolve(null),
    ])
    if (!mine.ok) return mine
    const maker: MakerInfo =
      makerReply && makerReply.ok
        ? { id: makerReply.value.id, name: makerReply.value.displayName || account!.displayName || 'You', official: makerReply.value.official }
        : { id: account!.uid ?? 'me', name: account!.displayName || 'You', official: false }
    return {
      ok: true,
      value: {
        maker,
        courses: mine.value.filter(item => item.listed),
      },
    }
  }

  const base = serverUrl()
  if (base) {
    try {
      const response = await fetch(`${base}/api/makers/${encodeURIComponent(userId)}`, {
        signal: AbortSignal.timeout(10_000),
      })
      const data = (await response.json().catch(() => null)) as PublicMakerReply | { error?: string } | null
      if (response.ok && data && 'maker' in data) {
        return {
          ok: true,
          value: {
            maker: data.maker,
            courses: data.courses.map(item => ({
              id: item.id,
              serverId: item.id,
              name: item.name,
              description: item.description,
              subject: item.subject,
              colour: item.colour,
              picture: item.picture,
              lessons: item.lessons,
              version: item.number,
              updatedAt: item.publishedAt,
              listed: true,
              publishedVersion: item.number,
              maker: data.maker,
            })),
          },
        }
      }
      const say = data && 'error' in data && typeof data.error === 'string' ? data.error : 'That maker profile could not be found.'
      return { ok: false, why: 'failed', say }
    } catch {
      return { ok: false, why: 'offline', say: 'Could not reach Syntax. Check your connection and try again.' }
    }
  }

  return { ok: false, why: 'not-set-up', say: 'Maker profiles are not switched on yet.' }
}
