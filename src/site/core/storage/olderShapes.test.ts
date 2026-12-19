// Every older saved shape a learner's browser may still hold, loaded once each. A shape stays readable
// when a build people opened (the live sites, a preview, the owner's link) wrote it. The list and how it
// was decided: plan/blueprints/data-second-pass.md, "Old shapes".
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PageDoc } from '@syntax-platform/course'
import { getSiteCourses, readHomeRecency, recordCourseProgressOpened, resetSiteExtensionsForTest } from '../../courses'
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
    const course = getSiteCourses({ samples: false }).courses.find(item => item.id === 'old-course')!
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
    const course = getSiteCourses({ samples: false }).courses.find(item => item.id === file.id)!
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
