import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import { getSiteCourses, readCourseProgress, resetSiteExtensionsForTest, setCourseEnabled } from '../courses'
import { SiteApp } from '../__tests__/site-app-warm'
import { saveCourses, signInTestPerson, SiteWithCourses } from '../__tests__/testCourses'

const PART_WAY = 'sample-boolean-circuits'
const NOT_STARTED = 'sample-orbits-and-gravity'

function open(path = '/library', searchPath?: string) {
  const loc = memoryLocation({ path, searchPath, record: true })
  render(<SiteWithCourses channelOverride="dev" routerHook={loc.hook} />)
  return loc
}
const rows = () => screen.queryAllByTestId('library-course-row').map(row => row.dataset.courseId!)
const row = (id: string) => screen.getAllByTestId('library-course-row').find(item => item.dataset.courseId === id)!
const opened = () => screen.queryByTestId('open-course')?.dataset.courseId ?? null
const lessons = () => within(screen.getByRole('list', { name: 'Lessons' })).getAllByTestId(/^open-lesson-/)
const typed = (words: string) => fireEvent.change(screen.getByTestId('library-search'), { target: { value: words } })

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  resetSiteExtensionsForTest()
  window.scrollTo = vi.fn()
})
afterEach(cleanup)

describe('The Library', () => {
  it('opens with the course you were in, and a press on another opens that one, one at a time', () => {
    open()
    expect(opened()).toBe(PART_WAY)
    fireEvent.click(row(NOT_STARTED))
    expect(opened()).toBe(NOT_STARTED)
    expect(screen.getAllByTestId('open-course')).toHaveLength(1)
    // Pressed again in a narrow window it shuts.
    fireEvent.click(row(NOT_STARTED))
    expect(opened()).toBeNull()
    // It stays shut for the visit, which the next test is part of.
    fireEvent.click(row(PART_WAY))
    expect(opened()).toBe(PART_WAY)
  })

  it('leads with the next lesson, which opens on one press, and a locked one says what to finish first', async () => {
    const loc = open()
    const next = lessons().find(item => item.hasAttribute('data-next'))!
    expect(next.getAttribute('aria-label')).toMatch(/^Continue: Lesson 3, /)
    expect(next.getAttribute('href')).toBe(`/course/${PART_WAY}/lesson/${next.dataset.testid!.replace('open-lesson-', '')}`)
    const locked = lessons().find(item => item.dataset.standing === 'locked')!
    expect(locked.tagName).toBe('BUTTON')
    fireEvent.click(locked, { metaKey: true })
    expect(loc.history).toEqual(['/library'])
    expect((await screen.findByTestId('site-notice')).textContent).toContain('and this one opens')
    fireEvent.click(next)
    expect(await screen.findByTestId('page-lesson-remake')).toBeTruthy()
    // The bar sleeps meanwhile: still made, and not to be seen or reached.
    expect(getComputedStyle(screen.getByTestId('shell-bar')).display).toBe('none')
  })

  it('a link to a course opens it here, and leaves a clean address', async () => {
    const loc = open(`/course/${NOT_STARTED}`)
    await waitFor(() => expect(opened()).toBe(NOT_STARTED))
    expect(loc.history!.at(-1)).toMatch(/^\/library\??$/)
  })

  it('a course that is turned off shows no lessons, and turns back on', () => {
    saveCourses()
    setCourseEnabled(PART_WAY, false)
    open()
    fireEvent.click(row(PART_WAY))
    if (opened() !== PART_WAY) fireEvent.click(row(PART_WAY))
    expect(screen.queryByRole('list', { name: 'Lessons' })).toBeNull()
    fireEvent.click(screen.getByTestId('open-course-turn-on'))
    expect(lessons().length).toBeGreaterThan(0)
  })

  it('removes a course, keeps what was finished in it, and puts it back on Undo', async () => {
    open()
    const done = readCourseProgress(PART_WAY).completedLessonIds
    expect(done.length).toBeGreaterThan(0)
    fireEvent.click(screen.getByTestId('course-menu'))
    fireEvent.click(await screen.findByTestId('course-remove'))
    await waitFor(() => expect(rows()).not.toContain(PART_WAY))
    expect(readCourseProgress(PART_WAY).completedLessonIds).toEqual(done)
    fireEvent.click(within(await screen.findByTestId('site-notice')).getByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(rows()).toContain(PART_WAY))
    expect(getSiteCourses().courses.find(course => course.id === PART_WAY)!.progress.completedLessonIds).toEqual(done)
  })

  it('goes up and down the list with the arrow keys', () => {
    open()
    const [first, second] = rows()
    row(first!).focus()
    fireEvent.keyDown(row(first!), { key: 'ArrowDown' })
    expect(document.activeElement).toBe(row(second!))
    fireEvent.keyDown(row(second!), { key: 'ArrowUp' })
    expect(document.activeElement).toBe(row(first!))
  })

  it('a subject chosen stays for the visit, on other pages and after opening Syntax again in this tab', () => {
    const loc = open('/library', 'subject=Science')
    const chosen = () => screen.getByTestId('library-filter').getAttribute('aria-label')
    const narrowed = rows()
    expect(chosen()).toBe('Filter: Science')
    expect(narrowed.length).toBeGreaterThan(0)
    act(() => loc.navigate('/community'))
    act(() => loc.navigate('/library'))
    expect(rows()).toEqual(narrowed)
    cleanup()
    open()
    expect(chosen()).toBe('Filter: Science')
    expect(rows()).toEqual(narrowed)
  })

  it('searches the words inside lessons, shows what you could add apart, and says when there is nothing', () => {
    open()
    const all = rows().length
    typed('wire')
    expect(rows()).toContain(PART_WAY)
    expect(rows().length).toBeLessThan(all)
    typed('zzqx')
    expect(rows()).toEqual([])
    fireEvent.click(screen.getByTestId('library-clear-filter'))
    expect(rows()).toHaveLength(all)
  })

  it('with nothing added offers Syntax’s own courses, narrowed by a search, and starting one adds it', async () => {
    signInTestPerson()
    const loc = memoryLocation({ path: '/library', record: true })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} />)
    const all = rows().length
    expect(all).toBeGreaterThan(3)
    typed('orbit')
    expect(rows()).toContain(NOT_STARTED)
    expect(rows().length).toBeLessThan(all)
    typed('')
    fireEvent.click(row(NOT_STARTED))
    if (opened() !== NOT_STARTED) fireEvent.click(row(NOT_STARTED))
    const first = lessons().find(item => item.hasAttribute('data-next'))!
    expect(first.getAttribute('aria-label')).toContain('Add and Start')
    fireEvent.click(first)
    expect(await screen.findByTestId('page-lesson-remake')).toBeTruthy()
    expect(getSiteCourses().courses.map(course => course.id)).toEqual([NOT_STARTED])
  })
})
