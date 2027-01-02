// What a pasted link leads to: a page of Syntax that an AI or a person handed out, or a course file on the web.
import type { CourseDoc } from '@syntax-platform/course'
import { logWarn } from '../core/log'
import { callAction, callServer, serverUrl } from '../core/server'
import { courseIdFromLink, courseIdToAdd } from './courseIds'
import { readCourse, type CourseFromFile } from './courseFile'
import { installOfficialCourseById } from './installCourse'
import { syntaxCourse } from './realCourses'
import { SYNTAX_MAKER, type Maker } from './maker'
import { clearLeftLibrary, readLeftLibrary, readSavedCourses, saveCourse, type CourseToSave } from './saved'

/** A course found somewhere, ready to be added to the Library. */
export interface FoundCourse {
  id: string
  name: string
  author: string
  /** The account it belongs to, where that is known. */
  maker?: Maker | null
  quietLine: string
  changed: string
  /** What its picture, colour and size are read from. */
  doc: CourseDoc
  add: () => { ok: true; id: string; firstLessonId: string } | { ok: false; error: string }
}

export type LinkAnswer =
  | { kind: 'have'; id: string; name: string; doc: CourseDoc | null }
  | { kind: 'found'; course: FoundCourse }
  | { kind: 'problem'; say: string; offline?: true }

const SYNTAX_HOSTS = /^(([a-z0-9-]+\.)?syntax1\.one|syntax-(app|beta|alpha|web)\.pages\.dev)$/i

