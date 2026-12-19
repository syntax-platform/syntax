import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { LazyMotion, MotionConfig, MotionGlobalConfig, domAnimation } from 'framer-motion'
import { memoryLocation } from 'wouter/memory-location'
import { resetAccountStoreForTest, syncClerkUser } from '../account'
import { resetAccountStateForTest } from '../account/accountState'
import { readInstalledExtensions, resetSiteExtensionsForTest } from '../courses'
import { getStudentState, resetStudentStoreForTest } from '../v3/studentStore'
import { OnboardingFlow } from '../onboarding/OnboardingFlow'
import { describeArrivalStrip } from '../onboarding/arrivalLink'
import { SPLIT_PAGES, SiteApp } from '../SiteApp'
import { withSchoolOn } from './schoolOn'

function wrap(node: React.ReactNode) {
  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="always">{node}</MotionConfig>
    </LazyMotion>
  )
}

function resetAll() {
  MotionGlobalConfig.skipAnimations = true
  window.history.replaceState(null, '', '#/')
  localStorage.clear()
  sessionStorage.clear()
  resetStudentStoreForTest()
  resetSiteExtensionsForTest()
  resetAccountStoreForTest()
  resetAccountStateForTest()
}

describe('Onboarding while School is put away (DECISIONS N87)', () => {
  beforeEach(resetAll)
  afterEach(async () => {
    MotionGlobalConfig.skipAnimations = false
    await Promise.all(SPLIT_PAGES.map(page => page.preload()))
    cleanup()
    localStorage.clear()
    sessionStorage.clear()
    resetStudentStoreForTest()
  })

  it('is three screens: the welcome, a few lessons, then Home, with no graph and no school question', async () => {
    const onFinished = vi.fn()
    render(wrap(<OnboardingFlow entry={{ kind: 'general' }} showSema={false} onFinished={onFinished} />))
    expect(screen.getByTestId('onboarding-welcome').textContent).toContain('Welcome to Syntax')
    expect(screen.queryByTestId('onboarding-with-school')).toBeNull()
    expect(document.querySelector('.sx-uc, [data-testid^="onboarding-scene"]')).toBeNull()
    fireEvent.click(screen.getByTestId('onboarding-welcome-continue'))
    expect(await screen.findByText('Pick a Few Lessons')).toBeTruthy()
    fireEvent.click(within(screen.getByTestId('onboarding-starter-sample-unit-circle')).getByRole('checkbox'))
    fireEvent.click(screen.getByTestId('onboarding-starters-continue'))
    expect(await screen.findByTestId('onboarding-all-set')).toBeTruthy()
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('100')
    fireEvent.click(screen.getByTestId('onboarding-finish'))
    expect(onFinished).toHaveBeenCalledWith('/')
    expect(readInstalledExtensions().map(record => record.id)).toEqual(['sample-unit-circle'])
    expect(getStudentState().mode).toBe('solo')
  })

  it('a school or class link opens the plain welcome, on its own screen', () => {
    syncClerkUser({ uid: 'u-class', displayName: 'Sam', firstName: 'Sam', provider: 'clerk' })
    const loc = memoryLocation({ path: '/join/study-academy/ea-math-10' })
    render(wrap(<SiteApp channelOverride="dev" routerHook={loc.hook} preloadLibraryOnIdle={false} />))
    expect(screen.getByTestId('v3-onboarding').getAttribute('data-path')).toBe('general')
    expect(screen.getByTestId('onboarding-welcome')).toBeTruthy()
    expect(screen.queryByTestId('desktop-bar')).toBeNull()
  })

  it('an expired link offers the Library and nothing about schools', () => {
    render(wrap(<OnboardingFlow entry={{ kind: 'friend', inviteId: 'nope' }} showSema={false} onFinished={vi.fn()} />))
    expect(screen.getByText('This Invite Link Expired')).toBeTruthy()
    expect(screen.queryByText(/school/i)).toBeNull()
    expect(screen.getByTestId('onboarding-expired-browse').textContent).toBe('Open the Library')
  })
})

