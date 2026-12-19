import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { LazyMotion, MotionConfig, domAnimation } from 'framer-motion'
import { memoryLocation } from 'wouter/memory-location'
import { resetAccountStoreForTest, syncClerkUser } from '../account'
import { resetAccountStateForTest } from '../account/accountState'
import { readInstalledExtensions } from '../courses'
import { DUE_ROWS, planHome } from '../home/homePlan'
import { resetStudentStoreForTest } from '../v3/studentStore'
import { SiteApp } from '../SiteApp'
import { daysLeftWords, daysUntilDue, dueSoonList, pickNextUp, type HomeAssignment } from '../home/homeSchool'
import type { HomeCourseItem } from '../home/homeData'
import { DEMO_CLASSES } from '../v3/demoData'
import { OPEN_LESSON_STORAGE_KEY } from '../frame/openLesson'
import { turnSchoolOn } from './schoolOn'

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

describe('What Home shows', () => {
  const going = (id: string, at: number) => course(id, { hasOpenedLesson: true, completedLessons: 1, lastOpenedAt: at })
  const plan = (over: Partial<Parameters<typeof planHome>[0]>) =>
    planHome({ installed: [], assignments: [], offline: false, ...over })
  const ids = (p: ReturnType<typeof planHome>) => p.courses.map(c => c.id)

  it('leads with class work due now, lists the rest as due, and lists every course for the picker', () => {
    const lead = course('lead')
    const due = going('due', 90)
    const later = course('later')
    const p = plan({
      installed: [going('old', 10), going('new', 20), course('mine'), due],
      assignments: [assignment(lead, 0, 0), assignment(due, 5, 1), assignment(later, null, 2)],
    })
    expect(p.lead?.course.id).toBe('lead')
    expect(p.due.map(row => row.course.id)).toEqual(['due'])
    // The lesson you were in first, then class work, then your own from the newest.
    expect(ids(p)).toEqual(['due', 'new', 'old', 'lead', 'later', 'mine'])
  })

  it('leads with the course picked in the course picker', () => {
    const p = plan({ installed: [going('was-in', 10), course('other')], chosenId: 'other' })
    expect(p.lead?.course.id).toBe('other')
    expect(plan({ installed: [going('was-in', 10)], chosenId: 'gone' }).lead?.course.id).toBe('was-in')
  })

  it('on your own leads with the lesson you were in, and has nothing due', () => {
    const p = plan({ installed: [course('fresh', { installedAt: 99 }), going('was-in', 10)] })
    expect(p.lead?.course.id).toBe('was-in')
    expect(p.due).toEqual([])
    expect(ids(p)).toEqual(['was-in', 'fresh'])
  })

  it('says what it cannot open offline, and finds one it can', () => {
    const far = going('far', 90)
    const p = plan({ installed: [{ ...far, needsConnection: true }, going('near', 10)], offline: true })
    expect(p.lead).toMatchObject({ course: { id: 'near' }, unavailable: false })
    expect(plan({ installed: [{ ...far, needsConnection: true }], offline: true }).lead?.unavailable).toBe(true)
  })

  it('tells nothing yet from everything finished', () => {
    expect(plan({}).state).toBe('empty')
    expect(plan({ installed: [course('done', { completedLessons: 4 })] }).state).toBe('finished')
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

  it('day one after joining a school: the school under the greeting, Next Up is class work, what is due beside it', () => {
    turnSchoolOn()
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
    expect(within(home).getByTestId('home-greeting').textContent).toBe('Welcome, Sam')
    expect(within(home).getByText('The Study Academy')).toBeTruthy()
    expect(home.textContent).not.toContain('%')
    // Next Up names its class; what else is due stands in the side column as flat rows.
    expect(within(home).getByTestId('home-lead-class').textContent).toMatch(/in (Math|Science)$/)
    const side = within(home).getByRole('complementary', { name: 'Due Soon' })
    const rows = within(side).getAllByTestId(/^home-due-row-/)
    expect(rows.length).toBeGreaterThan(0)
    expect(rows.length).toBeLessThanOrEqual(DUE_ROWS)
    expect(side.querySelector('.sx-key-choice, .sx-island')).toBeNull()

    // A row opens its lesson, and the lesson is now on this device.
    const id = rows[0]!.getAttribute('data-testid')!.replace('home-due-row-', '')
    fireEvent.click(within(rows[0]!).getByRole('link'))
    expect(loc.history?.at(-1)).toMatch(new RegExp(`^/course/${id}/lesson/`))
    expect(readInstalledExtensions().some(record => record.id === id)).toBe(true)
  })

  it('a new account with nothing shows two ways in and nothing else, and Pick Some Lessons adds lessons to Home', () => {
    turnSchoolOn()
    resetStudentStoreForTest({ onboardingDone: true, mode: 'solo' })
    const loc = memoryLocation({ path: '/' })
    render(wrap(<SiteApp channelOverride="dev" routerHook={loc.hook} samplesOverride={false} preloadLibraryOnIdle={false} />))

    expect(screen.getByTestId('home-first-step')).toBeTruthy()
    expect(screen.queryByTestId('home-lead')).toBeNull()
    expect(within(screen.getByTestId('page-home')).getAllByRole('button')).toHaveLength(2)
    expect(screen.queryAllByTestId(/^course-card-/)).toHaveLength(0)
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
    expect(screen.getByTestId('home-lead')).toBeTruthy()
  })

  it('the lesson bubble stays after leaving the lesson, survives a reload, and × closes it', () => {
    turnSchoolOn()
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

  it('the phone bar holds the same tabs as the desktop bar, and no Profile', () => {
    turnSchoolOn()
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
    expect(within(nav).getAllByRole('link')).toHaveLength(3)
    expect(within(nav).getByRole('link', { name: 'Home' })).toBeTruthy()
    expect(within(nav).getByRole('link', { name: 'The Study Academy' })).toBeTruthy()
    expect(within(nav).getByRole('link', { name: 'Library' })).toBeTruthy()
    expect(within(dock).queryByText('Profile')).toBeNull()
    expect(screen.getByTestId('phone-profile-button')).toBeTruthy()
  })
})
