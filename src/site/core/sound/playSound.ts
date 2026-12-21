import { logWarn } from '../log'
import { readSoundPreference } from '../../settings/settingsModel'
import { scheduleSound, type LessonSound, type SoundOptions } from './voices'

export type { LessonSound, SoundOptions } from './voices'
export { LESSON_SOUNDS, scheduleSound, soundRenderSeconds } from './voices'

const STALE_SOUND_MS = 250
const UNLOCK_EVENTS = ['pointerdown', 'keydown'] as const

let context: AudioContext | null = null
let unavailableLogged = false
let unlockAttached = false
let devicesWarmed = false

function warmAudioDevices(): void {
  if (devicesWarmed || !soundsAllowed() || typeof navigator === 'undefined') return
  const devices = navigator.mediaDevices
  if (!devices || typeof devices.enumerateDevices !== 'function') return
  devicesWarmed = true
  // Warming the browser's audio device list off the main thread keeps the first `new AudioContext()` fast (no permission prompt).
  const run = () => {
    if (!soundsAllowed()) return
    void devices.enumerateDevices().catch(() => {})
  }
  if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(run, { timeout: 2000 })
  } else if (typeof window !== 'undefined') {
    window.setTimeout(run, 1000)
  }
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

function detachUnlockListeners(): void {
  if (!unlockAttached || typeof window === 'undefined') return
  for (const type of UNLOCK_EVENTS) {
    window.removeEventListener(type, handleFirstGesture, true)
  }
  unlockAttached = false
}

function handleFirstGesture(): void {
  if (!soundsAllowed()) return
  const Ctor = audioContextCtor()
  if (!Ctor) {
    detachUnlockListeners()
    return
  }
  try {
    if (!context || context.state === 'closed') context = new Ctor()
  } catch {
    detachUnlockListeners()
    return
  }
  if (context.state === 'running') {
    detachUnlockListeners()
    return
  }
  const current = context
  void current.resume().then(() => {
    if (context === current && current.state === 'running') detachUnlockListeners()
  }).catch(() => {})
}

function attachUnlockListeners(): void {
  if (unlockAttached || typeof window === 'undefined') return
  for (const type of UNLOCK_EVENTS) {
    window.addEventListener(type, handleFirstGesture, { capture: true, passive: true })
  }
  unlockAttached = true
}

attachUnlockListeners()
warmAudioDevices()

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
    if (ctx.state === 'running') {
      detachUnlockListeners()
      scheduleSound(ctx, ctx.destination, name, options, ctx.currentTime)
      return
    }
    // Suspended before the first press, or, on an iPhone, interrupted by a call or a locked screen.
    const requestedAt = Date.now()
    void ctx.resume().then(
      () => {
        if (context !== ctx) return
        if (ctx.state === 'running') detachUnlockListeners()
        if (ctx.state !== 'running' || !soundsAllowed()) return
        if (Date.now() - requestedAt > STALE_SOUND_MS) return
        try {
          scheduleSound(ctx, ctx.destination, name, options, ctx.currentTime)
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
  detachUnlockListeners()
  const current = context
  context = null
  if (current) {
    void current.close().catch(() => {})
  }
  attachUnlockListeners()
}
