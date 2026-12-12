import { logWarn } from '../log'
import { readSoundPreference } from '../../settings/settingsModel'
import { scheduleSound, type LessonSound, type SoundOptions } from './voices'

export type { LessonSound, SoundOptions } from './voices'
export { LESSON_SOUNDS, scheduleSound, soundRenderSeconds } from './voices'

let context: AudioContext | null = null
let unavailableLogged = false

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

function liveContext(): AudioContext | null {
  const Ctor = audioContextCtor()
  if (!Ctor) {
    logUnavailable()
    return null
  }
  try {
    if (!context) context = new Ctor()
  } catch {
    logUnavailable()
    return null
  }
  if (context.state === 'suspended') {
    context.resume().catch(() => {
      logUnavailable()
    })
  }
  return context
}

export function playSound(name: LessonSound, options?: SoundOptions): void {
  try {
    if (!soundsAllowed()) return
    const ctx = liveContext()
    if (!ctx) return
    scheduleSound(ctx, ctx.destination, name, options, ctx.currentTime)
  } catch {
    logUnavailable()
  }
}

/** Test hook so each case starts with a fresh player. */
export function resetSoundForTests(): void {
  unavailableLogged = false
  const current = context
  context = null
  if (current) {
    void current.close().catch(() => {})
  }
}
