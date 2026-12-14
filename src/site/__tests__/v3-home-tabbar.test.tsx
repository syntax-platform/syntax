import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { LazyMotion, MotionConfig, domAnimation } from 'framer-motion'
import { memoryLocation } from 'wouter/memory-location'
import { resetAccountStoreForTest, syncClerkUser } from '../account'
import { resetAccountStateForTest } from '../account/accountState'
import { resetStudentStoreForTest } from '../v3/studentStore'
import { SiteApp } from '../SiteApp'
import { daysLeftWords, daysUntilDue, dueSoonList, pickNextUp, type HomeAssignment } from '../home/homeSchool'
import type { HomeCourseItem } from '../home/homeData'
import { DEMO_CLASSES } from '../v3/demoData'
import { OPEN_LESSON_STORAGE_KEY } from '../frame/openLesson'

/*
 * AGREED.md section 2 (Home, R11) and section 6 (tab bar, R2 and R10).
 */

function wrap(node: React.ReactNode) {
  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="always">{node}</MotionConfig>
    </LazyMotion>
  )
}

// Monday 14 December 2026
const MONDAY = new Date(2026, 11, 14, 9)

function course(id: string, over: Partial<HomeCourseItem> = {}): HomeCourseItem {
  return {
    id,
    name: id,
    hue: 'blue',
    art: 'grid' as HomeCourseItem['art'],
    completedLessons: 0,
    totalLessons: 4,
    hasOpenedLesson: false,
    nextLessonId: 'l1',
    nextLessonTitle: 'First',
    nextLessonNumber: 1,
    lastOpenedAt: 0,
    installedAt: 0,
    inLibrary: true,
    ...over,
  }
}

function assignment(c: HomeCourseItem, dueDays: number | null, order: number): HomeAssignment {
  return { key: `${order}`, cls: DEMO_CLASSES[0]!, course: c, dueLabel: dueDays === null ? null : 'Due', dueDays, order }
}

describe('Home school data: due dates and the one thing to do now', () => {
  it('reads the class due words from a Monday', () => {
    expect(daysUntilDue('Due Today', MONDAY)).toBe(0)
    expect(daysUntilDue('Due Monday', MONDAY)).toBe(0)
    expect(daysUntilDue('Due Tomorrow', MONDAY)).toBe(1)
    expect(daysUntilDue('Due Thursday', MONDAY)).toBe(3)
    expect(daysUntilDue('Due Friday', MONDAY)).toBe(4)
    expect(daysUntilDue('Due Next Tuesday', MONDAY)).toBe(8)
    expect(daysUntilDue('Due Next Week', MONDAY)).toBe(7)
    expect(daysUntilDue('No Due Date', MONDAY)).toBeNull()
    expect(daysUntilDue(undefined, MONDAY)).toBeNull()
    expect(daysUntilDue('Due Someday', MONDAY)).toBeNull()
    // From a Saturday, "Next Tuesday" is the coming one, which is already next week.
    expect(daysUntilDue('Due Next Tuesday', new Date(2026, 11, 19))).toBe(3)
    expect(daysLeftWords(0)).toBe('Today')
    expect(daysLeftWords(1)).toBe('Tomorrow')
    expect(daysLeftWords(4)).toBe('4 Days')
  })

  it('puts work due within three days before the lesson you were in, then opened, then assigned, then installed', () => {
    const opened = course('opened', { hasOpenedLesson: true, completedLessons: 1, lastOpenedAt: 50 })
    const dueSoon = course('due-soon')
    const dueLater = course('due-later')
    const installed = course('installed', { installedAt: 10 })

    const pick = pickNextUp({ assignments: [assignment(dueLater, 6, 0), assignment(dueSoon, 2, 1)], installed: [opened, installed] })
    expect(pick?.course.id).toBe('due-soon')
    expect(pick?.reason).toBe('due')

    expect(pickNextUp({ assignments: [assignment(dueLater, 6, 0)], installed: [opened, installed] })?.course.id).toBe('opened')
    expect(pickNextUp({ assignments: [assignment(dueLater, 6, 0)], installed: [installed] })?.course.id).toBe('due-later')
    expect(pickNextUp({ assignments: [], installed: [installed] })?.course.id).toBe('installed')
    const finished = course('done', { completedLessons: 4 })
    expect(pickNextUp({ assignments: [assignment(finished, 0, 0)], installed: [finished] })).toBeNull()
  })

  it('lists Due Soon soonest first, once per lesson, without the Next Up lesson or finished work', () => {
    const a = course('a')
    const b = course('b')
    const done = course('done', { completedLessons: 4 })
    const list = dueSoonList(
      [assignment(b, 5, 0), assignment(a, 1, 1), assignment(a, 3, 2), assignment(done, 0, 3), assignment(course('none'), null, 4)],
      'lead',
    )
    expect(list.map(x => [x.course.id, x.dueDays])).toEqual([
      ['a', 1],
      ['b', 5],
    ])
    expect(dueSoonList([assignment(a, 1, 0)], 'a')).toEqual([])
  })
})

