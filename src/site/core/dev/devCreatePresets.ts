// Pretend Create presets for States in Dev only (plan/blueprints/dev-home.md).
// Loaded only when VITE_SYNTAX_DEV_HOME === '1', so Beta and public builds hold none of it
// (verified by scripts/check-build.mjs).
import type { CourseDoc } from '@syntax-platform/course'
import { getSiteAccount } from '../../account'
import type { Activity, AiConnection, AiJob, ProblemKind, Result } from '../../ai/types'
import { logInfo } from '../log'
import { realCourses } from '../../courses/realCourses'
import {
  registerCreateDevBridge,
  type CreateDevBridge,
  type MadeCourse,
  type MakerInfo,
  type MakerProfileData,
  type PublishOutcome,
} from '../../create/space/createClient'
import { inDevHome } from './devHome'

export const DEV_CREATE_PRESET_KEY = 'syntax.dev.create.preset.v1'
export const DEV_CREATE_COURSES_KEY = 'syntax.dev.create.courses.v1'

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

const HOUR = 3_600_000
const DAY = 24 * HOUR
const nowMinus = (ms: number) => Date.now() - ms

let devCoursesMemory: MadeCourse[] | null = null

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
  devCoursesMemory = null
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
  registerCreateDevBridge(bridge)
}

export function resetDevCreateMemory(): void {
  devCoursesMemory = null
}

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
      const name =
        i === 0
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

  return available.slice(0, 4).map((doc, index) => {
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

function getDevCourses(): MadeCourse[] {
  if (devCoursesMemory !== null) return devCoursesMemory
  const preset = readDevCreatePreset()
  try {
    const raw = sessionStorage.getItem(DEV_CREATE_COURSES_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as MadeCourse[]
      if (Array.isArray(parsed)) {
        devCoursesMemory = parsed
        return parsed
      }
    }
  } catch {
    // Fall through to seed.
  }
  const seeded = preset ? seedDevCourses(preset) : []
  devCoursesMemory = seeded
  if (preset) {
    try {
      sessionStorage.setItem(DEV_CREATE_COURSES_KEY, JSON.stringify(seeded))
    } catch {
      // Kept in memory when 40 courses exceed sessionStorage quota.
    }
  }
  return seeded
}

function writeDevCourses(next: MadeCourse[]): void {
  devCoursesMemory = next
  try {
    sessionStorage.setItem(DEV_CREATE_COURSES_KEY, JSON.stringify(next))
  } catch {
    // Kept in memory for the session.
  }
  registerCreateDevBridge(bridge)
}

function readDevAiOverride(): {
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
          state: 'finished',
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
                state: 'finished' as const,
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

const bridge: CreateDevBridge = {
  active: readDevCreatePreset,
  aiOverride: readDevAiOverride,
  listCourses(): Result<MadeCourse[]> {
    const preset = readDevCreatePreset()
    if (preset === 'signed-out') return { ok: false, why: 'signed-out', say: 'Sign in to see your courses.' }
    return { ok: true, value: getDevCourses() }
  },
  readDoc(course: MadeCourse): Result<CourseDoc> {
    const found = getDevCourses().find(item => item.id === course.id)
    if (found?.doc) return { ok: true, value: found.doc }
    return { ok: false, why: 'failed', say: 'This course could not be opened.' }
  },
  rename(course: MadeCourse, name: string): Result<MadeCourse> {
    const updated = getDevCourses().map(item =>
      item.id === course.id
        ? { ...item, name, updatedAt: Date.now(), doc: item.doc ? { ...item.doc, name } : undefined }
        : item,
    )
    writeDevCourses(updated)
    const found = updated.find(item => item.id === course.id)!
    logInfo('create', 'create.course_renamed', `Renamed course to "${name}".`, { id: course.id })
    return { ok: true, value: found }
  },
  saveWords(course: MadeCourse, nextDoc: CourseDoc): Result<MadeCourse> {
    const updated = getDevCourses().map(item =>
      item.id === course.id ? { ...item, name: nextDoc.name, updatedAt: Date.now(), doc: nextDoc } : item,
    )
    writeDevCourses(updated)
    return { ok: true, value: updated.find(item => item.id === course.id)! }
  },
  publish(course: MadeCourse): Result<PublishOutcome> {
    const account = getSiteAccount()
    if (!account) return { ok: false, why: 'signed-out', say: 'Sign in to publish a course.' }
    const makerName = account.displayName || 'Your Profile'
    const nextVersion = (course.publishedVersion ?? 0) + 1
    const updated: MadeCourse[] = getDevCourses().map(item =>
      item.id === course.id
        ? {
            ...item,
            listed: true,
            publishedVersion: nextVersion,
            updatedAt: Date.now(),
            maker: { id: account.uid ?? 'dev-account', name: makerName, official: false },
          }
        : item,
    )
    writeDevCourses(updated)
    logInfo('create', 'create.course_published', `Published "${course.name}" on ${makerName}'s profile.`, { id: course.id })
    return {
      ok: true,
      value: { courseId: course.id, listed: true, publishedVersion: nextVersion, makerName, profilePath: '/profile' },
    }
  },
  unpublish(course: MadeCourse): Result<MadeCourse> {
    const updated = getDevCourses().map(item =>
      item.id === course.id ? { ...item, listed: false, updatedAt: Date.now() } : item,
    )
    writeDevCourses(updated)
    logInfo('create', 'create.course_unpublished', `Unpublished "${course.name}".`, { id: course.id })
    return { ok: true, value: updated.find(item => item.id === course.id)! }
  },
  remove(course: MadeCourse): Result<{ undo: () => Promise<Result<null>> }> {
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
  },
  makerPublished(userId: string): Result<MakerProfileData> {
    const account = getSiteAccount()
    const isOwn = Boolean(account && (userId === account.uid || userId === 'me'))
    const courses = getDevCourses().filter(item => item.listed)
    const maker: MakerInfo = isOwn
      ? { id: account?.uid ?? 'dev-account', name: account?.displayName || 'Dev Account', official: false }
      : { id: userId, name: userId === 'empty-maker' ? 'Alex Rivera' : 'Samira Patel', official: false }
    return { ok: true, value: { maker, courses: userId === 'empty-maker' ? [] : courses } }
  },
}

registerCreateDevBridge(bridge)
