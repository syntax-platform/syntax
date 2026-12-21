import { isLabEnabled } from '../core/labs'
import { logInfo, logWarn } from '../core/log'
import { readSoundPreference } from '../settings/settingsModel'
import type { IntroMode } from './intro/IntroScreen'

/** "Play Intro When Syntax Opens" in Settings, General: on unless this holds '0'. */
export const INTRO_ON_OPEN_KEY = 'syntax.intro.on-open.v1'
/** Set to '1' once the first open has said "welcome to Syntax", so later opens play the S alone. */
export const INTRO_WELCOME_SEEN_KEY = 'syntax.intro.welcome-seen.v1'
/** Set in sessionStorage once the intro plays in this tab, so refreshes never replay it while reopening a closed tab does. */
export const INTRO_PLAYED_SESSION_KEY = 'syntax.intro.played-session.v1'
/** Dev's States reload the page into a chosen state; that one load never plays the intro. */
export const INTRO_SKIP_ONCE_KEY = 'syntax.dev.skip-intro-once.v1'

export interface IntroChoice {
  lab: boolean
  onOpen: boolean
  /** A browser driven by a test or script, or a Dev States load. */
  automated: boolean
  /** Browser reload (Cmd+R / F5): never replay the intro on refresh. */
  reload?: boolean
  /** Already played in this browser tab session. */
  playedThisSession?: boolean
}

/** Whether the intro plays when Syntax opens. */
export function shouldPlayIntro({
  lab,
  onOpen,
  automated,
  reload = false,
  playedThisSession = false,
}: IntroChoice): boolean {
  return lab && onOpen && !automated && !reload && !playedThisSession
}

export function readIntroOnOpen(): boolean {
  try {
    return localStorage.getItem(INTRO_ON_OPEN_KEY) !== '0'
  } catch {
    return true
  }
}

export function writeIntroOnOpen(next: boolean): boolean {
  try {
    if (next) localStorage.removeItem(INTRO_ON_OPEN_KEY)
    else localStorage.setItem(INTRO_ON_OPEN_KEY, '0')
    return true
  } catch {
    return false
  }
}

export function hasSeenWelcomeIntro(): boolean {
  try {
    return localStorage.getItem(INTRO_WELCOME_SEEN_KEY) === '1'
  } catch {
    return false
  }
}

export function markWelcomeIntroSeen(): void {
  try {
    localStorage.setItem(INTRO_WELCOME_SEEN_KEY, '1')
  } catch {
    // Site data is blocked: the welcome may play again on next open, which is harmless.
  }
}

function takeSkipOnce(): boolean {
  try {
    const skip = sessionStorage.getItem(INTRO_SKIP_ONCE_KEY) === '1'
    if (skip) sessionStorage.removeItem(INTRO_SKIP_ONCE_KEY)
    return skip
  } catch {
    return false
  }
}

/** Dev's States call this before reloading into a state. */
export function skipIntroOnNextLoad(): void {
  try {
    sessionStorage.setItem(INTRO_SKIP_ONCE_KEY, '1')
  } catch {
    // Site data is blocked: the intro may play, which is harmless.
  }
}

const OVERLAY_STYLE = 'position:fixed;inset:0;z-index:2147483000;overflow:hidden;touch-action:none'

const prefersReducedMotion = () =>
  typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

let playing = false

/**
 * Covers the page at once and plays the intro over it, loading its code and sound only now. Anything that fails simply
 * uncovers Syntax and leaves a log entry. `gesture` says the person just clicked. With reduced motion nothing plays.
 */
export function playIntroNow(gesture: boolean, mode: IntroMode = 'full'): void {
  if (playing || typeof document === 'undefined') return
  if (prefersReducedMotion()) {
    logInfo('welcome', 'welcome.intro_reduced_motion', 'The intro did not play because this device asks for less motion.')
    return
  }
  playing = true
  const overlay = document.createElement('div')
  overlay.style.cssText = OVERLAY_STYLE
  overlay.style.background = document.documentElement.dataset.theme === 'dark' ? '#0b0c10' : '#ffffff'
  overlay.setAttribute('role', 'dialog')
  overlay.setAttribute('aria-label', 'Welcome to Syntax')
  document.body.appendChild(overlay)
  const root = document.getElementById('root')
  root?.setAttribute('inert', '')
  const sound = readSoundPreference()
  // Sound is only allowed inside the click itself, which is over by the time the intro's code has loaded.
  let audioContext: AudioContext | undefined
  if (sound && gesture && typeof AudioContext !== 'undefined') {
    try {
      audioContext = new AudioContext()
      if (audioContext.state === 'suspended') void audioContext.resume().catch(() => {})
    } catch {
      audioContext = undefined
    }
  }
  logInfo('welcome', 'welcome.intro_started', 'Playing the intro.', { sound, mode })

  import('./intro/IntroScreen')
    .then(({ playIntro }) => playIntro({ overlay, sound, mode, audioContext }))
    .catch((error: unknown) => {
      logWarn('welcome', 'welcome.intro_failed', 'The intro could not play, so Syntax opened without it.', {
        reason: error instanceof Error ? error.message : String(error),
      })
    })
    .finally(() => {
      overlay.remove()
      root?.removeAttribute('inert')
      playing = false
    })
}

function isPageReload(): boolean {
  try {
    const entry = performance.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined
    return entry?.type === 'reload'
  } catch {
    return false
  }
}

function hasPlayedThisSession(): boolean {
  try {
    return sessionStorage.getItem(INTRO_PLAYED_SESSION_KEY) === '1'
  } catch {
    return false
  }
}

function markPlayedThisSession(): void {
  try {
    sessionStorage.setItem(INTRO_PLAYED_SESSION_KEY, '1')
  } catch {
    // Site data is blocked: refresh guard falls back to Navigation Timing.
  }
}

/**
 * Called once as Syntax starts: says "welcome to Syntax" and draws the S on the very first open, and draws the S alone on
 * every later fresh open (never on a page refresh in the same tab), unless the person turned the intro off.
 */
export function maybePlayIntro(): void {
  const automated = (typeof navigator !== 'undefined' && navigator.webdriver) || takeSkipOnce()
  const reload = isPageReload()
  const playedThisSession = hasPlayedThisSession()
  if (
    !shouldPlayIntro({
      lab: isLabEnabled('welcomeIntro'),
      onOpen: readIntroOnOpen(),
      automated,
      reload,
      playedThisSession,
    })
  ) {
    return
  }
  if (prefersReducedMotion()) return
  markPlayedThisSession()
  const firstOpen = !hasSeenWelcomeIntro()
  if (firstOpen) markWelcomeIntroSeen()
  playIntroNow(false, firstOpen ? 'full' : 'short')
}
