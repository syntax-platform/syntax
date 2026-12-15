import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { LazyMotion, MotionConfig, MotionGlobalConfig, domAnimation } from 'framer-motion'
import { memoryLocation } from 'wouter/memory-location'
import { resetAccountStoreForTest, syncClerkUser } from '../account'
import { resetAccountStateForTest } from '../account/accountState'
import { readInstalledExtensions, resetSiteExtensionsForTest } from '../courses'
import { getStudentState, resetStudentStoreForTest } from '../v3/studentStore'
import { V3Onboarding } from '../onboarding/V3Onboarding'
import { describeArrivalStrip } from '../onboarding/arrivalLink'
import { SPLIT_PAGES, SiteApp } from '../SiteApp'

function wrap(node: React.ReactNode) {
  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="always">{node}</MotionConfig>
    </LazyMotion>
  )
}

describe('Syntax v3 Onboarding (AGREED.md section 1, R1, R3, R4, R5, R13, R15)', () => {
  beforeEach(() => {
    // Steps change inside AnimatePresence mode="wait", so the next step only
    // mounts after the last one's exit animation. Finish animations at once so
    // the tests wait on the steps, not on how fast the machine draws frames.
    MotionGlobalConfig.skipAnimations = true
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

  it('walks plain visit through 3 unit-circle beats, Find Your School (R1), school join, grade, bright classes (nothing preselected, no starters), and official ending', async () => {
    const onFinished = vi.fn()
    render(wrap(<V3Onboarding entry={{ kind: 'general' }} showSema={false} onFinished={onFinished} />))

    // Beat 1: Drag to 30° with keyboard arrow keys and Exact hit
    expect(screen.getByText('Drag to 30°')).toBeTruthy()
    const slider = screen.getByTestId('uc-slider')
    fireEvent.keyDown(slider, { key: 'ArrowRight' })
    fireEvent.keyDown(slider, { key: 'ArrowRight' })
    expect(screen.getByTestId('uc-angle-value').textContent).toBe('30°')
    expect(screen.getByTestId('uc-goal-hit').textContent).toContain('sin 30° = 1/2')

    // Beat 2: Find the Other One (150°), wrong try shows hint line, 150° solves it
    fireEvent.click(screen.getByTestId('onboarding-next'))
    expect(await screen.findByText('Find the Other One')).toBeTruthy()
    fireEvent.click(screen.getByTestId('uc-beat1-check'))
    expect(screen.getByTestId('uc-beat1-note').textContent).toContain('30° is the first one')
    const slider2 = screen.getByTestId('uc-slider')
    for (let i = 0; i < 8; i += 1) {
      fireEvent.keyDown(slider2, { key: 'ArrowRight' })
    }
    expect(screen.getByTestId('uc-angle-value').textContent).toBe('150°')
    fireEvent.click(screen.getByTestId('uc-beat1-check'))
    expect(screen.getByTestId('uc-beat1-solved').textContent).toContain('sin 150° = 1/2')

    // Beat 3: Earn the Card (two-sided Unit Circle HoloCard, never Circuits)
    fireEvent.click(screen.getByTestId('onboarding-next'))
    expect(await screen.findByText('Earn the Card')).toBeTruthy()
    expect(await screen.findByTestId('onboarding-unit-circle-card')).toBeTruthy()
    expect(screen.getByTestId('holo-card-back').textContent).toContain('The Unit Circle')
    fireEvent.click(screen.getByTestId('onboarding-card-flip'))
    expect(screen.getByTestId('onboarding-card-flip').textContent).toContain('Show Front')

    // Step 2: Find Your School (R1: Recommended tile + search + On My Own key, never focused on arrival)
    fireEvent.click(screen.getByTestId('onboarding-next'))
    expect(await screen.findByText('Find Your School')).toBeTruthy()
    const input = screen.getByTestId('onboarding-school-input') as HTMLInputElement
    expect(document.activeElement).not.toBe(input)
    expect(screen.getByTestId('onboarding-on-my-own')).toBeTruthy()

    // Unknown school shows single plain message
    fireEvent.change(input, { target: { value: 'Unknown Place' } })
    expect(screen.getByTestId('onboarding-school-not-found').textContent).toContain("Your teacher's link adds you in one step.")

    // Search by name matches Study Academy (with Official badge, no town subtext)
    fireEvent.change(input, { target: { value: 'Study Academy' } })
    const saBtn = screen.getByTestId('onboarding-school-study-academy')
    expect(saBtn.textContent).not.toContain('Riverside')
    fireEvent.click(saBtn)

    // Circle Join (no town subtext)
    const circle = await screen.findByTestId('onboarding-circle-join')
    expect(circle.textContent).not.toContain('Riverside')
    fireEvent.click(circle)

    // Grade
    expect(await screen.findByText('Your Grade')).toBeTruthy()
    fireEvent.click(screen.getByTestId('onboarding-grade-grade-10'))

    // Your Classes: bright cards, NOTHING preselected, Skip for Now -> Done when selected
    expect(await screen.findByText('Your Classes')).toBeTruthy()
    const mathBtn = screen.getByTestId('onboarding-class-ea-math-10')
    expect(mathBtn.getAttribute('aria-pressed')).toBe('false')
    expect(mathBtn.textContent).toContain('MTH-10A')
    expect(screen.getByTestId('onboarding-classes-done').textContent).toContain('Skip for Now')

    fireEvent.click(mathBtn)
    expect(mathBtn.getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByTestId('onboarding-classes-done').textContent).toContain('Done')

    // School branch skips Starter Lessons completely (R13) -> goes straight to Official Ending
    fireEvent.click(screen.getByTestId('onboarding-classes-done'))
    expect(await screen.findByTestId('onboarding-all-set')).toBeTruthy()
    expect(screen.getByTestId('onboarding-official-seal')).toBeTruthy()
    expect(screen.getByTestId('onboarding-ending-tabbar')).toBeTruthy()
    expect(screen.queryByTestId('onboarding-starters')).toBeNull()
    expect(readInstalledExtensions()).toEqual([])

    fireEvent.click(screen.getByTestId('onboarding-finish'))
    expect(onFinished).toHaveBeenCalledWith('/')
    const st = getStudentState()
    expect(st.onboardingDone).toBe(true)
    expect(st.mode).toBe('school')
    expect(st.joinedSchoolIds).toContain('study-academy')
    expect(st.joinedClassIds).toEqual(['ea-math-10'])
  })

  it('on my own, offers three starter lessons (Unit Circle first, none preselected) and adds only picked ones', async () => {
    const onFinished = vi.fn()
    render(wrap(<V3Onboarding entry={{ kind: 'general' }} showSema={false} onFinished={onFinished} />))
    fireEvent.click(screen.getByTestId('onboarding-skip'))
    fireEvent.click(await screen.findByTestId('onboarding-on-my-own'))

    expect(await screen.findByText('Pick a Few Lessons')).toBeTruthy()
    const unitBtn = screen.getByTestId('onboarding-starter-sample-unit-circle')
    const orbitsBtn = screen.getByTestId('onboarding-starter-sample-orbits-and-gravity')
    const countingBtn = screen.getByTestId('onboarding-starter-sample-counting-arrangements')

    expect(unitBtn.getAttribute('aria-pressed')).toBe('false')
    expect(orbitsBtn.getAttribute('aria-pressed')).toBe('false')
    expect(countingBtn.getAttribute('aria-pressed')).toBe('false')
    expect(screen.getByTestId('onboarding-starters-continue').textContent).toContain('Skip')

    // Pick Unit Circle and Orbits
    fireEvent.click(unitBtn)
    fireEvent.click(orbitsBtn)
    expect(screen.getByTestId('onboarding-starters-continue').textContent).toContain('Add These')
    fireEvent.click(screen.getByTestId('onboarding-starters-continue'))

    expect(readInstalledExtensions().map(record => record.id).sort()).toEqual([
      'sample-orbits-and-gravity',
      'sample-unit-circle',
    ])
    expect(await screen.findByTestId('onboarding-all-set')).toBeTruthy()
    fireEvent.click(screen.getByTestId('onboarding-finish'))
    expect(onFinished).toHaveBeenCalledWith('/')
  })

  it("walks teacher's class link (#/join/study-academy/ea-math-10) directly to Math's Stream, skipping Grade and Your Other Classes (R4)", async () => {
    syncClerkUser({ uid: 'u-class', displayName: 'Sam', firstName: 'Sam', provider: 'clerk' })
    const loc = memoryLocation({ path: '/join/study-academy/ea-math-10' })
    render(wrap(<SiteApp channelOverride="dev" routerHook={loc.hook} preloadLibraryOnIdle={false} />))

    expect(screen.getByTestId('v3-onboarding').getAttribute('data-path')).toBe('class-link')
    expect(screen.getByTestId('onboarding-invitation')).toBeTruthy()
    expect(screen.getByTestId('onboarding-invite-class-tile').textContent).toContain('MTH-10A')
    expect(screen.getByTestId('onboarding-invite-quote')).toBeTruthy()

    fireEvent.click(screen.getByTestId('onboarding-join-class'))
    const circle = await screen.findByTestId('onboarding-circle-join')
    fireEvent.click(circle)

    // Skips Grade and Your Classes (R4) -> lands on Official Ending
    expect(await screen.findByTestId('onboarding-all-set')).toBeTruthy()
    expect(screen.getByText('Friday Practice Ready')).toBeTruthy()
    fireEvent.click(screen.getByTestId('onboarding-finish'))

    // Lands in Math's Stream with the newest post highlighted
    expect(await screen.findByTestId('class-stream')).toBeTruthy()
    expect(getStudentState().joinedClassIds).toContain('ea-math-10')
  })

  it('starts the School-Wide link on the school invitation with a row of school class tiles (#/join/study-academy)', () => {
    syncClerkUser({ uid: 'u-school', displayName: 'Sam', firstName: 'Sam', provider: 'clerk' })
    const loc = memoryLocation({ path: '/join/study-academy' })
    render(wrap(<SiteApp channelOverride="dev" routerHook={loc.hook} preloadLibraryOnIdle={false} />))

    expect(screen.getByTestId('v3-onboarding').getAttribute('data-path')).toBe('school')
    expect(screen.getByTestId('onboarding-invitation')).toBeTruthy()
    expect(screen.getByTestId('onboarding-join-school')).toBeTruthy()
    expect(screen.getByTestId('onboarding-not-your-school')).toBeTruthy()
    const preview = screen.getByTestId('onboarding-school-preview-classes')
    expect(preview.textContent).toContain('Math')
    expect(preview.textContent).toContain('Science')
    expect(preview.textContent).toContain('MTH-10A')
  })

  it('starts the Friend link on a raised lesson tile with Official Syntax Lesson trust pill (#/invite/friend-a)', () => {
    syncClerkUser({ uid: 'u-friend', displayName: 'Sam', firstName: 'Sam', provider: 'clerk' })
    const loc = memoryLocation({ path: '/invite/friend-a' })
    render(wrap(<SiteApp channelOverride="dev" routerHook={loc.hook} preloadLibraryOnIdle={false} />))

    expect(screen.getByTestId('v3-onboarding').getAttribute('data-path')).toBe('friend')
    expect(screen.getByText('Friend A Sent You This')).toBeTruthy()
    expect(screen.getByTestId('onboarding-friend-trust').textContent).toContain('Official Syntax Lesson')
    expect(screen.getByTestId('onboarding-friend-start')).toBeTruthy()
    expect(screen.getByTestId('onboarding-friend-school')).toBeTruthy()
  })

  it('shows the expired-link recovery screen for expired friend and class links', () => {
    syncClerkUser({ uid: 'u-exp', displayName: 'Sam', firstName: 'Sam', provider: 'clerk' })
    const loc = memoryLocation({ path: '/invite/expired' })
    render(wrap(<SiteApp channelOverride="dev" routerHook={loc.hook} preloadLibraryOnIdle={false} />))

    expect(screen.getByTestId('v3-onboarding').getAttribute('data-path')).toBe('expired')
    expect(screen.getByTestId('onboarding-expired')).toBeTruthy()
    expect(screen.getByText('This Invite Link Expired')).toBeTruthy()
    expect(screen.getByTestId('onboarding-expired-join-school')).toBeTruthy()
    expect(screen.getByTestId('onboarding-expired-browse')).toBeTruthy()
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

  it('keeps the Back button consistently at the top and steps backwards cleanly', async () => {
    render(wrap(<V3Onboarding entry={{ kind: 'general' }} showSema={false} onFinished={vi.fn()} />))
    expect(screen.queryByTestId('onboarding-back')).toBeNull()
    fireEvent.click(screen.getByTestId('onboarding-next'))
    expect(await screen.findByText('Find the Other One')).toBeTruthy()
    expect(screen.getByTestId('onboarding-back')).toBeTruthy()

    fireEvent.click(screen.getByTestId('onboarding-back'))
    expect(await screen.findByText('Drag to 30°')).toBeTruthy()

    fireEvent.click(screen.getByTestId('onboarding-skip'))
    expect(await screen.findByText('Find Your School')).toBeTruthy()
    expect(screen.getByTestId('onboarding-back')).toBeTruthy()
    fireEvent.click(screen.getByTestId('onboarding-back'))
    expect(await screen.findByText('Earn the Card')).toBeTruthy()
  })
})
