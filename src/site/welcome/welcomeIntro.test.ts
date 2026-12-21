import { beforeEach, describe, expect, it, vi } from 'vitest'
import { resetLabsCacheForTest, setLabEnabled } from '../core/labs'
import { groupOf } from '../core/storage/saved'
import { Easing, Transformable } from './intro/Transforms'
import {
  hasSeenWelcomeIntro,
  INTRO_ON_OPEN_KEY,
  INTRO_PLAYED_SESSION_KEY,
  INTRO_SKIP_ONCE_KEY,
  INTRO_WELCOME_SEEN_KEY,
  markWelcomeIntroSeen,
  maybePlayIntro,
  readIntroOnOpen,
  shouldPlayIntro,
  skipIntroOnNextLoad,
  writeIntroOnOpen,
} from './welcomeIntro'

describe('when the intro plays', () => {
  it('plays on fresh open, unless turned off, reloaded, or already played in this tab session', () => {
    expect(shouldPlayIntro({ lab: true, onOpen: true, automated: false })).toBe(true)
    expect(shouldPlayIntro({ lab: true, onOpen: false, automated: false })).toBe(false)
    expect(shouldPlayIntro({ lab: true, onOpen: true, automated: false, reload: true })).toBe(false)
    expect(shouldPlayIntro({ lab: true, onOpen: true, automated: false, playedThisSession: true })).toBe(false)
  })

  it('never plays while its Labs flag is off, or in a test or a Dev States load', () => {
    expect(shouldPlayIntro({ lab: false, onOpen: true, automated: false })).toBe(false)
    expect(shouldPlayIntro({ lab: true, onOpen: true, automated: true })).toBe(false)
  })
})

describe('the intro on this device', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    resetLabsCacheForTest()
    document.body.innerHTML = '<div id="root"></div>'
  })

  it('is on by default, and saves being turned off and on again', () => {
    expect(readIntroOnOpen()).toBe(true)
    writeIntroOnOpen(false)
    expect(readIntroOnOpen()).toBe(false)
    writeIntroOnOpen(true)
    expect(localStorage.getItem(INTRO_ON_OPEN_KEY)).toBeNull()
  })

  it('remembers when the first-open Welcome intro has been seen', () => {
    expect(hasSeenWelcomeIntro()).toBe(false)
    markWelcomeIntroSeen()
    expect(hasSeenWelcomeIntro()).toBe(true)
  })

  it('names its keys in the saved list', () => {
    expect(groupOf(INTRO_ON_OPEN_KEY)).toBe('settings')
    expect(groupOf(INTRO_WELCOME_SEEN_KEY)).toBe('device')
    expect(groupOf(INTRO_PLAYED_SESSION_KEY)).toBe('device')
    expect(groupOf(INTRO_SKIP_ONCE_KEY)).toBe('device')
  })

  it('does not replay on a second load in the same tab session', () => {
    setLabEnabled('welcomeIntro', true)
    sessionStorage.setItem(INTRO_PLAYED_SESSION_KEY, '1')
    maybePlayIntro()
    expect(document.querySelector('[aria-label="Welcome to Syntax"]')).toBeNull()
  })

  it('covers the page, marks Welcome seen on first open, and uncovers Syntax when it cannot play', async () => {
    setLabEnabled('welcomeIntro', true)
    expect(hasSeenWelcomeIntro()).toBe(false)
    maybePlayIntro()
    expect(hasSeenWelcomeIntro()).toBe(true)
    expect(document.getElementById('root')?.hasAttribute('inert')).toBe(true)
    // This test browser cannot render or decode the intro's canvas/audio, so the intro gives up and Syntax shows.
    await vi.waitFor(() => expect(document.querySelector('[aria-label="Welcome to Syntax"]')).toBeNull(), { timeout: 4000 })
    expect(document.getElementById('root')?.hasAttribute('inert')).toBe(false)
  })

  it('stays away for one load after Dev States asks', () => {
    setLabEnabled('welcomeIntro', true)
    skipIntroOnNextLoad()
    maybePlayIntro()
    expect(document.querySelector('[aria-label="Welcome to Syntax"]')).toBeNull()
    expect(sessionStorage.getItem(INTRO_SKIP_ONCE_KEY)).toBeNull()
  })
})

describe("the intro's transforms, as osu-framework runs them", () => {
  it('starts a later transform from wherever the earlier one had got to', () => {
    // IntroTriangles: rulesetsScale.ScaleTo(0.8f, 1000) at 1450, then ScaleTo(1.3f, 1000) at 1850.
    const scale = new Transformable(1).to(1450, 0.8, 1000).to(1850, 1.3, 1000)
    expect(scale.at(1000)).toBe(1)
    expect(scale.at(1850)).toBeCloseTo(0.92)
    expect(scale.at(2350)).toBeCloseTo(1.11)
    expect(scale.at(5000)).toBe(1.3)
  })

  it('eases as osu-framework does', () => {
    const quint = new Transformable(1.2).to(2724, 0.4, 276, Easing.InQuint)
    expect(quint.at(2724 + 138)).toBeCloseTo(1.2 - 0.8 * 0.5 ** 5)
  })
})