describe('Home and the tab bar in the app', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    resetAccountStoreForTest()
    resetAccountStateForTest()
    syncClerkUser({ uid: 'u-home', displayName: 'Sam', firstName: 'Sam', provider: 'clerk' })
  })

  afterEach(() => {
    cleanup()
    localStorage.clear()
    resetStudentStoreForTest()
    resetAccountStoreForTest()
  })

  it('day one after joining a school: Your Classes rows instead of rings, the school under the greeting, Next Up is class work', () => {
    resetStudentStoreForTest({
      onboardingDone: true,
      mode: 'school',
      joinedSchoolIds: ['study-academy'],
      gradesBySchool: { 'study-academy': 'Grade 10' },
      joinedClassIds: ['ea-math-10', 'ea-science-10'],
    })
    const loc = memoryLocation({ path: '/', record: true })
    render(wrap(<SiteApp channelOverride="dev" routerHook={loc.hook} samplesOverride={false} preloadLibraryOnIdle={false} />))

    const home = screen.getByTestId('page-home')
    expect(home.getAttribute('data-day-one')).toBe('true')
    expect(within(home).getByTestId('home-greeting').textContent).toContain('Welcome, Sam')
    // The crest draws its letters but is hidden from screen readers; the line reads as the school's name.
    expect(within(home).getByTestId('home-school-line').textContent).toContain('Study Academy')
    const classes = within(home).getByTestId('home-your-classes')
    expect(within(classes).getByTestId('home-class-row-ea-math-10').textContent).toContain('Teacher A')
    expect(classes.textContent).not.toContain('%')
    expect(within(home).queryByTestId('home-class-progress')).toBeNull()
    expect(within(home).queryByTestId('home-stats-island')).toBeNull()
    expect(within(home).queryByTestId('home-try-next')).toBeNull()
    // Next Up names its class and teacher; Due Soon sits beside it.
    expect(within(home).getByTestId('home-lead-class').textContent).toMatch(/(Math · Teacher A|Science · Teacher B)/)
    expect(within(home).getByTestId('home-due-soon')).toBeTruthy()

    // A Your Classes row opens its class.
    fireEvent.click(within(classes).getByTestId('home-class-row-ea-math-10'))
    expect(loc.history?.at(-1)).toBe('/school/study-academy/class/ea-math-10')
  })

  it('a new account with nothing shows the two ways in and four lessons to try, and Pick Some Lessons adds lessons to Home', () => {
    resetStudentStoreForTest({ onboardingDone: true, mode: 'solo' })
    const loc = memoryLocation({ path: '/' })
    render(wrap(<SiteApp channelOverride="dev" routerHook={loc.hook} samplesOverride={false} preloadLibraryOnIdle={false} />))

    expect(screen.getByTestId('home-first-step')).toBeTruthy()
    expect(screen.queryByTestId('home-lead')).toBeNull()
    expect(within(screen.getByTestId('home-first-step-join')).getByText('Recommended')).toBeTruthy()
    const tryRow = screen.getByTestId('home-new-try')
    expect(within(tryRow).getByText('Try a Lesson')).toBeTruthy()
    expect(tryRow.querySelectorAll('[data-testid^="course-card-"]').length).toBeGreaterThan(0)
    expect(tryRow.querySelectorAll('[data-testid^="course-card-"]').length).toBeLessThanOrEqual(4)
    fireEvent.click(screen.getByTestId('home-first-step-add'))
    const picker = screen.getByTestId('home-lesson-picker')
    const add = within(picker).getByTestId('home-pick-add')
    expect(add.getAttribute('aria-disabled')).toBe('true')
    const first = within(picker).getAllByRole('button', { pressed: false })[0]!
    fireEvent.click(first)
    expect(first.getAttribute('aria-pressed')).toBe('true')
    expect(add.textContent).toBe('Add 1 Lesson')
    fireEvent.click(add)
    expect(screen.queryByTestId('home-first-step')).toBeNull()
    expect(screen.queryByTestId('home-new-try')).toBeNull()
    expect(screen.getByTestId('home-lead')).toBeTruthy()
  })

  it('the lesson bubble stays after leaving the lesson, survives a reload, and × closes it', () => {
    resetStudentStoreForTest({
      onboardingDone: true,
      mode: 'school',
      joinedSchoolIds: ['study-academy'],
      joinedClassIds: ['ea-math-10'],
    })
    const loc = memoryLocation({ path: '/school/study-academy', record: true })
    const first = render(wrap(<SiteApp channelOverride="dev" routerHook={loc.hook} samplesOverride={true} preloadLibraryOnIdle={false} />))
    act(() => loc.navigate('/course/sample-modular-clocks'))
    const bar = () => screen.getByTestId('desktop-bar')
    const nav = () => within(bar()).getByRole('navigation', { name: 'Main' })
    // It grows out of the school tab, which stays lit.
    expect(nav().querySelector('.sx-tab-item-course')).toBeTruthy()
    act(() => loc.navigate('/'))
    expect(nav().querySelector('.sx-tab-item-course')).toBeTruthy()
    expect(nav().querySelector('[data-nav-tab="school:study-academy"]')?.getAttribute('data-parent')).toBe('true')
    expect(JSON.parse(localStorage.getItem(OPEN_LESSON_STORAGE_KEY) ?? 'null')?.parent).toBe('school:study-academy')

    // A fresh load keeps it.
    first.unmount()
    render(wrap(<SiteApp channelOverride="dev" routerHook={loc.hook} samplesOverride={true} preloadLibraryOnIdle={false} />))
    expect(nav().querySelector('.sx-tab-item-course')).toBeTruthy()

    // × closes it and Home stays.
    fireEvent.click(within(nav()).getByTestId('course-tab-close'))
    expect(screen.getByTestId('page-home')).toBeTruthy()
    expect(localStorage.getItem(OPEN_LESSON_STORAGE_KEY)).toBeNull()
  })

  it('the phone bar holds Home and the full school name, Installed apart, and no Profile', () => {
    resetStudentStoreForTest({
      onboardingDone: true,
      mode: 'school',
      joinedSchoolIds: ['study-academy'],
      joinedClassIds: ['ea-math-10'],
    })
    const loc = memoryLocation({ path: '/' })
    render(wrap(<SiteApp channelOverride="dev" routerHook={loc.hook} samplesOverride={true} preloadLibraryOnIdle={false} />))
    const dock = screen.getByTestId('phone-bottom-bar')
    const nav = within(dock).getByRole('navigation', { name: 'Main' })
    expect(within(nav).getAllByRole('link')).toHaveLength(2)
    expect(within(nav).getByRole('link', { name: 'Home' })).toBeTruthy()
    expect(within(nav).getByRole('link', { name: 'Study Academy' })).toBeTruthy()
    expect(within(dock).getByTestId('phone-installed-bubble').textContent).toBe('Installed')
    expect(within(dock).queryByText('Profile')).toBeNull()
    expect(screen.getByTestId('phone-profile-button')).toBeTruthy()
  })
})
