import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { LazyMotion, MotionConfig, domAnimation } from 'framer-motion'
import { memoryLocation } from 'wouter/memory-location'
import { resetAccountStoreForTest, syncClerkUser } from '../account'
import { resetAccountStateForTest } from '../account/accountState'
import { resetStudentStoreForTest, STUDENT_STORAGE_KEY } from '../student/studentStore'
import { SiteApp } from '../SiteApp'
import { turnSchoolOn } from './schoolOn'

function wrap(node: React.ReactNode) {
  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="always">{node}</MotionConfig>
    </LazyMotion>
  )
}

describe('The tab bar On My Own and With My School', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    resetAccountStoreForTest()
    resetAccountStateForTest()
    resetStudentStoreForTest()
    syncClerkUser({ uid: 'u-tab', displayName: 'Sam', firstName: 'Sam', provider: 'clerk' })
  })

  afterEach(() => {
    cleanup()
    localStorage.clear()
    resetStudentStoreForTest()
    resetAccountStoreForTest()
  })

  const open = (path: string, samplesOverride?: boolean) => {
    const loc = memoryLocation({ path, record: true })
    render(wrap(<SiteApp channelOverride="dev" routerHook={loc.hook} samplesOverride={samplesOverride} preloadLibraryOnIdle={false} />))
    return { loc, nav: within(screen.getByTestId('desktop-bar')).getByRole('navigation', { name: 'Main' }) }
  }
  const names = (nav: HTMLElement) => within(nav).getAllByRole('link').map(link => link.textContent)

  it('shows Home and Library On My Own', () => {
    resetStudentStoreForTest({ onboardingDone: true, mode: 'solo', joinedSchoolIds: [] })
    expect(names(open('/').nav)).toEqual(['Home', 'Library'])
  })

  it('keeps a saved school out of sight while School is put away, and keeps it saved', () => {
    resetStudentStoreForTest({ onboardingDone: true, mode: 'school', joinedSchoolIds: ['study-academy'], joinedClassIds: ['ea-math-10'] })
    expect(names(open('/').nav)).toEqual(['Home', 'Library'])
    expect(JSON.parse(localStorage.getItem(STUDENT_STORAGE_KEY) ?? '{}').mode).toBe('school')
  })

  it('shows Home, each school by name, and Library With My School', () => {
    turnSchoolOn()
    resetStudentStoreForTest({
      onboardingDone: true,
      mode: 'school',
      joinedSchoolIds: ['study-academy', 'example-tutoring'],
      joinedClassIds: ['ea-math-10'],
    })
    const { nav } = open('/')
    expect(names(nav)).toEqual(['Home', 'The Study Academy', 'Example Tutoring', 'Library'])
  })

  it('keeps the school name while one of its classes is open', () => {
    turnSchoolOn()
    resetStudentStoreForTest({ onboardingDone: true, mode: 'school', joinedSchoolIds: ['study-academy'], joinedClassIds: ['ea-math-10'] })
    const { nav } = open('/school/study-academy/class/ea-math-10')
    expect(names(nav)).toEqual(['Home', 'The Study Academy', 'Library'])
    expect(within(nav).getByRole('link', { name: 'The Study Academy' }).getAttribute('aria-current')).toBe('page')
  })

  it('opens the Library from the old Installed address', () => {
    resetStudentStoreForTest({ onboardingDone: true, mode: 'school', joinedSchoolIds: ['study-academy'], joinedClassIds: ['ea-math-10'] })
    const { loc, nav } = open('/installed')
    expect(loc.history?.at(-1)).toBe('/library')
    expect(within(nav).getByRole('link', { name: 'Library' }).getAttribute('aria-current')).toBe('page')
  })

  it('keeps a lesson opened from the Library in the bar until it is closed', () => {
    resetStudentStoreForTest({ onboardingDone: true, mode: 'school', joinedSchoolIds: ['study-academy'], joinedClassIds: ['ea-math-10'] })
    const { nav } = open('/library', true)
    fireEvent.click(screen.getAllByTestId('library-course-card')[0]!)
    expect(nav.querySelector('.sx-tab-item-course')).toBeTruthy()
    expect(within(nav).getByRole('link', { name: 'Library' }).getAttribute('data-parent')).toBe('true')

    fireEvent.click(within(nav).getByRole('link', { name: 'Home' }))
    expect(nav.querySelector('.sx-tab-item-course')).toBeTruthy()

    fireEvent.click(within(nav).getByTestId('course-tab-close'))
    expect(nav.querySelector('.sx-tab-item-course')?.getAttribute('data-leaving')).toBe('true')
    expect(within(nav).getByRole('link', { name: 'Home' }).getAttribute('aria-current')).toBe('page')
  })
})