/** The address inside what was pasted, which may have words or markdown round it. */
export function addressIn(pasted: string): URL | null {
  const text = pasted.trim()
  const found = /https?:\/\/[^\s<>()[\]"'`]+/i.exec(text)?.[0]
    ?? (/^[a-z0-9.-]+\.[a-z]{2,}\/\S+$/i.test(text) ? `https://${text}` : null)
  if (!found) return null
  try {
    return new URL(found.replace(/[.,!*_]+$/, ''))
  } catch {
    return null
  }
}

/** The course a Syntax address names, or null when the address is not a course of Syntax. */
export function syntaxCourseIn(url: URL, ownHost: string = window.location.host): string | null {
  if (url.host !== ownHost && !SYNTAX_HOSTS.test(url.host)) return null
  const path = /^\/(?:get\/course|course|create\/edit)\/([^/]+)/.exec(url.pathname)?.[1]
  const asked = url.searchParams.get('course') ?? url.searchParams.get('publish')
  return courseIdFromLink(path ? decodeURIComponent(path) : asked)
}

const firstLesson = (lessons: readonly { id: string }[] | undefined) => lessons?.[0]?.id ?? 'lesson-1'
const OFFLINE = 'You are offline. Try this link again when you are back.'
const FULL = "Couldn't add that course on this device. Free some space and try again."

function toAdd(draft: CourseFromFile, record: (id: string) => CourseToSave, id: () => string): FoundCourse {
  return {
    id: draft.id,
    name: draft.name,
    author: draft.author,
    quietLine: draft.quietLine,
    changed: draft.changed,
    doc: draft.doc,
    add: () => {
      const saved = saveCourse(record(id()))
      return saved.ok
        ? { ok: true, id: saved.record.id, firstLessonId: firstLesson(draft.doc.lessons) }
        : { ok: false, error: FULL }
    },
  }
}

/** A course read from a file or an address, which is its own copy from then on. */
export function foundInFile(draft: CourseFromFile, source: 'file' | 'link'): FoundCourse {
  return toAdd(draft, id => ({ ...draft, id, source, isSample: false }), () => courseIdToAdd(draft.doc))
}

/** One of Syntax's own courses. */
export function foundInSyntax(id: string): FoundCourse | null {
  const doc = syntaxCourse(id)
  if (!doc) return null
  return {
    id: doc.id,
    name: doc.name,
    author: SYNTAX_MAKER.name,
    maker: SYNTAX_MAKER,
    quietLine: doc.description ?? '',
    changed: '',
    doc,
    add: () => (installOfficialCourseById(id) ? { ok: true, id, firstLessonId: firstLesson(doc.lessons) } : { ok: false, error: FULL }),
  }
}

/** A course on the account that is not in this Library, say one taken out of it before. */
async function onAccount(serverId: string): Promise<FoundCourse | null | 'offline'> {
  const listed = await callAction('list_courses', {})
  if (!listed.ok) return listed.why === 'offline' ? 'offline' : null
  const item = listed.value.courses.find(course => course.id === serverId)
  if (!item) return null
  const read = await callAction('read_course', { courseId: serverId, knows: 'level,chapters,order' })
  if (!read.ok) return read.why === 'offline' ? 'offline' : null
  const { checkSiteCourse } = await import('./checkSiteCourse')
  const checked = checkSiteCourse(read.value.course, read.value.level, read.value.chapters, read.value.order)
  if (!checked.ok) return null
  const doc = checked.course
  const draft: CourseFromFile = { id: doc.id, name: doc.name, author: item.maker?.name ?? '', quietLine: doc.description ?? '', changed: '', doc }
  return { ...toAdd(draft, id => ({ id, name: doc.name, doc, source: 'device', serverId, serverVersion: read.value.version, maker: item.maker ?? null, addedAt: item.updatedAt }), () => courseIdToAdd(doc)), maker: item.maker }
}

/** The record that already holds exactly this course: a published one is kept under its own id, not the address's. */
function heldAs(doc: CourseDoc): string | null {
  const record = readSavedCourses().find(item => item.id === courseIdToAdd(doc))
  return record && JSON.stringify(record.doc) === JSON.stringify(doc) ? record.id : null
}

async function published(serverId: string): Promise<FoundCourse | LinkAnswer | null | 'offline'> {
  const release = await callServer<{ course: unknown }>('GET', `/api/published/course/${encodeURIComponent(serverId)}`, undefined, { auth: 'none' })
  if (!release.ok) return release.why === 'offline' ? 'offline' : null
  const read = readCourse(release.value.course)
  if (!read.ok) return null
  const id = heldAs(read.course.doc)
  return id ? { kind: 'have', id, name: read.course.name, doc: read.course.doc } : foundInFile(read.course, 'link')
}

export async function findSyntaxCourse(id: string): Promise<LinkAnswer> {
  const here = readSavedCourses().find(record => record.serverId === id || record.id === id)
  if (here) {
    const doc = here.doc ?? syntaxCourse(here.id) ?? null
    if (!doc || !readLeftLibrary().has(here.id)) return { kind: 'have', id: here.id, name: here.name, doc }
    // It was taken out of the Library and its copy is still here, so adding it is putting it back.
    const back = () => {
      clearLeftLibrary(here.id)
      return { ok: true as const, id: here.id, firstLessonId: firstLesson(doc.lessons) }
    }
    return { kind: 'found', course: { id: here.id, name: here.name, author: here.author, quietLine: here.quietLine, changed: '', doc, add: back } }
  }
  let course: FoundCourse | LinkAnswer | null | 'offline' = foundInSyntax(id)
  if (!course && serverUrl()) {
    course = await onAccount(id)
    if (!course) course = await published(id)
  }
  if (course && course !== 'offline' && 'kind' in course) return course
  if (course === 'offline') return { kind: 'problem', say: OFFLINE, offline: true }
  if (course) return { kind: 'found', course }
  logWarn('add', 'add.link_course_missing', 'A Syntax link named a course this account cannot open.', { id })
  return {
    kind: 'problem',
    say: 'This course is private, or on another account. Ask whoever made it to publish it.',
  }
}

const NO_COURSE = 'There is no course at this link. Check it, or add the file.'

async function fileAddress(url: URL): Promise<LinkAnswer> {
  if (url.protocol !== 'https:') return { kind: 'problem', say: NO_COURSE }
  try {
    const response = await fetch(url, { cache: 'no-cache', signal: AbortSignal.timeout(10_000) })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const read = readCourse(await response.json())
    if (read.ok) return { kind: 'found', course: foundInFile(read.course, 'link') }
    logWarn('add', 'add.link_invalid_manifest', 'Link JSON failed course validation.', { errors: read.errors })
  } catch (error) {
    logWarn('add', 'add.link_fetch_failed', 'Failed to fetch a course from link.', { reason: error instanceof Error ? error.message : String(error) })
    if (!navigator.onLine) return { kind: 'problem', say: OFFLINE }
  }
  return { kind: 'problem', say: NO_COURSE }
}

export async function openCourseLink(pasted: string): Promise<LinkAnswer> {
  const url = addressIn(pasted)
  if (!url) return { kind: 'problem', say: 'This is not a link. A course link starts with https://.' }
  const id = syntaxCourseIn(url)
  return id ? findSyntaxCourse(id) : fileAddress(url)
}
