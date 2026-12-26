import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { coverPages, recordCourseProgressOpened, tellLesson, tellPagesLater, tellPagesNow, useCoursesForLesson, useSiteCourses } from './index'
import { installOfficialCourseById } from './installCourse'
import type { SiteCourseSourceSnapshot } from './types'

const ID = 'sample-boolean-circuits'
const has = (snapshot: SiteCourseSourceSnapshot) => snapshot.courses.some(course => course.id === ID)

function both() {
  const pages = vi.fn(useSiteCourses)
  const lesson = renderHook(useCoursesForLesson)
  const page = renderHook(pages)
  pages.mockClear()
  return { lesson: () => has(lesson.result.current), page: () => has(page.result.current), pageDrawn: pages }
}

function press() {
  tellPagesLater()
  installOfficialCourseById(ID)
  recordCourseProgressOpened(ID)
}

afterEach(() => {
  act(tellPagesNow)
  vi.useRealTimers()
  localStorage.clear()
})

it('tells the lesson that opens of its course before the pages it covers', () => {
  const seen = both()
  act(press)
  expect([seen.lesson(), seen.page()]).toEqual([false, false])
  act(tellLesson)
  expect([seen.lesson(), seen.page()]).toEqual([true, false])
  expect(seen.pageDrawn).not.toHaveBeenCalled()
  act(tellPagesNow)
  expect([seen.lesson(), seen.page()]).toEqual([true, true])
})

it('tells the pages by itself when no lesson came', () => {
  vi.useFakeTimers()
  const seen = both()
  act(press)
  act(() => void vi.advanceTimersByTime(250))
  expect([seen.lesson(), seen.page()]).toEqual([true, true])
})

it('starts the wait over for the next press', () => {
  const seen = both()
  act(press)
  act(tellLesson)
  act(tellPagesNow)
  act(() => { tellPagesLater(); recordCourseProgressOpened(ID, 'another') })
  act(tellLesson)
  expect(seen.lesson()).toBe(true)
})

it('leaves the pages under a lesson alone until a quiet moment, or until it is left', () => {
  vi.useFakeTimers()
  vi.stubGlobal('requestIdleCallback', (run: () => void) => window.setTimeout(run, 1))
  const seen = both()
  const uncover = coverPages()
  act(() => { installOfficialCourseById(ID) })
  expect([seen.lesson(), seen.page()]).toEqual([true, false])
  act(() => void vi.advanceTimersByTime(4000))
  expect(seen.page()).toBe(true)
  seen.pageDrawn.mockClear()
  act(() => recordCourseProgressOpened(ID, 'another'))
  expect(seen.pageDrawn).not.toHaveBeenCalled()
  act(uncover)
  expect(seen.pageDrawn).toHaveBeenCalled()
  vi.unstubAllGlobals()
})
