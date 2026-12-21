import { beforeEach, describe, expect, it, vi } from 'vitest'
import { resetLabsCacheForTest, setLabEnabled } from '../core/labs'
import { groupOf } from '../core/storage/saved'
import {
  INTRO_EVERY_TIME_KEY,
  INTRO_SEEN_KEY,
  INTRO_SKIP_ONCE_KEY,
  maybePlayWelcomeIntro,
  readIntroEveryTime,
  shouldPlayWelcomeIntro,
  skipIntroOnNextLoad,
  writeIntroEveryTime,
} from './welcomeIntro'

const base = { lab: true, everyTime: false, seen: false, automated: false }

describe('when the welcome intro plays', () => {
  it('plays the first time and not again', () => {
    expect(shouldPlayWelcomeIntro(base)).toBe(true)
    expect(shouldPlayWelcomeIntro({ ...base, seen: true })).toBe(false)
  })

  it('plays every time once the person turns that on', () => {
    expect(shouldPlayWelcomeIntro({ ...base, seen: true, everyTime: true })).toBe(true)
  })

  it('never plays while its Labs flag is off, or in a test or a Dev States load', () => {
    expect(shouldPlayWelcomeIntro({ ...base, lab: false, everyTime: true })).toBe(false)
    expect(shouldPlayWelcomeIntro({ ...base, automated: true })).toBe(false)
  })
})

describe('the intro on this device', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    resetLabsCacheForTest()
    document.body.innerHTML = '<div id="root"></div>'
  })

  it('saves and clears the every-time setting', () => {
    expect(readIntroEveryTime()).toBe(false)
    writeIntroEveryTime(true)
    expect(readIntroEveryTime()).toBe(true)
    writeIntroEveryTime(false)
    expect(localStorage.getItem(INTRO_EVERY_TIME_KEY)).toBeNull()
  })

  it('names its keys in the saved list, the setting as a setting', () => {
    expect(groupOf(INTRO_EVERY_TIME_KEY)).toBe('settings')
    expect(groupOf(INTRO_SEEN_KEY)).toBe('device')
    expect(groupOf(INTRO_SKIP_ONCE_KEY)).toBe('device')
  })

  it('covers the page, marks itself seen, and uncovers Syntax when it cannot play', async () => {
    setLabEnabled('welcomeIntro', true)
    maybePlayWelcomeIntro()
    expect(localStorage.getItem(INTRO_SEEN_KEY)).toBe('1')
    expect(document.getElementById('root')?.hasAttribute('inert')).toBe(true)
    // This test browser has no sound, so the intro gives up and Syntax shows.
    await vi.waitFor(() => expect(document.querySelector('[aria-label="Welcome to Syntax"]')).toBeNull())
    expect(document.getElementById('root')?.hasAttribute('inert')).toBe(false)
  })

  it('stays away for one load after Dev States asks', () => {
    setLabEnabled('welcomeIntro', true)
    skipIntroOnNextLoad()
    maybePlayWelcomeIntro()
    expect(localStorage.getItem(INTRO_SEEN_KEY)).toBeNull()
    expect(sessionStorage.getItem(INTRO_SKIP_ONCE_KEY)).toBeNull()
  })
})
