import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { openDevHome } from '../../__tests__/devHome'
import { readCourseProgress } from '../../courses'
import { hasUnsavedCourses } from '../../courses/account'
import { realCourses } from '../../courses/realCourses'
import { readSavedCourses } from '../../courses/saved'
import { loadSitePrefs, saveSitePrefs } from '../../settings/settingsModel'
import { hasPart } from '../channel'
import { isLabEnabled } from '../labs'
import { startNewDevAccount } from '../auth/devAccount'
import type { DevSetup } from './devSetup'
import { setUpPage } from './setUpPage'

const clocks = realCourses().get('sample-modular-clocks')!
const mine = { ...clocks, id: 'mine', name: 'Mine' }
const lesson = clocks.lessons[2]!

/** A fresh page of Dev at an address. One that starts again never answers, as the real one is gone by then. */
async function open(address: string, setup: DevSetup | undefined): Promise<void> {
  window.history.replaceState(null, '', address)
  window.syntaxDevSetup = setup
  await Promise.race([setUpPage(), new Promise(resolve => setTimeout(resolve, 60))])
}

let close = () => {}
beforeEach(() => {
  localStorage.clear()
  close = openDevHome()
  vi.stubEnv('VITE_SYNTAX_DEV_HOME', '1')
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(mine))))
})
afterEach(() => {
  delete window.syntaxDevSetup
  close()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

it('takes on what was chosen once, and leaves what a person changes after that', async () => {
  const setup: DevSetup = { chosen: { questionSide: 'top', assignments: true, versionSwitch: true }, courses: {} }
  await open('/', setup)
  expect(loadSitePrefs().questionSide).toBe('top')
  expect(isLabEnabled('assignments')).toBe(true)
  expect(hasPart('versionSwitch', 'dev')).toBe(true)
  saveSitePrefs({ ...loadSitePrefs(), questionSide: 'right' })
  await open('/', setup)
  expect(loadSitePrefs().questionSide).toBe('right')
  // A state starts a new account with every setting as it starts, and the checkout's own come back.
  startNewDevAccount()
  await open('/', setup)
  expect(loadSitePrefs().questionSide).toBe('top')
  await open('/', { chosen: {}, courses: {} })
  expect(loadSitePrefs().questionSide).toBe('left')
  expect(isLabEnabled('assignments')).toBe(false)
})

it('opens any lesson of a course put in Dev on any page, and never sends the course to the account', async () => {
  await open(`/course/mine/lesson/${lesson.id}?page=3`, { chosen: {}, courses: { mine: 'one' } })
  expect(readSavedCourses().map(course => course.name)).toEqual(['Mine'])
  expect(readCourseProgress('mine').lastOpenedLessonId).toBe(lesson.id)
  expect(hasUnsavedCourses()).toBe(false)
  await open('/', { chosen: {}, courses: {} })
  expect(readSavedCourses()).toEqual([])
})

it("adds one of Syntax's own for a link to its lesson, unless links are to ask first", async () => {
  const address = `/course/${clocks.id}/lesson/${lesson.id}`
  await open(address, { chosen: { lessonLinksAsk: true }, courses: {} })
  expect(readSavedCourses()).toEqual([])
  await open(address, { chosen: { lessonLinksAsk: true }, courses: {} })
  expect(readSavedCourses()).toEqual([])
  await open(address, { chosen: {}, courses: {} })
  expect(readSavedCourses().map(course => course.id)).toEqual([clocks.id])
})

it('opens a lesson on its page where there is no checkout behind it, as in a packed copy', async () => {
  await open(`/course/${clocks.id}/lesson/${lesson.id}?page=2`, undefined)
  expect(readSavedCourses().map(course => course.id)).toEqual([clocks.id])
  expect(readCourseProgress(clocks.id).lastOpenedLessonId).toBe(lesson.id)
})
