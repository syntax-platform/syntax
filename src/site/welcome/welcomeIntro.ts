import { isLabEnabled } from '../core/labs'
import { bootLayer, holdBoot, leaveBoot, raiseBoot } from '../core/boot'
import { logInfo, logWarn } from '../core/log'
import { prefersReducedMotion } from '../core/theme/reducedMotion'
import { readSoundPreference } from '../settings/settingsModel'

/** "Play Intro Every Time" in Settings, General: on when this holds '1'. */
export const INTRO_ON_OPEN_KEY = 'syntax.intro.on-open.v1'
/** Set to '1' once the first open has said "welcome". Someone who comes back is let straight in. */
export const INTRO_WELCOME_SEEN_KEY = 'syntax.intro.welcome-seen.v1'
/** Set in sessionStorage once the intro plays in this tab, so refreshes never replay it while reopening a closed tab does. */
export const INTRO_PLAYED_SESSION_KEY = 'syntax.intro.played-session.v1'
/** Dev's States reload the page into a chosen state; that one load never plays the intro. */
export const INTRO_SKIP_ONCE_KEY = 'syntax.dev.skip-intro-once.v1'

export interface IntroChoice {
  lab: boolean
  /** Asked for every time in Settings. */
  onOpen: boolean
  seen: boolean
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
  seen,
  automated,
  reload = false,
  playedThisSession = false,
}: IntroChoice): boolean {
  return lab && (onOpen || !seen) && !automated && !reload && !playedThisSession
}

export function readIntroOnOpen(): boolean {
  try {
    return localStorage.getItem(INTRO_ON_OPEN_KEY) === '1'
  } catch {
    return false
  }
}

export function writeIntroOnOpen(next: boolean): boolean {
  try {
    if (next) localStorage.setItem(INTRO_ON_OPEN_KEY, '1')
    else localStorage.removeItem(INTRO_ON_OPEN_KEY)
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

let playing = false

/** Plays the intro over whatever is there and hands the S back to the page. With reduced motion nothing plays. */
export async function playIntroNow(): Promise<void> {
  if (playing) return
  if (prefersReducedMotion()) {
    logInfo('welcome', 'welcome.intro_reduced_motion', 'The intro did not play because this device asks for less motion.')
    return
  }
  // Sound is only allowed inside the click itself, which is over by the time the intro's code has loaded.
  let audioContext: AudioContext | undefined
  if (readSoundPreference() && typeof AudioContext !== 'undefined') {
    audioContext = new AudioContext()
    void audioContext.resume().catch(() => {})
  }
  const layer = await raiseBoot()
  if (!layer) return
  await play(layer, audioContext)
  await leaveBoot()
}

/** Loads the intro's code and sound only now. Whatever fails leaves a log entry, and Syntax opens without it. */
async function play(layer: HTMLElement, audioContext?: AudioContext): Promise<void> {
  playing = true
  // Syntax is here already: nothing under the intro is being waited for.
  layer.querySelector('.boot-slow')?.remove()
  const root = document.getElementById('root')
  root?.setAttribute('inert', '')
  const sound = readSoundPreference()
  logInfo('welcome', 'welcome.intro_started', 'Playing the intro.', { sound })
  try {
    const { playIntro } = await import('./intro/intro')
    await playIntro({ layer, sound, audioContext })
  } catch (error) {
    logWarn('welcome', 'welcome.intro_failed', 'The intro could not play, so Syntax opened without it.', {
      reason: error instanceof Error ? error.message : String(error),
    })
  } finally {
    root?.removeAttribute('inert')
    playing = false
  }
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

/** Called once as Syntax starts: the very first open says "welcome", and so does every one if Settings asks for it. */
export function maybePlayIntro(): void {
  const layer = bootLayer()
  const automated = (typeof navigator !== 'undefined' && navigator.webdriver) || takeSkipOnce()
  const plays = shouldPlayIntro({
    lab: isLabEnabled('welcomeIntro'),
    onOpen: readIntroOnOpen(),
    seen: hasSeenWelcomeIntro(),
    automated,
    reload: isPageReload(),
    playedThisSession: hasPlayedThisSession(),
  })
  // Only where the S stands in the middle: a page with a bar has it in the bar from the first frame.
  if (!plays || !layer || document.documentElement.dataset.boot !== 'middle' || prefersReducedMotion()) return
  markPlayedThisSession()
  markWelcomeIntroSeen()
  holdBoot(play(layer))
}
