import { isLabEnabled } from '../core/labs'
import { logInfo, logWarn } from '../core/log'
import { readSoundPreference } from '../settings/settingsModel'

/** Set once the intro has played on this device, so it plays only the first time. */
export const INTRO_SEEN_KEY = 'syntax.welcome-intro.seen.v1'
/** "Play Welcome Intro Every Time" in Settings, General. */
export const INTRO_EVERY_TIME_KEY = 'syntax.welcome-intro.every-time.v1'
/** Dev's States reload the page into a chosen state; that one load never plays the intro. */
export const INTRO_SKIP_ONCE_KEY = 'syntax.dev.skip-intro-once.v1'

export interface IntroChoice {
  lab: boolean
  everyTime: boolean
  seen: boolean
  /** A browser driven by a test or script, or a Dev States load. */
  automated: boolean
}

/** Whether the intro plays when Syntax opens. */
export function shouldPlayWelcomeIntro({ lab, everyTime, seen, automated }: IntroChoice): boolean {
  if (!lab || automated) return false
  return everyTime || !seen
}

function readFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1'
  } catch {
    return false
  }
}

export function readIntroEveryTime(): boolean {
  return readFlag(INTRO_EVERY_TIME_KEY)
}

export function writeIntroEveryTime(next: boolean): boolean {
  try {
    if (next) localStorage.setItem(INTRO_EVERY_TIME_KEY, '1')
    else localStorage.removeItem(INTRO_EVERY_TIME_KEY)
    return true
  } catch {
    return false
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

const OVERLAY_STYLE =
  'position:fixed;inset:0;z-index:2147483000;background:#000;color-scheme:dark;overflow:hidden;touch-action:none'

let playing = false

/**
 * Covers the page in black at once and plays the welcome intro over it, loading its code and sound only now.
 * Anything that fails simply uncovers Syntax and leaves a log entry. `gesture` says the person just clicked.
 */
export function playWelcomeIntroNow(gesture: boolean): void {
  if (playing || typeof document === 'undefined') return
  playing = true
  const overlay = document.createElement('div')
  overlay.style.cssText = OVERLAY_STYLE
  overlay.setAttribute('role', 'dialog')
  overlay.setAttribute('aria-label', 'Welcome to Syntax')
  document.body.appendChild(overlay)
  const root = document.getElementById('root')
  root?.setAttribute('inert', '')
  try {
    localStorage.setItem(INTRO_SEEN_KEY, '1')
  } catch {
    // Site data is blocked: the intro may play again next time.
  }
  const reducedMotion =
    typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const sound = readSoundPreference()
  logInfo('welcome', 'welcome.intro_started', 'Playing the welcome intro.', { reducedMotion, sound })

  import('./intro/welcomeIntroSequence')
    .then(({ playWelcomeIntro }) => playWelcomeIntro({ overlay, sound, reducedMotion, gesture }))
    .catch((error: unknown) => {
      logWarn('welcome', 'welcome.intro_failed', 'The welcome intro could not play, so Syntax opened without it.', {
        reason: error instanceof Error ? error.message : String(error),
      })
    })
    .finally(() => {
      overlay.remove()
      root?.removeAttribute('inert')
      playing = false
    })
}

/** Called once as Syntax starts: plays the intro when this is the first open, or every open if the person chose so. */
export function maybePlayWelcomeIntro(): void {
  const automated = (typeof navigator !== 'undefined' && navigator.webdriver) || takeSkipOnce()
  const choice = { lab: isLabEnabled('welcomeIntro'), everyTime: readIntroEveryTime(), seen: readFlag(INTRO_SEEN_KEY), automated }
  if (shouldPlayWelcomeIntro(choice)) playWelcomeIntroNow(false)
}
