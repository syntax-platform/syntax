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
/** At the real address, for what Back leads out of. */
function openForReal() {
  window.history.replaceState(null, '', '/library')
  render(<SiteWithCourses channelOverride="dev" />)
}
const rows = () => screen.queryAllByTestId('library-course-row').map(row => row.dataset.courseId!)
const row = (id: string) => screen.getAllByTestId('library-course-row').find(item => item.dataset.courseId === id)!
const lead = () => screen.queryByTestId('library-first')?.dataset.courseId ?? null
/** Opens what is shut, so every course is in the list. */
const unfold = () => { for (const id of ['older', 'finished']) { const fold = screen.queryByTestId(`library-fold-${id}`); if (fold?.getAttribute('aria-expanded') === 'false') fireEvent.click(fold) } }
const more = (id: string) => { fireEvent.click(screen.getByTestId('library-more')); fireEvent.click(screen.getByTestId(id)) }
const openLead = () => fireEvent.click(screen.getByTestId('library-first-open'))
const opened = () => document.querySelector<HTMLElement>('[data-testid="library-open"]:not([inert]) [data-testid="open-course"]')?.dataset.courseId ?? null
const lessons = () => within(screen.getByRole('list', { name: 'Lessons' })).getAllByTestId(/^open-lesson-/)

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

  it('a course just made is near the top, and is the one you were doing once a lesson is opened', async () => {
    saveCourses()
    saveJustMadeCourse()
    const loc = open()
    expect(rows()[0]).toBe('just-made-tides')
    expect(row('just-made-tides').textContent).toContain('Recently Added')
    fireEvent.click(row('just-made-tides'))
    expect(opened()).toBe('just-made-tides')
    fireEvent.click(lessons()[0]!)
    expect(await screen.findByTestId('page-lesson-remake')).toBeTruthy()
    act(() => loc.navigate('/library'))
    await waitFor(() => expect(lead()).toBe('just-made-tides'))
    expect(screen.getByTestId('library-first').textContent).toContain('Last Played')
  })

  it('starts the next lesson of the course you were in, in one press', async () => {
    open()
    expect(screen.getByTestId('library-first-start').textContent).toBe('Continue')
    fireEvent.click(screen.getByTestId('library-first-start'))
    expect(await screen.findByTestId('page-lesson-remake')).toBeTruthy()
  })

  it('opens what is shut and shuts it again, and a course in there opens like any other', () => {
    open()
    const before = rows()
    const fold = screen.getByTestId('library-fold-finished')
    expect(fold.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(fold)
    const more = rows().filter(id => !before.includes(id))
    expect(more).toHaveLength(Number(fold.querySelector('small')!.textContent))
    fireEvent.click(row(more[0]!))
    expect(opened()).toBe(more[0])
    fireEvent.click(fold)
    expect(fold.getAttribute('aria-expanded')).toBe('false')
  })

  it('has the recent courses open and the others shut, and keeps what somebody shuts', async () => {
    const loc = open()
    const shown = (id: string) => screen.getByTestId(`library-fold-${id}`).getAttribute('aria-expanded')
    expect([shown('recent'), shown('finished')]).toEqual(['true', 'false'])
    fireEvent.click(screen.getByTestId('library-fold-recent'))
    await waitFor(() => expect(rows()).toEqual([]))
    act(() => loc.navigate('/settings'))
    act(() => loc.navigate('/library'))
    expect(shown('recent')).toBe('false')
    fireEvent.click(screen.getByTestId('library-fold-recent'))
    expect(rows().length).toBeGreaterThan(0)
  })

  it('shows all courses as icons, remembers it, and goes back to the list in the same place', async () => {
    open()
    const first = lead()!
    more('library-show-all')
    expect(lead()).toBeNull()
    expect(rows()[0]).toBe(first)
    expect(row(first).textContent).toContain('Last Played')
    cleanup()
    open()
    expect(lead()).toBeNull()
    fireEvent.click(row(first))
    expect(opened()).toBe(first)
    fireEvent.click(screen.getByTestId('library-more'))
    expect(screen.getByTestId('library-show-all').getAttribute('aria-checked')).toBe('true')
    fireEvent.click(screen.getByTestId('library-show-all'))
    expect(lead()).toBe(first)
  })

  it('chooses several, asks, removes them in one go, and puts them all back on Undo', async () => {
    openForReal()
    unfold()
    // Nothing to tick until somebody chose to remove.
    expect(document.querySelector('.sx-select-mark')).toBeNull()
    more('library-remove')
    expect((await screen.findByTestId('select-bar')).textContent).toContain('Remove Courses')
    // While choosing, the large one is in the list like the others.
    expect(lead()).toBeNull()
    expect(rows()).toContain(PART_WAY)
    const all = rows()
    fireEvent.click(row(all[0]!))
    fireEvent.click(row(all[2]!), { shiftKey: true })
    expect(screen.getByTestId('select-bar').textContent).toContain('3 Selected')
    fireEvent.click(screen.getByTestId('select-remove'))
    expect(getSiteCourses().courses).toHaveLength(all.length)
    fireEvent.click(within(await screen.findByTestId('library-remove-question')).getByRole('button', { name: 'Remove' }))
    await waitFor(() => expect(screen.queryByTestId('select-bar')).toBeNull())
    expect(getSiteCourses().courses).toHaveLength(all.length - 3)
    const notice = await screen.findByText(/^3 Courses left your Library/)
    fireEvent.click(within(notice.closest<HTMLElement>('[data-sonner-toast]')!).getByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(getSiteCourses().courses).toHaveLength(all.length))
  })

  it('Escape, Cancel and the way back all end choosing, with nothing removed', async () => {
    openForReal()
    const courses = getSiteCourses().courses.length
    const choose = async () => { more('library-remove'); await screen.findByTestId('select-bar'); fireEvent.click(row(rows()[0]!)) }
    for (const end of [() => fireEvent.keyDown(document.body, { key: 'Escape' }), () => fireEvent.click(screen.getByTestId('select-stop')), () => window.history.back()]) {
      await choose()
      expect(screen.getByTestId('select-bar').textContent).toContain('1 Selected')
      end()
      await waitFor(() => expect(screen.queryByTestId('select-bar')).toBeNull())
      expect(document.querySelector('.sx-select-mark')).toBeNull()
    }
    expect(getSiteCourses().courses).toHaveLength(courses)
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
    unfold()
    fireEvent.click(row(PART_WAY))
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
    const chosen = () => screen.getByTestId('library-subject-science').getAttribute('aria-selected')
    const narrowed = [lead(), ...rows()]
    expect(chosen()).toBe('true')
    expect(lead()).not.toBeNull()
    act(() => loc.navigate('/create'))
    act(() => loc.navigate('/library'))
    expect([lead(), ...rows()]).toEqual(narrowed)
    cleanup()
    open()
    expect(chosen()).toBe('true')
    expect([lead(), ...rows()]).toEqual(narrowed)
    fireEvent.click(screen.getByTestId('library-subject-all'))
    expect(lead()).toBe(PART_WAY)
  })

  it('with nothing added offers Syntax’s own courses, and starting one adds it', async () => {
    signInTestPerson()
    const loc = memoryLocation({ path: '/library', record: true })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} />)
    expect(rows().length).toBeGreaterThan(3)
    fireEvent.click(row(NOT_STARTED))
    const first = lessons().find(item => item.hasAttribute('data-next'))!
    expect(first.getAttribute('aria-label')).toContain('Add and Start')
    fireEvent.click(first)
    expect(await screen.findByTestId('page-lesson-remake')).toBeTruthy()
    expect(getSiteCourses().courses.map(course => course.id)).toEqual([NOT_STARTED])
  })
})
