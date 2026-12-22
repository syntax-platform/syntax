import { beforeEach, describe, expect, it, vi } from 'vitest'
import { resetLabsCacheForTest, setLabEnabled } from '../core/labs'
import { groupOf } from '../core/storage/saved'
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
  const first = { lab: true, onOpen: false, seen: false, automated: false }

  it('plays once, the first time ever, and every time only for someone who asked for that', () => {
    expect(shouldPlayIntro(first)).toBe(true)
    expect(shouldPlayIntro({ ...first, seen: true })).toBe(false)
    expect(shouldPlayIntro({ ...first, seen: true, onOpen: true })).toBe(true)
    expect(shouldPlayIntro({ ...first, onOpen: true, reload: true })).toBe(false)
    expect(shouldPlayIntro({ ...first, onOpen: true, playedThisSession: true })).toBe(false)
  })

  it('never plays while its Labs flag is off, or in a test or a Dev States load', () => {
    expect(shouldPlayIntro({ ...first, lab: false })).toBe(false)
    expect(shouldPlayIntro({ ...first, automated: true })).toBe(false)
  })
})

describe('the intro on this device', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    resetLabsCacheForTest()
    document.body.innerHTML = '<div id="root"></div>'
  })

  it('does not play every time by default, and saves being turned on and off again', () => {
    expect(readIntroOnOpen()).toBe(false)
    writeIntroOnOpen(true)
    expect(readIntroOnOpen()).toBe(true)
    writeIntroOnOpen(false)
    expect(localStorage.getItem(INTRO_ON_OPEN_KEY)).toBeNull()
  })

  it('remembers when the first-open welcome has been seen', () => {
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
    // This test browser cannot run the intro's animations, so the intro gives up and Syntax shows.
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

  it('shows nothing at all when the device asks for less motion', () => {
    setLabEnabled('welcomeIntro', true)
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    maybePlayIntro()
    vi.unstubAllGlobals()
    expect(document.querySelector('[aria-label="Welcome to Syntax"]')).toBeNull()
    expect(hasSeenWelcomeIntro()).toBe(false)
  })
})
