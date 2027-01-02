// What a learner's browser may still hold. Stable v0.2.1 is the oldest build whose storage must open
// (DECISIONS N186): savedByStable-0.2.1.json is what that build's own code wrote, key for key.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LessonEngine, type LessonSave, type PageDoc } from '@syntax-platform/course'
import { siteLessonTypes } from '../../course/lessonTypes'
import {
  COURSE_STATE_STORAGE_KEY,
  getSiteCourses,
  markCourseLessonFinished,
  mergeAccountState,
  readFirstLessonDay,
  readInstalledOrder,
  readLeftLibrary,
  readLocalLessonActivityRecords,
  readUnifiedCourseState,
  resetSiteExtensionsForTest,
} from '../../courses'
import { deviceProgress } from '../../courses/progress'
import { realCourses } from '../../courses/realCourses'
import { parseProfileCard } from '../../profile/profileCard'
import { loadSitePrefs, readSoundPreference } from '../../settings/settingsModel'
import { readHasEverHadCourse } from '../../welcome/hadCourse'
import { readChannelPreference } from '../channelPreference'
import { isLabEnabled, resetLabsCacheForTest } from '../labs'
import { readColorModePreference } from '../theme/colorMode'
import fourTypes from './savedBeforeFourTypesEnded.json'
import stable from './savedByStable-0.2.1.json'

const pages: PageDoc[] = [
  { id: 'p1', kind: 'choose-one', input: { prompt: 'Which?', choices: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }], answer: 'a' } },
  { id: 'p2', kind: 'text', input: { body: 'Read this.' } },
]
const placeOf = (course: string, lesson: string) => deviceProgress(course, lesson, pages, 2).get(course)[lesson]?.save as LessonSave | undefined

