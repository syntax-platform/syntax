// One typed client for Create once connected: listing, reading, renaming, editing words, publishing,
// unpublishing, removing with undo, and reading a maker's public profile from Syntax's course server.
import { besideCourse, withLevel, type CourseDoc, type LessonOrder } from '@syntax-platform/course'
import { getSiteAccount } from '../../account'
import { openAccountLiveRoom, type LiveRoom } from '../../ai/liveRoom'
import type { Activity, AiConnection, ProblemKind, Result } from '../../ai/types'
import { logInfo, logWarn } from '../../core/log'
import { callAction, callServer, serverUrl } from '../../core/server'
import { saveCourse, readSavedCourses, removeCourse } from '../../courses/saved'
import { coverOfDoc } from '../../courses/fromDoc'
import { syncCoursesWithServer } from '../../courses/account'
import { draftStore } from '../drafts'

export interface MakerInfo {
  id: string
  name: string
  official: boolean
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

/** Optional Dev-only bridge registered by core/dev/devCreatePresets.ts when VITE_SYNTAX_DEV_HOME === '1'. */
export interface CreateDevBridge {
  active(): string | null
  aiOverride(): {
    connections:
      | { status: 'loading' }
      | { status: 'ready'; list: AiConnection[] }
      | { status: 'problem'; why: ProblemKind; say: string }
    activity: Activity
    connecting?: boolean
    disconnected?: boolean
  } | null
  listCourses(): Result<MadeCourse[]>
  readDoc(course: MadeCourse): Result<CourseDoc>
  rename(course: MadeCourse, name: string): Result<MadeCourse>
  saveWords(course: MadeCourse, doc: CourseDoc): Result<MadeCourse>
  publish(course: MadeCourse): Result<PublishOutcome>
  unpublish(course: MadeCourse): Result<MadeCourse>
  remove(course: MadeCourse): Result<{ undo: () => Promise<Result<null>> }>
  makerPublished(userId: string): Result<MakerProfileData>
}

let devBridge: CreateDevBridge | null = null
const listeners = new Set<() => void>()
let accountRoom: LiveRoom | null = null

function emit() {
  for (const listener of listeners) listener()
}

export function registerCreateDevBridge(bridge: CreateDevBridge | null): void {
  devBridge = bridge
  emit()
}

export function readDevCreatePreset(): string | null {
  return devBridge?.active() ?? null
}

export function readDevAiOverride() {
  return devBridge?.aiOverride() ?? null
}

/** The picture a course wears in Create and on a profile: the one its document names, as in the Library. */
export function coverOfMade({ id, name, doc, colour, picture }: MadeCourse) {
  return coverOfDoc({
    // The Library picks a picture from the document's own id, which is not the server's.
    id: doc?.id ?? id,
    name,
    colour: (doc?.colour ?? colour ?? undefined) as CourseDoc['colour'],
    picture: doc?.picture ?? picture ?? undefined,
  })
}

function startAccountRoomIfNeeded() {
  if (accountRoom || devBridge?.active() || !serverUrl() || !getSiteAccount()) return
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

let listed: { account: string; courses: MadeCourse[] } | null = null

/** The list as it last was in this visit, to stand there while it is asked for again. */
export const lastMadeCourses = (): MadeCourse[] | null => (listed && !devBridge?.active() && listed.account === getSiteAccount()?.uid ? listed.courses : null)

/** Lists courses the signed-in person made (server courses + any local drafts kept on this device). */
export async function listMadeCourses(): Promise<Result<MadeCourse[]>> {
  if (devBridge?.active()) return devBridge.listCourses()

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

  const asker = getSiteAccount()?.uid
  if (!serverUrl() || !asker) {
    return { ok: true, value: drafts }
  }

  const reply = await callAction('list_courses', {})
  if (!reply.ok) {
    if (drafts.length > 0) return { ok: true, value: drafts }
    return { ok: false, why: reply.why, say: reply.say }
  }

  const serverItems: MadeCourse[] = reply.value.courses.map(item => {
    const localCopy = readSavedCourses().find(ext => ext.serverId === item.id)
    const listed = item.status === 'published' || item.listed
    return {
      id: item.id,
      serverId: item.id,
      name: item.name,
      description: item.description,
      subject: localCopy?.doc?.subject ?? null,
      colour: item.colour ?? null,
      picture: item.picture ?? null,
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

  const seen = new Set(serverItems.map(item => item.id))
  const merged = [...serverItems, ...drafts.filter(d => !seen.has(d.id))]
  merged.sort((a, b) => b.updatedAt - a.updatedAt)
  listed = { account: asker, courses: merged }
  return { ok: true, value: merged }
}

/** Reads a single made course by id (works even if the course is not on this device yet, e.g. #/create?publish=<id>). */
export async function readMadeCourseById(courseId: string): Promise<Result<MadeCourse>> {
  if (devBridge?.active()) {
    const listed = devBridge.listCourses()
    if (!listed.ok) return listed
    const found = listed.value.find(item => item.id === courseId)
    return found ? { ok: true, value: found } : { ok: false, why: 'failed', say: 'That course could not be found.' }
  }

  const localDraft = draftStore.list().find(d => d.id === courseId || d.libraryId === courseId)
  if (localDraft?.course) {
    return {
      ok: true,
      value: {
        id: localDraft.libraryId ?? localDraft.id,
        draftId: localDraft.id,
        name: localDraft.course.name,
        description: localDraft.course.description ?? null,
        subject: localDraft.course.subject ?? null,
        lessons: localDraft.course.lessons.length,
        version: 1,
        updatedAt: localDraft.changedAt,
        listed: false,
        publishedVersion: null,
        maker: null,
        doc: localDraft.course,
      },
    }
  }

  if (!serverUrl()) return { ok: false, why: 'not-set-up', say: 'This copy of Syntax has no course server yet.' }

  if (courseId.length > 64) return { ok: false, why: 'failed', say: 'This link does not name a course. Open it from Your Courses.' }
  const reply = await callAction('read_course', { courseId, knows: 'level,chapters,order' })
  if (!reply.ok) return { ok: false, why: reply.why, say: reply.say }
  const doc = withLevel(reply.value.course as unknown as CourseDoc, reply.value.level, reply.value.chapters, reply.value.order)
  const listed = reply.value.status === 'published' || reply.value.listed
  return {
    ok: true,
    value: {
      id: reply.value.id,
      serverId: reply.value.id,
      name: doc.name,
      description: doc.description ?? null,
      subject: doc.subject ?? null,
      colour: doc.colour ?? null,
      picture: doc.picture ?? null,
      lessons: doc.lessons.length,
      version: reply.value.version,
      updatedAt: Date.now(),
      listed,
      publishedVersion: reply.value.publishedVersion,
      maker: reply.value.maker ?? null,
      doc,
    },
  }
}

/** Reads the full CourseDoc for a made course so its pages can be drawn really and edited. */
export async function readMadeCourseDoc(course: MadeCourse): Promise<Result<CourseDoc>> {
  if (course.doc) return { ok: true, value: course.doc }
  if (devBridge?.active()) return devBridge.readDoc(course)
  if (course.serverId) {
    const reply = await callAction('read_course', { courseId: course.serverId, knows: 'level,chapters,order' })
    if (!reply.ok) return { ok: false, why: reply.why, say: reply.say }
    return { ok: true, value: withLevel(reply.value.course as unknown as CourseDoc, reply.value.level, reply.value.chapters, reply.value.order) }
  }
  return { ok: false, why: 'failed', say: 'This course has no pages yet.' }
}

/** Renames a course using edit_course (course.rename) on the server. */
export async function renameMadeCourse(course: MadeCourse, nextName: string): Promise<Result<MadeCourse>> {
  const name = nextName.trim()
  if (!name) return { ok: false, why: 'failed', say: 'Enter a course name.' }
  if (devBridge?.active()) return devBridge.rename(course, name)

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
      value: {
        ...course,
        name,
        version: reply.value.version,
        updatedAt: Date.now(),
        doc: course.doc ? { ...course.doc, name } : undefined,
      },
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

/** Sets how the course's lessons open (progression.ts), on the server or in the draft, as a rename does. */
export async function setMadeCourseOrder(course: MadeCourse, order: LessonOrder): Promise<Result<MadeCourse>> {
  if (devBridge?.active()) {
    const read = devBridge.readDoc(course)
    return read.ok ? devBridge.saveWords(course, { ...read.value, order }) : read
  }
  if (course.serverId) {
    const reply = await callAction('edit_course', {
      courseId: course.serverId,
      baseVersion: course.version,
      ops: [{ op: 'course.set', args: { order } }],
      summary: 'Changed how lessons open',
    })
    if (!reply.ok) return { ok: false, why: reply.why, say: reply.say }
    void syncCoursesWithServer()
    emit()
    return { ok: true, value: { ...course, version: reply.value.version, updatedAt: Date.now(), doc: course.doc ? { ...course.doc, order } : undefined } }
  }
  if (course.draftId) {
    const draft = draftStore.get(course.draftId)
    if (draft?.course) {
      const nextDoc = { ...draft.course, order }
      const saved = draftStore.save({ ...draft, course: nextDoc, changedAt: Date.now() })
      if (!saved.ok) return { ok: false, why: 'failed', say: saved.say }
      emit()
      return { ok: true, value: { ...course, updatedAt: Date.now(), doc: nextDoc } }
    }
  }
  return { ok: false, why: 'failed', say: 'This course could not be changed.' }
}

/** Saves edited page words directly to the course. */
export async function saveCourseWords(course: MadeCourse, nextDoc: CourseDoc): Promise<Result<MadeCourse>> {
  if (devBridge?.active()) return devBridge.saveWords(course, nextDoc)

  if (course.serverId) {
    const reply = await callAction('edit_course', {
      courseId: course.serverId,
      baseVersion: course.version,
      ops: [{ op: 'course.replace', args: { course: besideCourse(nextDoc).course } }],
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

/** Publishes a course as the signed-in person. */
export async function publishMadeCourse(course: MadeCourse): Promise<Result<PublishOutcome>> {
  if (devBridge?.active()) return devBridge.publish(course)

  const makerName = getSiteAccount()?.displayName || 'Your Profile'
  if (!course.serverId) {
    return { ok: false, why: 'failed', say: 'Save this course to your account before publishing.' }
  }

  await callServer('PUT', '/api/maker', { displayName: makerName })
  const reply = await callServer<{ number: number; publishedVersion: number }>(
    'POST',
    `/api/courses/${encodeURIComponent(course.serverId)}/publish`,
    { note: '' },
  )
  if (!reply.ok) {
    logWarn('create', 'create.publish_failed', reply.say, { id: course.id })
    return { ok: false, why: reply.why, say: reply.say }
  }
  const publishedVersion = reply.value.publishedVersion ?? course.version
  void syncCoursesWithServer()
  emit()
  logInfo('create', 'create.course_published', `Published "${course.name}" on ${makerName}'s profile.`, { id: course.id })
  return {
    ok: true,
    value: {
      courseId: course.id,
      listed: true,
      publishedVersion,
      makerName,
      profilePath: '/profile',
    },
  }
}

/** Unpublishes a course via POST /api/courses/:id/unpublish, returning it to Only You. */
export async function unpublishMadeCourse(course: MadeCourse): Promise<Result<MadeCourse>> {
  if (devBridge?.active()) return devBridge.unpublish(course)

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
  if (devBridge?.active()) return devBridge.remove(course)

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
    const localCopy = readSavedCourses().find(ext => ext.serverId === course.serverId)
    if (localCopy) removeCourse(localCopy.id)
    emit()
    logInfo('create', 'create.course_removed', `Removed "${course.name}".`, { id: course.id })
    return {
      ok: true,
      value: {
        async undo() {
          const restored = await callServer<{ id: string }>(
            'POST',
            `/api/courses/${encodeURIComponent(course.serverId!)}/restore`,
          )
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

/** Ensures a made course is installed and up to date on this device so pressing Open launches the latest version. */
export async function ensureCourseOpenable(course: MadeCourse): Promise<Result<string>> {
  const existing = readSavedCourses().find(
    ext => ext.id === course.id || (course.serverId && ext.serverId === course.serverId),
  )
  const needsUpdate =
    !existing ||
    (course.version > (existing.serverVersion ?? 0)) ||
    (course.doc !== undefined && JSON.stringify(existing.doc) !== JSON.stringify({ ...course.doc, name: course.name }))

  if (existing && !needsUpdate) return { ok: true, value: existing.id }

  const loaded = await readMadeCourseDoc(course)
  if (!loaded.ok) return existing ? { ok: true, value: existing.id } : loaded
  const doc = loaded.value
  const saved = saveCourse({
    id: existing?.id ?? doc.id,
    name: course.name,
    author: course.maker?.name ?? getSiteAccount()?.displayName ?? 'You',
    quietLine: doc.description?.trim() || 'A course you made.',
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
  if (devBridge?.active()) return devBridge.makerPublished(userId)

  const account = getSiteAccount()
  const isOwn = Boolean(account && (userId === account.uid || userId === 'me'))

  if (isOwn) {
    const [mine, makerReply] = await Promise.all([
      listMadeCourses(),
      serverUrl()
        ? callServer<{ id: string; displayName: string | null; official: boolean }>('GET', '/api/maker')
        : Promise.resolve(null),
    ])
    if (!mine.ok) return mine
    const maker: MakerInfo =
      makerReply && makerReply.ok
        ? { id: makerReply.value.id, name: makerReply.value.displayName || account!.displayName || 'You', official: makerReply.value.official }
        : { id: account!.uid ?? 'me', name: account!.displayName || 'You', official: false }
    return { ok: true, value: { maker, courses: mine.value.filter(item => item.listed) } }
  }

  if (!serverUrl()) return { ok: false, why: 'not-set-up', say: 'Maker profiles are not switched on yet.' }

  const reply = await callServer<PublicMakerReply>('GET', `/api/makers/${encodeURIComponent(userId)}`, undefined, { auth: 'none' })
  if (!reply.ok) {
    return {
      ok: false,
      why: reply.why,
      say: reply.why === 'failed' ? (reply.say || 'That maker profile could not be found.') : reply.say,
      missing: reply.status === 404,
    }
  }
  const data = reply.value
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
        colour: item.colour ?? null,
        picture: item.picture ?? null,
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
