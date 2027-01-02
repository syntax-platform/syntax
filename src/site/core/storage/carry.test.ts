// app.syntax1.one is turned off and sends a browser here: what it saved there comes along, once, and to nobody else.
// The copy it holds is the oldest one that must open (olderShapes.test.ts). The same is proved with the real page in
// Chrome, Safari and Firefox by scripts/rehearse.mjs.
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import {
  COURSE_STATE_STORAGE_KEY, getSiteCourses, markCourseLessonFinished, readLocalLessonActivityRecords, readUnifiedCourseState,
  resetSiteExtensionsForTest, SAVED_COURSES_KEY,
} from '../../courses'
import { claimDevice } from '../auth/deviceOwner'
import { CONFIRMED_KEY, DEVICE_OWNER_KEY } from '../sync/syncState'
import { arrivesWithSaved } from './arrives'
import { carryOver, takeKept } from './carry'
import { UNSENT_WORK } from './saved'
import stable from './savedByStable-0.2.1.json'

const APP = 'https://app.example.com'
const older = stable as Record<string, string>
const everything = () => Object.fromEntries(Object.keys(localStorage).map(key => [key, localStorage.getItem(key)]))

beforeEach(() => {
  localStorage.clear()
  resetSiteExtensionsForTest()
  window.history.replaceState(null, '', '/')
})
afterEach(() => vi.restoreAllMocks())

it('opens every course, finish and place in a browser that had nothing here', () => {
  takeKept(older)
  const made = getSiteCourses().courses.find(course => course.id === 'made-course')!
  expect(getSiteCourses().courses.map(course => course.id)).toEqual(['other-course', 'made-course'])
  expect(made.progress).toMatchObject({ completedLessonIds: ['l1'], lastOpenedLessonId: 'l2' })
  expect(Object.keys(readUnifiedCourseState().lessonDrafts)).toEqual(['made-course/l2'])
  expect(localStorage.getItem('syntax.profile.v1')).toBe(older['syntax.profile.v1'])
  expect(localStorage.getItem(DEVICE_OWNER_KEY)).toBe(older[DEVICE_OWNER_KEY] ?? null)
  // Who is signed in and what this device was shown belong to the address, not to the person.
  expect(localStorage.getItem('syntax.account.v3')).toBeNull()
})

it('adds to what is here already, drops nothing of either, and a second time changes nothing', () => {
  markCourseLessonFinished('made-course', 'l2', 2, '2026-12-30')
  markCourseLessonFinished('here-only', 'a', 3, '2026-12-30')
  localStorage.setItem('syntax.profile.v1', '{"bio":"Mine."}')
  localStorage.setItem(CONFIRMED_KEY, 'as it was here')
  takeKept(older)
  const state = readUnifiedCourseState()
  expect(new Set(state.progress['made-course']!.completedLessonIds)).toEqual(new Set(['l1', 'l2']))
  expect(state.progress['here-only']!.completedLessonIds).toEqual(['a'])
  expect(readLocalLessonActivityRecords()).toHaveLength(3)
  expect(getSiteCourses().courses.map(course => course.id)).toContain('made-course')
  expect(localStorage.getItem('syntax.profile.v1')).toBe('{"bio":"Mine."}')
  expect(localStorage.getItem(CONFIRMED_KEY)).toBe('as it was here')
  const once = everything()
  takeKept(older)
  expect(everything()).toEqual(once)
})

it('leaves a course the account holds to the account, so an old copy never brings a deleted one back', () => {
  const course = JSON.parse(older[SAVED_COURSES_KEY]!)[0]
  localStorage.setItem(SAVED_COURSES_KEY, '[]')
  const there = [{ ...course, id: 'on-account', serverId: 's1' }, { ...course, id: 'not-sent', serverId: 's2', pendingSave: true }, { ...course, id: 'only-there', serverId: undefined }]
  takeKept({ [SAVED_COURSES_KEY]: JSON.stringify(there) })
  expect(JSON.parse(localStorage.getItem(SAVED_COURSES_KEY)!).map((one: { id: string }) => one.id)).toEqual(['not-sent', 'only-there'])
})

it("never shows one person's work to another, and gives it back when they sign in", () => {
  localStorage.setItem(DEVICE_OWNER_KEY, 'lin')
  markCourseLessonFinished('lins-course', 'a', 3)
  const theirs = localStorage.getItem(COURSE_STATE_STORAGE_KEY)
  takeKept({ ...older, [DEVICE_OWNER_KEY]: 'ada' })
  expect(localStorage.getItem(COURSE_STATE_STORAGE_KEY)).toBe(theirs)
  expect(localStorage.getItem(DEVICE_OWNER_KEY)).toBe('lin')
  expect(localStorage.getItem(UNSENT_WORK + 'ada')).not.toBeNull()
  claimDevice('ada')
  expect(readUnifiedCourseState().progress['made-course']!.completedLessonIds).toEqual(['l1'])
  expect(readUnifiedCourseState().progress['lins-course']).toBeUndefined()
})

it('saves all of it or none of it when the browser is full', () => {
  markCourseLessonFinished('here-only', 'a', 3)
  const before = everything()
  const set = Storage.prototype.setItem
  let writes = 0
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
    if (++writes === 4) throw new DOMException('full', 'QuotaExceededError')
    set.call(this, key, value)
  })
  expect(() => takeKept(older)).toThrow('full')
  expect(everything()).toEqual(before)
})

/** Answers for the page over there, as `origin`, once it is asked. */
function answers(origin: string, answer: unknown) {
  const said: unknown[] = []
  const append = document.body.append.bind(document.body)
  vi.spyOn(document.body, 'append').mockImplementation(frame => {
    append(frame as Node)
    const there = (frame as HTMLIFrameElement).contentWindow!
    vi.spyOn(there, 'postMessage').mockImplementation(((word: unknown, to: string) => {
      said.push([word, to])
      if (word === 'syntax:carry') window.dispatchEvent(new MessageEvent('message', { data: answer, origin, source: there }))
    }) as typeof there.postMessage)
    ;(frame as HTMLIFrameElement).dispatchEvent(new Event('load'))
  })
  return said
}

it('asks the other address, takes its answer, and says when everything is safe here', async () => {
  const said = answers(APP, { kept: older, parcel: null })
  expect(await carryOver(APP)).toBe(true)
  expect(getSiteCourses().courses.map(course => course.id)).toContain('made-course')
  expect(said.at(-1)).toEqual(['syntax:carried', APP])
  expect(document.querySelector('iframe')).toBeNull()
})

it('takes nothing from any other site, and opens all the same', async () => {
  vi.useFakeTimers()
  try {
    const said = answers('https://evil.example', { kept: older, parcel: null })
    const opened = carryOver(APP)
    await vi.advanceTimersByTimeAsync(10_000)
    await opened
    expect(everything()).toEqual({})
    expect(said).not.toContainEqual(['syntax:carried', APP])
  } finally {
    vi.useRealTimers()
  }
})

it('takes only the mark off the address, and leaves the rest as it was', () => {
  window.history.replaceState(null, '', '/create?course=a%20b&carry=1#top')
  expect(arrivesWithSaved()).toBe(true)
  expect(window.location.pathname + window.location.search + window.location.hash).toBe('/create?course=a%20b#top')
  expect(arrivesWithSaved()).toBe(false)
})