beforeEach(() => {
  localStorage.clear()
  resetSiteExtensionsForTest()
  resetLabsCacheForTest()
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe('a browser last used with Stable v0.2.1', () => {
  beforeEach(() => {
    for (const [key, value] of Object.entries(stable)) localStorage.setItem(key, value)
  })

  it('keeps every course, finish and place', () => {
    const courses = getSiteCourses().courses
    expect(courses.map(course => course.id)).toEqual(['other-course', 'made-course'])
    const made = courses[1]!
    expect(made).toMatchObject({ name: 'Made Course', origin: 'madeWithAi' })
    expect(made.lessons.map(lesson => lesson.id)).toEqual(['l1', 'l2'])
    expect(made.progress).toMatchObject({ completedLessonIds: ['l1'], lastOpenedLessonId: 'l2', finishedAt: null })
    expect(readLocalLessonActivityRecords()).toEqual([{ courseId: 'made-course', lessonId: 'l1', localDay: '2026-12-21' }])
    expect(readFirstLessonDay()).toBe('2026-12-22')
    expect(placeOf('made-course', 'l2')?.visits.p1).toMatchObject({ phase: 'passed', answer: 'a' })
    expect([...readLeftLibrary()]).toEqual(['gone-course'])
    expect(readInstalledOrder()).toEqual(['other-course', 'made-course'])
  })

  it('goes on from there without dropping anything', () => {
    expect(markCourseLessonFinished('made-course', 'l2', 2, '2026-12-22')).toBe(true)
    const state = readUnifiedCourseState()
    expect(state.progress['made-course']!.completedLessonIds).toEqual(['l1', 'l2'])
    expect(state.activity).toHaveLength(2)
    expect(Object.keys(state.lessonDrafts)).toEqual(['made-course/l2'])
  })

  it('keeps the settings, the profile and who is signed in', async () => {
    expect(loadSitePrefs()).toMatchObject({ showSema: false })
    expect(readSoundPreference()).toBe(true)
    expect(readColorModePreference()).toBe('dark')
    // The one Labs feature that was on (pixelBanners) is gone; what was saved about it does no harm.
    expect(isLabEnabled('welcomeIntro')).toBe(false)
    expect(readChannelPreference()).toBe('beta')
    expect(parseProfileCard(localStorage.getItem('syntax.profile.v1'))).toEqual({ bio: 'Learning.', banner: 'teal', picture: 'photo' })
    expect(readHasEverHadCourse()).toBe(true)
    vi.stubEnv('VITE_CLERK_PUBLISHABLE_KEY', 'pk_test_older_shapes')
    vi.resetModules()
    const { getSiteAccount } = await import('../../account')
    expect(getSiteAccount()).toMatchObject({ displayName: 'Ada', uid: 'person-1', provider: 'clerk' })
  })
})

// v0.2.1 carried these two along inside its own keys without rewriting them, so it can still hand them over.
describe('older records inside the keys v0.2.1 wrote', () => {
  it('opens a course saved before documents were stored, and counts its progress', () => {
    localStorage.setItem('syntax.site.extensions.v1', JSON.stringify([{
      id: 'old-course', kind: 'course', name: 'Old Course', subject: null, author: 'Syntax', quietLine: 'From before.',
      cover: { hue: 'amber', art: 'dice', description: 'Dice' }, lessons: [{ id: 'first', name: 'First' }, { id: 'second', name: 'Second' }],
      enabled: true, installedAt: 5, source: 'device', isSample: false,
    }]))
    markCourseLessonFinished('old-course', 'first', 2)
    const course = getSiteCourses().courses.find(item => item.id === 'old-course')!
    expect(course.lessons.map(lesson => lesson.id)).toEqual(['first', 'second'])
    expect(course.progress.completedLessonIds).toEqual(['first'])
  })

  it("turns a lesson place in the save shape before 2026-12-12 into today's, keeping solved work", () => {
    localStorage.setItem(COURSE_STATE_STORAGE_KEY, JSON.stringify({
      version: 1,
      lessonDrafts: {
        'old-course/first': {
          state: { order: ['p1', 'p2'], index: 1, mastered: ['p1'], firstRight: ['p1'], everMissed: [], phase: 'question', misses: 0, startedAt: 1, endedAt: null },
          answers: { p1: { selected: 'a' } },
        },
      },
    }))
    expect(placeOf('old-course', 'first')?.visits.p1).toMatchObject({ phase: 'passed', answer: 'a', misses: 0 })
  })
})

// What Beta 37 wrote for a course with a page of each of the four types whose code is gone: one lesson finished, one left
// on its last page, and one left on the first of them.
describe('a course saved while choose-points, move-shape, solve-clues and take-hold were there', () => {
  const GONE = ['choose-points', 'move-shape', 'solve-clues', 'take-hold']
  const open = (lesson: string) => {
    const course = getSiteCourses().courses[0]!
    const docs = course.lessons.find(({ id }) => id === lesson)!.pages!
    const store = deviceProgress(course.id, lesson, docs, course.lessons.length)
    return { course, docs, store, engine: new LessonEngine(docs, siteLessonTypes, { saved: store.get(course.id)[lesson]?.save }) }
  }
  beforeEach(() => {
    for (const [key, value] of Object.entries(fourTypes)) localStorage.setItem(key, value)
  })

  it('opens with every page, each one a question', () => {
    const { course, docs, engine } = open('finished')
    expect(course.progress).toMatchObject({ completedLessonIds: ['finished'], lastOpenedLessonId: 'part-way' })
    expect(docs.map(({ id, kind }) => [id, kind])).toEqual([['choose-points', 'choose-one'], ['move-shape', 'choose-one'], ['solve-clues', 'put-in-order'], ['take-hold', 'choose-one']])
    expect(engine.skipped).toEqual([])
    expect(docs.every(page => page.before?.length)).toBe(true)
  })

  it('keeps what was finished, and how it went', () => {
    expect(open('finished').engine).toMatchObject({ done: GONE, notices: [] })
    const { engine } = open('part-way')
    expect(engine.notices).toEqual([])
    expect(engine.done).toEqual([...GONE, 'stays'])
    expect(engine.read()).toMatchObject({ page: { id: 'after' }, missedPages: ['choose-points'] })
    expect(engine.look('take-hold')).toMatchObject({ rightWords: 'Right angle: 90°' })
  })

  it('asks again only what was not answered, and every one can be', () => {
    const { course, docs, store, engine } = open('on-one')
    expect(engine.done).toEqual(['stays'])
    for (const id of GONE) {
      const now = engine.read(), page = docs.find(one => one.id === id)!
      expect(now.page?.id).toBe(id)
      const { answer, items } = page.input as { answer?: string; items?: { id: string }[] }
      engine.send({ type: 'answer', value: answer ?? items!.map(item => item.id) })
      expect(engine.send({ type: 'check' }).phase).toBe('right')
      engine.send({ type: 'continue' })
    }
    expect(engine.read().phase).toBe('done')
    store.set(course.id, 'on-one', { finished: true, save: engine.save() })
    expect(getSiteCourses().courses[0]!.progress.completedLessonIds).toEqual(['finished', 'on-one'])
    expect(open('on-one').engine.done).toEqual(['stays', ...GONE])
  })
})

it("reads Syntax's own course from its current file when a build stored a frozen copy of it", () => {
  const file = realCourses().get('sample-boolean-circuits')!
  localStorage.setItem('syntax.site.extensions.v1', JSON.stringify([{
    id: file.id, kind: 'course', name: 'An Older Name', subject: null, author: 'Syntax', quietLine: 'Old words.',
    enabled: true, installedAt: 5, source: 'device', isSample: false, doc: { ...file, name: 'An Older Name' },
  }]))
  const course = getSiteCourses().courses.find(item => item.id === file.id)!
  expect(course.name).toBe(file.name)
  expect(course.isSample).toBe(true)
})

it('writes one key for one change, and none for nothing new', () => {
  const set = vi.spyOn(Storage.prototype, 'setItem')
  markCourseLessonFinished('c1', 'l1', 3)
  expect(set.mock.calls.map(([key]) => key)).toEqual([COURSE_STATE_STORAGE_KEY])
  mergeAccountState({ progress: { c1: { completedLessonIds: ['l1'] } } })
  expect(set).toHaveBeenCalledTimes(1)
})