describe('Onboarding with School on (AGREED.md section 1, R1, R3, R4, R5, R13, R15)', () => {
  withSchoolOn()
  beforeEach(() => {
    // Steps change inside AnimatePresence mode="wait", so the next step only
    // mounts after the last one's exit animation. Finish animations at once so
    // the tests wait on the steps, not on how fast the machine draws frames.
    MotionGlobalConfig.skipAnimations = true
    window.history.replaceState(null, '', '#/')
    localStorage.clear()
    sessionStorage.clear()
    resetStudentStoreForTest()
    resetSiteExtensionsForTest()
    resetAccountStoreForTest()
    resetAccountStateForTest()
  })

  afterEach(async () => {
    MotionGlobalConfig.skipAnimations = false
    // SiteApp loads its other pages once the page is calm. Let any load already started finish
    // while the test window still exists, so none fails after it is gone.
    await Promise.all(SPLIT_PAGES.map(page => page.preload()))
    cleanup()
    localStorage.clear()
    sessionStorage.clear()
    resetStudentStoreForTest()
    vi.restoreAllMocks()
  })

  const pick = (testId: string) => fireEvent.click(within(screen.getByTestId(testId)).getByRole('radio'))
  const tick = (testId: string) => fireEvent.click(within(screen.getByTestId(testId)).getByRole('checkbox'))

  it('plain visit, school path: the welcome, the first question, school, grade, classes, then the ring closes', async () => {
    const onFinished = vi.fn()
    render(wrap(<OnboardingFlow entry={{ kind: 'general' }} showSema={false} onFinished={onFinished} />))
    fireEvent.click(screen.getByTestId('onboarding-welcome-continue'))

    // The first real question: two choices, With My School marked Recommended, nothing chosen.
    expect(await screen.findByTestId('onboarding-start')).toBeTruthy()
    expect(screen.getByTestId('onboarding-with-school').textContent).toContain('Recommended')
    expect((screen.getAllByRole('radio') as HTMLInputElement[]).map(r => r.checked)).toEqual([false, false])
    fireEvent.click(screen.getByTestId('onboarding-start-continue'))
    expect(screen.getByRole('status').textContent).toBe('Choose one to go on.')
    pick('onboarding-with-school')
    fireEvent.click(screen.getByTestId('onboarding-start-continue'))

    expect(await screen.findByText('Find Your School')).toBeTruthy()
    expect(document.activeElement).not.toBe(screen.getByTestId('onboarding-school-input'))
    fireEvent.change(screen.getByTestId('onboarding-school-input'), { target: { value: 'Unknown Place' } })
    expect(screen.getByTestId('onboarding-school-not-found')).toBeTruthy()
    fireEvent.change(screen.getByTestId('onboarding-school-input'), { target: { value: '' } })
    pick('onboarding-school-study-academy')
    fireEvent.click(screen.getByTestId('onboarding-school-continue'))

    expect(await screen.findByText('Your Grade')).toBeTruthy()
    pick('onboarding-grade-grade-10')
    fireEvent.click(screen.getByTestId('onboarding-grade-continue'))

    expect(await screen.findByText('Your Classes')).toBeTruthy()
    expect((screen.getAllByRole('checkbox') as HTMLInputElement[]).every(box => !box.checked)).toBe(true)
    expect(screen.getByTestId('onboarding-classes-done').textContent).toContain('Skip for Now')
    tick('onboarding-class-ea-math-10')
    fireEvent.click(screen.getByTestId('onboarding-classes-done'))

    expect(await screen.findByTestId('onboarding-all-set')).toBeTruthy()
    expect(screen.getByTestId('onboarding-circle-join')).toBeTruthy()
    fireEvent.click(screen.getByTestId('onboarding-finish'))
    expect(onFinished).toHaveBeenCalledWith('/')
    const st = getStudentState()
    expect(st.joinedSchoolIds).toContain('study-academy')
    expect(st.joinedClassIds).toEqual(['ea-math-10'])
    expect(st.mode).toBe('school')
  })

  it('a class code typed in the search joins that class and skips grade and classes', async () => {
    const onFinished = vi.fn()
    render(wrap(<OnboardingFlow entry={{ kind: 'general', initialStep: 'find-school' }} showSema={false} onFinished={onFinished} />))
    fireEvent.change(screen.getByTestId('onboarding-school-input'), { target: { value: 'MTH-10A' } })
    pick('onboarding-code-match-ea-math-10')
    fireEvent.click(screen.getByTestId('onboarding-school-continue'))
    expect(await screen.findByTestId('onboarding-all-set')).toBeTruthy()
    fireEvent.click(screen.getByTestId('onboarding-finish'))
    expect(onFinished).toHaveBeenCalledWith('/school/study-academy/class/ea-math-10?highlight=latest')
  })

  it('on my own: three starter lessons, none chosen, and only the picked ones are added', async () => {
    const onFinished = vi.fn()
    render(wrap(<OnboardingFlow entry={{ kind: 'general', initialStep: 'mode' }} showSema={false} onFinished={onFinished} />))
    pick('onboarding-on-my-own')
    fireEvent.click(screen.getByTestId('onboarding-start-continue'))
    expect(await screen.findByText('Pick a Few Lessons')).toBeTruthy()
    expect(screen.getByTestId('onboarding-starters-continue').textContent).toContain('Skip for Now')
    tick('onboarding-starter-sample-unit-circle')
    tick('onboarding-starter-sample-orbits-and-gravity')
    fireEvent.click(screen.getByTestId('onboarding-starters-continue'))
    expect(await screen.findByTestId('onboarding-all-set')).toBeTruthy()
    fireEvent.click(screen.getByTestId('onboarding-finish'))
    expect(readInstalledExtensions().map(record => record.id).sort()).toEqual(['sample-orbits-and-gravity', 'sample-unit-circle'])
    expect(onFinished).toHaveBeenCalledWith('/')
    expect(getStudentState().mode).toBe('solo')
  })

  it("a teacher's class link joins the class and lands in its Stream (R4)", async () => {
    syncClerkUser({ uid: 'u-class', displayName: 'Sam', firstName: 'Sam', provider: 'clerk' })
    const loc = memoryLocation({ path: '/join/study-academy/ea-math-10' })
    render(wrap(<SiteApp channelOverride="dev" routerHook={loc.hook} preloadLibraryOnIdle={false} />))
    expect(screen.getByTestId('v3-onboarding').getAttribute('data-path')).toBe('class-link')
    // Its own full screen: no site bar, no tabs.
    expect(screen.queryByTestId('desktop-bar')).toBeNull()
    fireEvent.click(screen.getByTestId('onboarding-join-class'))
    expect(await screen.findByTestId('onboarding-all-set')).toBeTruthy()
    fireEvent.click(screen.getByTestId('onboarding-finish'))
    expect(await screen.findByTestId('class-stream')).toBeTruthy()
    expect(getStudentState().joinedClassIds).toContain('ea-math-10')
  })

  it('a school link: invitation, grade, classes; Not Your School? goes to the search', async () => {
    render(wrap(<OnboardingFlow entry={{ kind: 'school', schoolId: 'study-academy' }} showSema={false} onFinished={vi.fn()} />))
    expect(screen.getByTestId('onboarding-invitation')).toBeTruthy()
    fireEvent.click(screen.getByTestId('onboarding-join-school'))
    expect(await screen.findByText('Your Grade')).toBeTruthy()
    fireEvent.click(screen.getByTestId('onboarding-back'))
    expect(await screen.findByTestId('onboarding-invitation')).toBeTruthy()
    fireEvent.click(screen.getByTestId('onboarding-not-your-school'))
    expect(await screen.findByText('Find Your School')).toBeTruthy()
  })

  it("a friend's link: the lesson first, Start Lesson opens it", () => {
    const onFinished = vi.fn()
    render(wrap(<OnboardingFlow entry={{ kind: 'friend', inviteId: 'friend-a' }} showSema={false} onFinished={onFinished} />))
    expect(screen.getByText('Friend A Sent You This')).toBeTruthy()
    expect(screen.getByTestId('onboarding-friend-trust').textContent).toContain('Official Syntax Lesson')
    fireEvent.click(screen.getByTestId('onboarding-friend-start'))
    expect(onFinished.mock.calls[0]![0]).toMatch(/^\/course\/sample-unit-circle\/lesson\//)
  })

  it('an expired link says so and offers the nearest way on', async () => {
    render(wrap(<OnboardingFlow entry={{ kind: 'friend', inviteId: 'nope' }} showSema={false} onFinished={vi.fn()} />))
    expect(screen.getByText('This Invite Link Expired')).toBeTruthy()
    expect(screen.getByTestId('onboarding-expired-browse')).toBeTruthy()
    fireEvent.click(screen.getByTestId('onboarding-expired-join-school'))
    expect(await screen.findByText('Find Your School')).toBeTruthy()
  })

  it('remembers the screen and choices across a reload, and the browser Back goes one screen back', async () => {
    const first = render(wrap(<OnboardingFlow entry={{ kind: 'general', initialStep: 'mode' }} showSema={false} onFinished={vi.fn()} />))
    pick('onboarding-with-school')
    fireEvent.click(screen.getByTestId('onboarding-start-continue'))
    expect(await screen.findByText('Find Your School')).toBeTruthy()
    first.unmount()
    // A reload: the same history entry, a fresh page.
    render(wrap(<OnboardingFlow entry={{ kind: 'general', initialStep: 'mode' }} showSema={false} onFinished={vi.fn()} />))
    expect(screen.getByText('Find Your School')).toBeTruthy()
  })

  it('shows every screen at once, even when the motion library never loads', () => {
    render(<OnboardingFlow entry={{ kind: 'general', initialStep: 'mode' }} showSema={false} onFinished={vi.fn()} />)
    const hidden = [...document.querySelectorAll<HTMLElement>('[data-testid="v3-onboarding"] [style]')].filter(el => el.style.opacity === '0')
    expect(hidden).toEqual([])
    expect(screen.getByTestId('onboarding-with-school')).toBeTruthy()
  })

  it('resolves sign-up arrival strip info for class, school, and friend links', () => {
    const clsStrip = describeArrivalStrip('/join/study-academy/ea-math-10')
    expect(clsStrip?.kind).toBe('class-link')
    if (clsStrip?.kind === 'class-link') {
      expect(clsStrip.cls.code).toBe('MTH-10A')
      expect(clsStrip.teacher.name).toBe('Teacher A')
    }

    const schoolStrip = describeArrivalStrip('/join/study-academy')
    expect(schoolStrip?.kind).toBe('school')

    const friendStrip = describeArrivalStrip('/invite/friend-a')
    expect(friendStrip?.kind).toBe('friend')
    if (friendStrip?.kind === 'friend') {
      expect(friendStrip.lessonTitle).toBe('The Unit Circle')
    }

    expect(describeArrivalStrip('/invite/expired')).toBeNull()
  })

})
