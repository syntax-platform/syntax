import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import { getSiteCourses, readCourseProgress, resetSiteExtensionsForTest, setCourseEnabled } from '../courses'
import { saveJustMadeCourse } from '../core/dev/savedWork'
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
const lead = () => screen.queryByTestId('library-banner')?.dataset.courseId ?? null
const openLead = () => fireEvent.click(screen.getByTestId('library-banner-open'))
const opened = () => document.querySelector<HTMLElement>('[data-testid="library-open"]:not([inert]) [data-testid="open-course"]')?.dataset.courseId ?? null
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
  it('has the course you were in over the list and not in it as well, and a press opens any course in the tray', () => {
    open()
    expect(lead()).toBe(PART_WAY)
    expect(rows()).not.toContain(PART_WAY)
    expect(opened()).toBeNull()
    fireEvent.click(row(NOT_STARTED))
    expect(opened()).toBe(NOT_STARTED)
    // The list stays in use: another press on the same one puts it away.
    fireEvent.click(row(NOT_STARTED))
    expect(opened()).toBeNull()
    openLead()
    expect(opened()).toBe(PART_WAY)
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(opened()).toBeNull()
    expect(screen.getByTestId('page-library')).toBeTruthy()
  })

  it('a course just made stays so when it is looked at, and is the one to continue once a lesson is opened', async () => {
    saveCourses()
    saveJustMadeCourse()
    const loc = open()
    const justMade = () => screen.queryByTestId('library-group-just-made')?.textContent ?? ''
    fireEvent.click(row('just-made-tides'))
    expect(opened()).toBe('just-made-tides')
    expect(justMade()).toContain('New')
    fireEvent.click(lessons()[0]!)
    expect(await screen.findByTestId('page-lesson-remake')).toBeTruthy()
    act(() => loc.navigate('/library'))
    await waitFor(() => expect(lead()).toBe('just-made-tides'))
    expect(justMade()).toBe('')
  })

  it('starts the next lesson from the banner in one press', async () => {
    open()
    expect(screen.getByTestId('library-banner-start').textContent).toBe('Continue')
    fireEvent.click(screen.getByTestId('library-banner-start'))
    expect(await screen.findByTestId('page-lesson-remake')).toBeTruthy()
  })

  it('selects several, removes them in one go, and puts them all back on Undo', async () => {
    open()
    fireEvent.click(screen.getByTestId('library-select'))
    // While selecting, the banner's course is in the list like the others.
    expect(lead()).toBeNull()
    expect(rows()).toContain(PART_WAY)
    const all = rows()
    fireEvent.click(row(all[0]!))
    fireEvent.click(row(all[2]!), { shiftKey: true })
    expect(screen.getByTestId('select-bar').textContent).toContain('3 Selected')
    fireEvent.click(screen.getByTestId('select-remove'))
    await waitFor(() => expect(screen.queryByTestId('select-bar')).toBeNull())
    expect(getSiteCourses().courses).toHaveLength(all.length - 3)
    const notice = await screen.findByText(/^3 Courses left your Library/)
    fireEvent.click(within(notice.closest<HTMLElement>('[data-sonner-toast]')!).getByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(getSiteCourses().courses).toHaveLength(all.length))
  })

  it('leads with the next lesson, which opens on one press, and a locked one says what to finish first', async () => {
    const loc = open()
    openLead()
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
    if (lead() === PART_WAY) openLead()
    else fireEvent.click(row(PART_WAY))
    expect(screen.queryByRole('list', { name: 'Lessons' })).toBeNull()
    fireEvent.click(screen.getByTestId('open-course-turn-on'))
    expect(lessons().length).toBeGreaterThan(0)
  })

  it('removes a course, keeps what was finished in it, and puts it back on Undo', async () => {
    open()
    const done = readCourseProgress(PART_WAY).completedLessonIds
    expect(done.length).toBeGreaterThan(0)
    openLead()
    fireEvent.click(screen.getByTestId('course-menu'))
    fireEvent.click(await screen.findByTestId('course-remove'))
    await waitFor(() => expect(lead()).not.toBe(PART_WAY))
    expect(rows()).not.toContain(PART_WAY)
    expect(readCourseProgress(PART_WAY).completedLessonIds).toEqual(done)
    fireEvent.click(within(await screen.findByTestId('site-notice')).getByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(lead()).toBe(PART_WAY))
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
    const chosen = () => screen.getByTestId('library-type-science').getAttribute('aria-pressed')
    const narrowed = rows()
    expect(chosen()).toBe('true')
    // The course you were in stays over it, whatever its type.
    expect(lead()).toBe(PART_WAY)
    expect(narrowed.length).toBeGreaterThan(0)
    act(() => loc.navigate('/create'))
    act(() => loc.navigate('/library'))
    expect(rows()).toEqual(narrowed)
    cleanup()
    open()
    expect(chosen()).toBe('true')
    expect(rows()).toEqual(narrowed)
    fireEvent.click(screen.getByTestId('library-type-science'))
    expect(rows().length).toBeGreaterThan(narrowed.length)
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
    if (lead() === NOT_STARTED) openLead()
    else fireEvent.click(row(NOT_STARTED))
    const first = lessons().find(item => item.hasAttribute('data-next'))!
    expect(first.getAttribute('aria-label')).toContain('Add and Start')
    fireEvent.click(first)
    expect(await screen.findByTestId('page-lesson-remake')).toBeTruthy()
    expect(getSiteCourses().courses.map(course => course.id)).toEqual([NOT_STARTED])
  })
})
