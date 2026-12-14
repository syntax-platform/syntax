import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { LazyMotion, MotionConfig, MotionGlobalConfig, domAnimation } from 'framer-motion'
import { memoryLocation } from 'wouter/memory-location'
import { resetAccountStoreForTest, syncClerkUser } from '../account'
import { resetAccountStateForTest } from '../account/accountState'
import { readInstalledExtensions, resetSiteExtensionsForTest } from '../courses'
import { getStudentState, resetStudentStoreForTest } from '../v3/studentStore'
import { V3Onboarding } from '../onboarding/V3Onboarding'
import { SPLIT_PAGES, SiteApp } from '../SiteApp'

function wrap(node: React.ReactNode) {
  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="always">{node}</MotionConfig>
    </LazyMotion>
  )
}

describe('Syntax v3 Section 4: Onboarding three paths and circle join', () => {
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

  it('walks the general path through 3 scenes, mode picker, school search, circle join, grade, classes, and all set', async () => {
    const onFinished = vi.fn()
    render(wrap(<V3Onboarding entry={{ kind: 'general' }} showSema={false} onFinished={onFinished} />))

    // Scene 1 -> Scene 2 -> Scene 3 -> Mode picker
    expect(screen.getByText('Move It and See')).toBeTruthy()
    fireEvent.click(screen.getByTestId('onboarding-next'))
    expect(await screen.findByText('Work It Out Yourself')).toBeTruthy()
    fireEvent.click(screen.getByTestId('onboarding-next'))
    expect(await screen.findByText('Earn Your Cards')).toBeTruthy()
    fireEvent.click(screen.getByTestId('onboarding-next'))

    // Step 2: How Do You Want to Learn? Nothing preselected
    expect(await screen.findByText('How Do You Want to Learn?')).toBeTruthy()
    expect(screen.getByTestId('onboarding-mode-school').getAttribute('aria-checked')).toBe('false')
    expect(screen.getByTestId('onboarding-mode-solo').getAttribute('aria-checked')).toBe('false')
    expect(screen.getByText('You can change this any time in Settings.')).toBeTruthy()

    // Select With My School and continue
    fireEvent.click(screen.getByTestId('onboarding-mode-school'))
    fireEvent.click(screen.getByTestId('onboarding-mode-continue'))

    // Step 3: Join Your School (search not-found message + match)
    const input = await screen.findByTestId('onboarding-school-input')
    fireEvent.change(input, { target: { value: 'Unknown Place' } })
    expect(screen.getByText("Can't find it? Ask your teacher for your class link.")).toBeTruthy()
    expect(screen.getByTestId('onboarding-learn-own')).toBeTruthy()

    fireEvent.change(input, { target: { value: 'Study Academy' } })
    fireEvent.click(screen.getByTestId('onboarding-school-study-academy'))

    // Circle Join plays and advances when clicked
    const circle = await screen.findByTestId('onboarding-circle-join')
    expect(circle).toBeTruthy()
    fireEvent.click(circle)

    // Step 4: Your Grade
    expect(await screen.findByText('Your Grade')).toBeTruthy()
    fireEvent.click(screen.getByTestId('onboarding-grade-grade-10'))

    // Step 5: Your Classes (official first, student-made after)
    expect(await screen.findByText('Your Classes')).toBeTruthy()
    expect(screen.getByTestId('onboarding-class-ea-math-10')).toBeTruthy()
    expect(screen.getByTestId('onboarding-class-ea-computing-club')).toBeTruthy()
    fireEvent.click(screen.getByTestId('onboarding-classes-done'))

    // Step 6: Start With a Few Lessons? Not Now adds nothing
    expect(await screen.findByText('Start With a Few Lessons?')).toBeTruthy()
    expect(screen.getByTestId('onboarding-starter-sample-orbits-and-gravity')).toBeTruthy()
    fireEvent.click(screen.getByTestId('onboarding-starters-skip'))
    expect(readInstalledExtensions()).toEqual([])

    // Step 7: All Set
    expect(await screen.findByText('All Set')).toBeTruthy()
    fireEvent.click(screen.getByTestId('onboarding-finish'))

    expect(onFinished).toHaveBeenCalledWith('/')
    const st = getStudentState()
    expect(st.onboardingDone).toBe(true)
    expect(st.mode).toBe('school')
    expect(st.joinedSchoolIds).toContain('study-academy')
    expect(st.joinedClassIds).toContain('ea-math-10')
  })

  it('on my own, offers the starter courses and adds all three when asked', async () => {
    render(wrap(<V3Onboarding entry={{ kind: 'general' }} showSema={false} onFinished={vi.fn()} />))
    fireEvent.click(screen.getByTestId('onboarding-next'))
    expect(await screen.findByText('Work It Out Yourself')).toBeTruthy()
    fireEvent.click(screen.getByTestId('onboarding-next'))
    expect(await screen.findByText('Earn Your Cards')).toBeTruthy()
    fireEvent.click(screen.getByTestId('onboarding-next'))
    fireEvent.click(await screen.findByTestId('onboarding-mode-solo'))
    fireEvent.click(screen.getByTestId('onboarding-mode-continue'))

    fireEvent.click(await screen.findByTestId('onboarding-starters-add'))
    expect(readInstalledExtensions().map(record => record.id).sort()).toEqual(
      ['sample-boolean-circuits', 'sample-counting-arrangements', 'sample-orbits-and-gravity'],
    )
    expect(await screen.findByText('All Set')).toBeTruthy()
  })

  it('starts the School path straight on Circle Join for #/join/study-academy', () => {
    syncClerkUser({ uid: 'u-school', displayName: 'Sam', firstName: 'Sam', provider: 'clerk' })
    const loc = memoryLocation({ path: '/join/study-academy' })
    render(wrap(<SiteApp channelOverride="dev" routerHook={loc.hook} preloadLibraryOnIdle={false} />))

    expect(screen.getByTestId('v3-onboarding').getAttribute('data-path')).toBe('school')
    expect(screen.getByTestId('onboarding-circle-join')).toBeTruthy()
    expect(screen.getByText('Study Academy')).toBeTruthy()
  })

  it('starts the Friend path showing Friend A and the shared course for #/invite/friend-a', () => {
    syncClerkUser({ uid: 'u-friend', displayName: 'Sam', firstName: 'Sam', provider: 'clerk' })
    const loc = memoryLocation({ path: '/invite/friend-a' })
    render(wrap(<SiteApp channelOverride="dev" routerHook={loc.hook} preloadLibraryOnIdle={false} />))

    expect(screen.getByTestId('v3-onboarding').getAttribute('data-path')).toBe('friend')
    expect(screen.getByText('Friend A Shared a Lesson Set')).toBeTruthy()
    expect(screen.getByTestId('onboarding-friend-start')).toBeTruthy()
  })

  it('keeps the Back button consistently at the top and steps backwards cleanly', async () => {
    render(wrap(<V3Onboarding entry={{ kind: 'general' }} showSema={false} onFinished={vi.fn()} />))
    expect(screen.queryByTestId('onboarding-back')).toBeNull()
    fireEvent.click(screen.getByTestId('onboarding-next'))
    expect(await screen.findByText('Work It Out Yourself')).toBeTruthy()
    expect(screen.getByTestId('onboarding-back')).toBeTruthy()

    fireEvent.click(screen.getByTestId('onboarding-back'))
    expect(await screen.findByText('Move It and See')).toBeTruthy()

    fireEvent.click(screen.getByTestId('onboarding-skip'))
    expect(await screen.findByText('How Do You Want to Learn?')).toBeTruthy()
    expect(screen.getByTestId('onboarding-back')).toBeTruthy()
    fireEvent.click(screen.getByTestId('onboarding-back'))
    expect(await screen.findByText('Earn Your Cards')).toBeTruthy()
  })
})
