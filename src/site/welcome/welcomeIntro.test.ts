import { beforeEach, describe, expect, it, vi } from 'vitest'
import { groupOf } from '../core/storage/saved'

type Intro = typeof import('./welcomeIntro')
let intro: Intro

/** Syntax as it opens: the first frame (index.html) has drawn the S, and nothing of Syntax has run yet. */
beforeEach(async () => {
  localStorage.clear()
  sessionStorage.clear()
  document.body.innerHTML = '<div id="root"></div><div id="boot"><div class="boot-s"></div></div>'
  document.documentElement.dataset.boot = 'middle'
  vi.resetModules()
  const { setLabEnabled } = await import('../core/labs')
  setLabEnabled('welcomeIntro', true)
  intro = await import('./welcomeIntro')
})

const plays = () => document.getElementById('root')!.hasAttribute('inert')

describe('when the intro plays', () => {
  const first = { lab: true, seen: false, automated: false }

  it('plays once, the first time ever', () => {
    const { shouldPlayIntro } = intro
    expect(shouldPlayIntro(first)).toBe(true)
    expect(shouldPlayIntro({ ...first, seen: true })).toBe(false)
    expect(shouldPlayIntro({ ...first, reload: true })).toBe(false)
    expect(shouldPlayIntro({ ...first, playedThisSession: true })).toBe(false)
  })

  it('never plays while its Labs flag is off, or in a test or a Dev States load', () => {
    expect(intro.shouldPlayIntro({ ...first, lab: false })).toBe(false)
    expect(intro.shouldPlayIntro({ ...first, automated: true })).toBe(false)
  })
})

describe('the intro on this device', () => {
  it('names its keys in the saved list', () => {
    for (const key of [intro.INTRO_WELCOME_SEEN_KEY, intro.INTRO_PLAYED_SESSION_KEY, intro.INTRO_SKIP_ONCE_KEY]) expect(groupOf(key)).toBe('device')
  })

  it('covers the page on the first open, is then marked seen, and uncovers Syntax when it cannot play', async () => {
    expect(intro.hasSeenWelcomeIntro()).toBe(false)
    intro.maybePlayIntro()
    expect(intro.hasSeenWelcomeIntro()).toBe(true)
    expect(plays()).toBe(true)
    // This test browser cannot run the intro's animations, so the intro gives up and Syntax shows.
    await vi.waitFor(() => expect(plays()).toBe(false), { timeout: 4000 })
  })

  it('does not play again in the same tab', () => {
    sessionStorage.setItem(intro.INTRO_PLAYED_SESSION_KEY, '1')
    intro.maybePlayIntro()
    expect(plays()).toBe(false)
  })

  it('does not play over a page whose bar was there from the first frame', () => {
    document.documentElement.dataset.boot = 'bar'
    intro.maybePlayIntro()
    expect(plays()).toBe(false)
    expect(intro.hasSeenWelcomeIntro()).toBe(false)
  })

  it('stays away while somebody connects an AI, also when signing in led away and back, and plays on a later visit', () => {
    window.history.replaceState(null, '', '/connect?client_id=gemini')
    intro.maybePlayIntro()
    expect(plays()).toBe(false)
    window.history.replaceState(null, '', '/')
    sessionStorage.setItem('syntax.welcome.return.v1', JSON.stringify({ route: '/connect?client_id=gemini', at: Date.now() }))
    intro.maybePlayIntro()
    expect(plays()).toBe(false)
    expect(intro.hasSeenWelcomeIntro()).toBe(false)
    sessionStorage.clear()
    intro.maybePlayIntro()
    expect(plays()).toBe(true)
  })

  it('stays away for one load after Dev States asks', () => {
    intro.skipIntroOnNextLoad()
    intro.maybePlayIntro()
    expect(plays()).toBe(false)
    expect(sessionStorage.getItem(intro.INTRO_SKIP_ONCE_KEY)).toBeNull()
  })

  it('shows nothing at all when the device asks for less motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    intro.maybePlayIntro()
    vi.unstubAllGlobals()
    expect(plays()).toBe(false)
    expect(intro.hasSeenWelcomeIntro()).toBe(false)
  })
})
