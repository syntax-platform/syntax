// Every older saved shape a learner's browser may still hold, loaded once each. A shape stays readable
// when a build people opened (the live sites, a preview, the owner's link) wrote it. The list and how it
// was decided: plan/blueprints/data-second-pass.md, "Old shapes".
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PageDoc } from '@syntax-platform/course'
import { COURSE_STATE_STORAGE_KEY, getSiteCourses, markCourseLessonFinished, mergeAccountState, readHomeRecency, readUnifiedCourseState, recordCourseProgressOpened, resetSiteExtensionsForTest } from '../../courses'
import { deviceProgress } from '../../courses/progress'
import { realCourses } from '../../courses/realCourses'

const pages: PageDoc[] = [
  { id: 'p1', kind: 'choose-one', input: { prompt: 'Which?', choices: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }], answer: 'a' } },
  { id: 'p2', kind: 'text', input: { body: 'Read this.' } },
]

describe('older saved shapes', () => {
  beforeEach(() => {
    localStorage.clear()
    resetSiteExtensionsForTest()
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('opens a course saved before documents were stored, and counts its progress', () => {
    localStorage.setItem('syntax.site.extensions.v1', JSON.stringify([{
      id: 'old-course', kind: 'course', name: 'Old Course', subject: null, author: 'Syntax', quietLine: 'From before.',
      cover: { hue: 'amber', art: 'dice', description: 'Dice' }, lessons: [{ id: 'first', name: 'First' }, { id: 'second', name: 'Second' }],
      enabled: true, installedAt: 5, source: 'device', isSample: false,
    }]))
    localStorage.setItem('syntax.site.progress.v1', JSON.stringify({
      'old-course': { completedLessonIds: ['first'], lastOpenedLessonId: 'first', lastOpenedAt: 1000, finishedAt: null },
    }))
    const course = getSiteCourses().courses.find(item => item.id === 'old-course')!
    expect(course.lessons.map(lesson => lesson.id)).toEqual(['first', 'second'])
    expect(course.progress.completedLessonIds).toEqual(['first'])
    expect(course.progress.lastOpenedAt).toBe(1000)
  })

  it("reads Syntax's own course from its current file when an older build stored a frozen copy of it", () => {
    const file = realCourses().get('sample-boolean-circuits')!
    localStorage.setItem('syntax.site.extensions.v1', JSON.stringify([{
      id: file.id, kind: 'course', name: 'An Older Name', subject: null, author: 'Syntax', quietLine: 'Old words.',
      enabled: true, installedAt: 5, source: 'device', isSample: false, doc: { ...file, name: 'An Older Name' },
    }]))
    const course = getSiteCourses().courses.find(item => item.id === file.id)!
    expect(course.name).toBe(file.name)
    expect(course.isSample).toBe(true)
  })

  it('keeps the first lesson day from a recency record that also held when each course was opened', () => {
    localStorage.setItem('syntax.home.recency.v1', JSON.stringify({
      firstLessonDay: '2026-12-08',
      lastOpenedByCourse: { 'any-course': { at: 900, lessonId: 'first' } },
      lastFinished: null,
    }))
    expect(readHomeRecency()).toEqual({ firstLessonDay: '2026-12-08', lastFinished: null })
    recordCourseProgressOpened('any-course', 'second')
    expect(readHomeRecency().firstLessonDay).toBe('2026-12-08')
  })

  it("turns a lesson place in the save shape before 2026-12-12 into today's, keeping solved work", () => {
    localStorage.setItem('syntax.lesson.loop.v1', JSON.stringify({
      'old-course/first': {
        state: { order: ['p1', 'p2'], index: 1, mastered: ['p1'], firstRight: ['p1'], everMissed: [], phase: 'question', misses: 0, startedAt: 1, endedAt: null },
        answers: { p1: { selected: 'a' } },
      },
    }))
    const save = deviceProgress('old-course', 'first', pages, 2).get('old-course').first?.save
    expect(save?.visits.p1).toMatchObject({ phase: 'passed', answer: 'a', misses: 0 })
  })

  it("reads the original's cached account, kept under the same key in its own shape", async () => {
    vi.stubEnv('VITE_CLERK_PUBLISHABLE_KEY', 'pk_test_older_shapes')
    localStorage.setItem('syntax.account.v3', JSON.stringify({ state: { account: { displayName: 'Ada', provider: 'clerk', uid: 'u1' } }, version: 0 }))
    vi.resetModules()
    const { getSiteAccount } = await import('../../account')
    expect(getSiteAccount()).toMatchObject({ displayName: 'Ada', uid: 'u1', provider: 'clerk' })
  })
})

const OLD_KEYS = ['syntax.site.progress.v1', 'syntax.lesson.loop.v1', 'syntax.home.recency.v1', 'syntax.lesson-activity.v1']
const entry = (completedLessonIds: string[], at: number) => ({ completedLessonIds, lastOpenedLessonId: completedLessonIds.at(-1) ?? null, lastOpenedAt: at, lastPlayedAt: at, finishedAt: null })
const place = (phase: string) => ({ version: 2, spent: 0, visits: { p1: { phase, answer: 'a', misses: 0, repeat: 0, note: '' } } })

/** What the builds on Beta and Stable on 2026-12-21 (574d87ec) leave behind: one record, and the four older keys as copies. */
function savedByLiveBuild() {
  const progress = { c1: entry(['l1'], 1000) }
  const activity = [{ courseId: 'c1', lessonId: 'l1', localDay: '2026-12-20' }]
  const lessonDrafts = { 'c1/l2': place('ask') }
  const recency = { firstLessonDay: '2026-12-20', lastFinished: null }
  localStorage.setItem(COURSE_STATE_STORAGE_KEY, JSON.stringify({ version: 1, progress, activity, lessonDrafts, ...recency }))
  localStorage.setItem('syntax.site.progress.v1', JSON.stringify(progress))
  localStorage.setItem('syntax.lesson-activity.v1', JSON.stringify({ version: 1, records: activity }))
  localStorage.setItem('syntax.home.recency.v1', JSON.stringify(recency))
  localStorage.setItem('syntax.lesson.loop.v1', JSON.stringify(lessonDrafts))
}

describe('one saved record of progress', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => vi.restoreAllMocks())

  it('takes over from the live build: everything it saved is kept, in one key', () => {
    savedByLiveBuild()
    markCourseLessonFinished('c1', 'l2', 3, '2026-12-21')
    for (const key of OLD_KEYS) expect(localStorage.getItem(key), key).toBeNull()
    const saved = JSON.parse(localStorage.getItem(COURSE_STATE_STORAGE_KEY)!) as Record<string, unknown>
    // The live build reads exactly these fields from this key first, so going back to it loses nothing.
    expect(Object.keys(saved).sort()).toEqual(['activity', 'firstLessonDay', 'lastFinished', 'lessonDrafts', 'progress', 'version'])
    expect(saved).toMatchObject({
      version: 1,
      progress: { c1: { completedLessonIds: ['l1', 'l2'], lastOpenedLessonId: 'l2', finishedAt: null } },
      lessonDrafts: { 'c1/l2': place('ask') },
      firstLessonDay: '2026-12-20',
    })
    expect(saved.activity).toHaveLength(2)
  })

  it('takes what an older build saves after it, and does not bring back what was deleted here', () => {
    markCourseLessonFinished('c1', 'l1', 3)
    localStorage.setItem('syntax.site.progress.v1', JSON.stringify({ c2: { completedLessonIds: ['x'], lastOpenedAt: 5 } }))
    localStorage.setItem('syntax.lesson.loop.v1', JSON.stringify({ 'c2/y': place('ask') }))
    markCourseLessonFinished('c1', 'l2', 3)
    const { progress, lessonDrafts } = readUnifiedCourseState()
    expect(progress.c1!.completedLessonIds).toEqual(['l1', 'l2'])
    expect(progress.c2!.completedLessonIds).toEqual(['x'])
    expect(Object.keys(lessonDrafts)).toEqual(['c2/y'])
  })

  it('makes room from the older copies when this device is full', () => {
    savedByLiveBuild()
    const size = () => Object.keys(localStorage).reduce((sum, key) => sum + localStorage.getItem(key)!.length, 0)
    const limit = size()
    const write = Storage.prototype.setItem
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (size() - (localStorage.getItem(key)?.length ?? 0) + value.length > limit) throw new Error('QuotaExceededError')
      write.call(this, key, value)
    })
    expect(markCourseLessonFinished('c1', 'l2', 3, '2026-12-21')).toBe(true)
    expect(readUnifiedCourseState().progress.c1!.completedLessonIds).toEqual(['l1', 'l2'])
  })

  it('leaves everything as it was when even that is not enough', () => {
    savedByLiveBuild()
    const before = { ...localStorage }
    const write = Storage.prototype.setItem
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === COURSE_STATE_STORAGE_KEY) throw new Error('QuotaExceededError')
      write.call(this, key, value)
    })
    expect(markCourseLessonFinished('c1', 'l2', 3)).toBe(false)
    expect({ ...localStorage }).toEqual(before)
    expect(readUnifiedCourseState().progress.c1!.completedLessonIds).toEqual(['l1'])
  })

  it('writes one key for one change, and none for nothing new', () => {
    const set = vi.spyOn(Storage.prototype, 'setItem')
    markCourseLessonFinished('c1', 'l1', 3)
    expect(set.mock.calls.map(([key]) => key)).toEqual([COURSE_STATE_STORAGE_KEY])
    mergeAccountState({ progress: { c1: { completedLessonIds: ['l1'] } } })
    expect(set).toHaveBeenCalledTimes(1)
  })
})
