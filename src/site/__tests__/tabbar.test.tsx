import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { saveCourses } from './testCourses'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { LazyMotion, MotionConfig, domAnimation } from 'framer-motion'
import { memoryLocation } from 'wouter/memory-location'
import { resetAccountStoreForTest, syncClerkUser } from '../account'
import { SiteApp } from './site-app-warm'

function wrap(node: React.ReactNode) {
  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="always">{node}</MotionConfig>
    </LazyMotion>
  )
}

describe('The tab bar', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    resetAccountStoreForTest()
    syncClerkUser({ uid: 'u-tab', displayName: 'Sam', firstName: 'Sam', provider: 'clerk' })
  })

  afterEach(() => {
    cleanup()
    localStorage.clear()
    resetAccountStoreForTest()
  })

  const open = (path: string) => {
    const loc = memoryLocation({ path, record: true })
    render(wrap(<SiteApp channelOverride="dev" routerHook={loc.hook} preloadLibraryOnIdle={false} />))
    return { loc, nav: within(screen.getByTestId('desktop-bar')).getByRole('navigation', { name: 'Main' }) }
  }
  const names = (nav: HTMLElement) => within(nav).getAllByRole('link').map(link => link.textContent)

  it('shows Home and Library', () => {
    expect(names(open('/').nav)).toEqual(['Home', 'Library'])
  })

  it('opens the Library from the old Installed address', () => {
    const { loc, nav } = open('/installed')
    expect(loc.history?.at(-1)).toBe('/library')
    expect(within(nav).getByRole('link', { name: 'Library' }).getAttribute('aria-current')).toBe('page')
  })

  it('shows the course you are in at the end of the bar, and takes it away when another tab is pressed', () => {
    saveCourses()
    const { nav } = open('/library')
    fireEvent.click(screen.getAllByTestId('library-course-card')[0]!)
    expect(nav.querySelector('[data-nav-tab="course"]')?.getAttribute('aria-current')).toBe('page')
    expect(within(nav).getByRole('link', { name: 'Library' }).getAttribute('data-parent')).toBe('true')

    fireEvent.click(within(nav).getByRole('link', { name: 'Home' }))
    expect(names(nav)).toEqual(['Home', 'Library'])
    expect(within(nav).getByRole('link', { name: 'Home' }).getAttribute('aria-current')).toBe('page')
  })
})
