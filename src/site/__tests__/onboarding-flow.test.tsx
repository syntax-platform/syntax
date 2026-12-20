import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { LazyMotion, MotionConfig, MotionGlobalConfig, domAnimation } from 'framer-motion'
import { resetAccountStoreForTest } from '../account'
import { readInstalledExtensions, resetSiteExtensionsForTest } from '../courses'
import { OnboardingFlow } from '../onboarding/OnboardingFlow'
import { stepOf } from '../onboarding/flow'
import { SPLIT_PAGES } from '../SiteApp'
import { isWelcomeDone } from '../welcome/welcomeDone'

const STUDENT_KEY = 'syntax.v3.student.v1'

function wrap(node: React.ReactNode) {
  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="always">{node}</MotionConfig>
    </LazyMotion>
  )
}

const tick = (testId: string) => fireEvent.click(within(screen.getByTestId(testId)).getByRole('checkbox'))

beforeEach(() => {
  MotionGlobalConfig.skipAnimations = true
  window.history.replaceState(null, '', '#/')
  localStorage.clear()
  sessionStorage.clear()
  resetSiteExtensionsForTest()
  resetAccountStoreForTest()
})

afterEach(async () => {
  MotionGlobalConfig.skipAnimations = false
  await Promise.all(SPLIT_PAGES.map(page => page.preload()))
  cleanup()
  localStorage.clear()
  sessionStorage.clear()
})

describe('The welcome after signing up', () => {
  it('is three screens: the welcome, a few lessons, then Home, and only the picked lessons are added', async () => {
    const onFinished = vi.fn()
    render(wrap(<OnboardingFlow initialStep={null} showSema={false} onFinished={onFinished} />))
    expect(screen.getByTestId('onboarding-welcome').textContent).toContain('Welcome to Syntax')
    fireEvent.click(screen.getByTestId('onboarding-welcome-continue'))
    expect(await screen.findByText('Pick a Few Lessons')).toBeTruthy()
    expect(screen.getByTestId('onboarding-starters-continue').textContent).toContain('Skip for Now')
    tick('onboarding-starter-sample-unit-circle')
    tick('onboarding-starter-sample-orbits-and-gravity')
    fireEvent.click(screen.getByTestId('onboarding-starters-continue'))
    expect(await screen.findByTestId('onboarding-all-set')).toBeTruthy()
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('100')
    fireEvent.click(screen.getByTestId('onboarding-finish'))
    expect(onFinished).toHaveBeenCalledWith('/')
    expect(readInstalledExtensions().map(record => record.id).sort()).toEqual(['sample-orbits-and-gravity', 'sample-unit-circle'])
    expect(isWelcomeDone()).toBe(true)
  })

  it('keeps the schools and classes saved beside it as they were', () => {
    const before = { onboardingDone: false, mode: 'school', joinedSchoolIds: ['study-academy'], joinedClassIds: ['ea-math-10'] }
    localStorage.setItem(STUDENT_KEY, JSON.stringify(before))
    render(wrap(<OnboardingFlow initialStep="all-set" showSema={false} onFinished={vi.fn()} />))
    fireEvent.click(screen.getByTestId('onboarding-finish'))
    expect(JSON.parse(localStorage.getItem(STUDENT_KEY)!)).toEqual({ ...before, onboardingDone: true })
  })

  it('reads an older saved welcome, and an unreadable one as not seen', () => {
    localStorage.setItem(STUDENT_KEY, JSON.stringify({ onboardingDone: true, mode: 'solo' }))
    expect(isWelcomeDone()).toBe(true)
    localStorage.setItem(STUDENT_KEY, '{broken')
    expect(isWelcomeDone()).toBe(false)
  })

  it('opens one screen from the address, and an old step name opens the first', () => {
    expect(stepOf('starters')).toBe('starters')
    expect(stepOf('all-set')).toBe('all-set')
    for (const old of ['mode', 'find-school', 'grade', 'classes', 'friend-after', null]) expect(stepOf(old)).toBeNull()
  })

  it('remembers the screen and choices across a reload, and Back goes one screen back', async () => {
    const first = render(wrap(<OnboardingFlow initialStep="starters" showSema={false} onFinished={vi.fn()} />))
    tick('onboarding-starter-sample-unit-circle')
    fireEvent.click(screen.getByTestId('onboarding-starters-continue'))
    expect(await screen.findByTestId('onboarding-all-set')).toBeTruthy()
    first.unmount()
    // A reload: the same history entry, a fresh page.
    render(wrap(<OnboardingFlow initialStep="starters" showSema={false} onFinished={vi.fn()} />))
    expect(screen.getByTestId('onboarding-all-set')).toBeTruthy()
    fireEvent.click(screen.getByTestId('onboarding-back'))
    expect(await screen.findByText('Pick a Few Lessons')).toBeTruthy()
  })

  it('shows every screen at once, even when the motion library never loads', () => {
    render(<OnboardingFlow initialStep={null} showSema={false} onFinished={vi.fn()} />)
    const hidden = [...document.querySelectorAll<HTMLElement>('[data-testid="onboarding"] [style]')].filter(el => el.style.opacity === '0')
    expect(hidden).toEqual([])
  })
})
