import { logWarn } from '../log'
import { whenIdle } from '../whenIdle'
import { readSoundPreference } from '../../settings/settingsModel'
import { prepareSounds, scheduleSound, type LessonSound, type SoundOptions } from './voices'

export type { LessonSound, SoundOptions } from './voices'

const STALE_SOUND_MS = 250
const REST_AFTER_MS = 20_000
const WAKE_EVENTS = ['pointerdown', 'keydown'] as const

let context: AudioContext | null = null
let unavailableLogged = false
let audioWarmed = false

/**
 * To make the player takes a phone up to half a second, and the first press on the page used to pay for it. It is made in a
 * quiet moment instead, once the browser knows its devices, and stays silent: only a press may start it. Then the sounds
 * themselves are worked out.
 */
function warmAudio(): void {
  if (audioWarmed || !soundsAllowed() || typeof window === 'undefined') return
  audioWarmed = true
  whenIdle(() => {
    if (!soundsAllowed()) return
    const known = navigator.mediaDevices?.enumerateDevices?.().catch(() => {}) ?? Promise.resolve()
    void known.then(() => whenIdle(() => {
      const Ctor = audioContextCtor()
      if (context || !Ctor || !soundsAllowed()) return
      try {
        context = new Ctor()
        // Where sound needs no press first it would run from here on.
        restAfter(REST_AFTER_MS)
        // One that cannot be worked out ahead is made in the press, as they all were.
        void prepareSounds(context, run => void whenIdle(run, 'last')).catch(() => {})
      } catch {
        // The first press tries again, and says so when it cannot.
      }
    }, 'last'))
  }, 'last')
}

function logUnavailable(): void {
  if (unavailableLogged) return
  unavailableLogged = true
  logWarn('sound', 'sound.unavailable', 'Sounds could not start on this device.')
}

function soundsAllowed(): boolean {
  if (!readSoundPreference()) return false
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return false
  return true
}

function audioContextCtor(): (typeof AudioContext) | null {
  if (typeof window === 'undefined') return null
  const ctor = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  return ctor ?? null
}

/** When the last sound asked for has ended, echo and all, on the player's own clock. */
let soundsEnd = 0
/** Asked to rest, and not yet asked to wake: a browser still says `running` for a moment. */
let resting = false
let restTimer: number | undefined

/**
 * A player that runs keeps a phone's sound hardware awake with nothing playing, so it rests once nothing has been heard or
 * pressed for a while, and at once on a page nobody sees. It never rests on a sound that has not ended.
 */
function restAfter(ms: number): void {
  window.clearTimeout(restTimer)
  const ctx = context
  if (!ctx || ctx.state !== 'running' || resting) return
  // Wireless headphones play it a moment after the clock says so.
  const left = Math.max(0, (soundsEnd + (ctx.outputLatency || 0) - ctx.currentTime) * 1000)
  if (left + ms > 0) {
    restTimer = window.setTimeout(() => restAfter(0), left + ms)
    return
  }
  resting = true
  void ctx.suspend().catch(() => {})
}

/** Any press or key wakes the player, so it runs by the time the finger lets go and the sound is asked for. */
async function wake(ctx: AudioContext): Promise<void> {
  if (resting || ctx.state !== 'running') {
    resting = false
    await ctx.resume()
  }
  if (context === ctx) restAfter(document.hidden ? 0 : REST_AFTER_MS)
}

function onPress(): void {
  if (!soundsAllowed()) return
  const Ctor = audioContextCtor()
  if (!Ctor) return stopListening()
  try {
    if (!context || context.state === 'closed') context = new Ctor()
  } catch {
    return stopListening()
  }
  void wake(context).catch(() => {})
}

const onHidden = () => { if (document.hidden) restAfter(0) }

function stopListening(): void {
  if (typeof window === 'undefined') return
  for (const type of WAKE_EVENTS) window.removeEventListener(type, onPress, true)
  document.removeEventListener('visibilitychange', onHidden)
}

function listen(): void {
  if (typeof window === 'undefined') return
  for (const type of WAKE_EVENTS) window.addEventListener(type, onPress, { capture: true, passive: true })
  document.addEventListener('visibilitychange', onHidden)
}

listen()
warmAudio()

/** Plays it now, on a player that runs. */
function start(ctx: AudioContext, name: LessonSound, options?: SoundOptions): void {
  soundsEnd = Math.max(soundsEnd, scheduleSound(ctx, ctx.destination, name, options, ctx.currentTime))
  restAfter(REST_AFTER_MS)
}

function liveContext(): AudioContext | null {
  const Ctor = audioContextCtor()
  if (!Ctor) {
    logUnavailable()
    return null
  }
  try {
    if (!context || context.state === 'closed') context = new Ctor()
  } catch {
    logUnavailable()
    return null
  }
  return context
}

export function playSound(name: LessonSound, options?: SoundOptions): void {
  try {
    if (!soundsAllowed()) return
    const ctx = liveContext()
    if (!ctx) return
    if (ctx.state === 'running' && !resting) return start(ctx, name, options)
    // Not yet awake from its rest, or, on an iPhone, interrupted by a call or a locked screen.
    const requestedAt = Date.now()
    void wake(ctx).then(
      () => {
        if (context !== ctx) return
        if (ctx.state !== 'running' || !soundsAllowed()) return
        if (Date.now() - requestedAt > STALE_SOUND_MS) return
        try {
          start(ctx, name, options)
        } catch {
          logUnavailable()
        }
      },
      () => {
        logUnavailable()
      },
    )
  } catch {
    logUnavailable()
  }
}

/** Test hook so each case starts with a fresh player. */
export function resetSoundForTests(): void {
  unavailableLogged = false
  stopListening()
  window.clearTimeout(restTimer)
  soundsEnd = 0
  resting = false
  const current = context
  context = null
  if (current) {
    void current.close().catch(() => {})
  }
  listen()
}
