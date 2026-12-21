import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, cleanup, render, screen, within } from '@testing-library/react'
import { LazyMotion, MotionConfig, domAnimation } from 'framer-motion'
import { memoryLocation } from 'wouter/memory-location'
import { resetAccountStoreForTest, syncClerkUser } from '../account'
import { pickNextUp, planHome } from '../home/homePlan'
import type { HomeCourseItem } from '../home/homeData'
import { SiteApp } from './site-app-warm'
import { SiteWithCourses } from './testCourses'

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

describe('What Home shows', () => {
  const going = (id: string, at: number) => course(id, { hasOpenedLesson: true, completedLessons: 1, lastOpenedAt: at })
  const ids = (p: ReturnType<typeof planHome>) => p.courses.map(c => c.id)

  it('leads with the lesson you were in, then lists the rest from the newest added', () => {
    const p = planHome([course('fresh', { installedAt: 99 }), going('was-in', 10), going('newer', 20)])
    expect(p.lead?.course.id).toBe('newer')
    expect(ids(p)).toEqual(['newer', 'was-in', 'fresh'])
  })

  it('picks the newest lesson added when none was opened, and nothing when all are finished', () => {
    expect(pickNextUp([course('old', { installedAt: 1 }), course('new', { installedAt: 9 })])?.id).toBe('new')
    expect(pickNextUp([course('done', { completedLessons: 4 })])).toBeNull()
  })

  it('tells nothing yet from everything finished', () => {
    expect(planHome([]).state).toBe('empty')
    expect(planHome([course('done', { completedLessons: 4 })]).state).toBe('finished')
  })
})

describe('Home and the tab bar in the app', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    resetAccountStoreForTest()
    syncClerkUser({ uid: 'u-home', displayName: 'Sam', firstName: 'Sam', provider: 'clerk' })
  })

  afterEach(() => {
    cleanup()
    localStorage.clear()
    resetAccountStoreForTest()
  })

  it('a new account sees one first lesson to start, and nothing to finish', () => {
    const loc = memoryLocation({ path: '/' })
    render(wrap(<SiteApp channelOverride="dev" routerHook={loc.hook} preloadLibraryOnIdle={false} />))
    expect(screen.getByTestId('home-greeting').textContent).toBe('Welcome, Sam')
    expect(screen.getByTestId('home-lead').textContent).toContain('Start Here')
  })

  it('the lesson tab is there while you are in the lesson, lights the Library, and goes when you leave', () => {
    const loc = memoryLocation({ path: '/library', record: true })
    const first = render(wrap(<SiteWithCourses channelOverride="dev" routerHook={loc.hook} preloadLibraryOnIdle={false} />))
    const nav = () => within(screen.getByTestId('desktop-bar')).getByRole('navigation', { name: 'Main' })
    const phone = () => within(screen.getByTestId('phone-bottom-bar')).getByRole('navigation', { name: 'Main' })
    const lessonTab = () => nav().querySelector('[data-nav-tab="course"]')
    act(() => loc.navigate('/course/sample-modular-clocks'))
    expect(lessonTab()?.getAttribute('aria-current')).toBe('page')
    expect(nav().querySelector('[data-nav-tab="library"]')?.getAttribute('data-parent')).toBe('true')
    expect(phone().querySelector('[data-active]')?.getAttribute('data-nav-tab')).toBe('library')

    // A fresh load on the course has it too.
    first.unmount()
    render(wrap(<SiteWithCourses channelOverride="dev" routerHook={loc.hook} preloadLibraryOnIdle={false} />))
    expect(lessonTab()).toBeTruthy()

    act(() => loc.navigate('/'))
    expect(lessonTab()).toBeNull()
    expect(nav().querySelector('[data-leaving]')).toBeNull()
    expect(nav().querySelector('[data-parent]')).toBeNull()
    expect(screen.queryByRole('button', { name: /^Close / })).toBeNull()
  })

  it('a course lights the tab it was opened from, and none when it came from Community', () => {
    const loc = memoryLocation({ path: '/', record: true })
    render(wrap(<SiteWithCourses channelOverride="dev" routerHook={loc.hook} preloadLibraryOnIdle={false} />))
    const nav = () => within(screen.getByTestId('desktop-bar')).getByRole('navigation', { name: 'Main' })
    const phoneLit = () => within(screen.getByTestId('phone-bottom-bar')).getByRole('navigation', { name: 'Main' }).querySelector('[data-active]')?.getAttribute('data-nav-tab') ?? null
    const parent = () => nav().querySelector('[data-parent]')?.getAttribute('data-nav-tab') ?? null

    act(() => loc.navigate('/course/sample-modular-clocks'))
    expect([parent(), phoneLit()]).toEqual(['home', 'home'])

    act(() => loc.navigate('/settings/community'))
    act(() => loc.navigate('/course/sample-modular-clocks'))
    expect([parent(), phoneLit()]).toEqual([null, null])
  })

  it('the phone bar holds the same tabs as the desktop bar, and no Profile', () => {
    const loc = memoryLocation({ path: '/' })
    render(wrap(<SiteWithCourses channelOverride="dev" routerHook={loc.hook} preloadLibraryOnIdle={false} />))
    const dock = screen.getByTestId('phone-bottom-bar')
    const nav = within(dock).getByRole('navigation', { name: 'Main' })
    expect(within(nav).getAllByRole('link')).toHaveLength(2)
    expect(within(nav).getByRole('link', { name: 'Home' })).toBeTruthy()
    expect(within(nav).getByRole('link', { name: 'Library' })).toBeTruthy()
    expect(within(dock).queryByText('Profile')).toBeNull()
    expect(screen.getByTestId('phone-profile-button')).toBeTruthy()
  })
})
