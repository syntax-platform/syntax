/**
 * TRIAL ONLY (trial/home-hover): three ways a raised tile can answer the pointer, so the owner can feel them side by
 * side with their own mouse. The chosen one is kept and the rest are deleted before anything goes to `next`.
 */
export type PressFeel = 'held' | 'lift' | 'lean'

export const PRESS_FEELS: readonly { feel: PressFeel; label: string; short: string; line: string }[] = [
  { feel: 'held', label: '1. Press to Tilt (Recommended)', short: 'Press to Tilt', line: 'The cursor only makes it glint. Hold the button down and it sinks and tips toward your finger, and follows it with a little weight.' },
  { feel: 'lift', label: '2. Ready to Press', short: 'Ready to Press', line: 'The cursor lifts it a hair and makes it glint. Holding it down tips it toward your finger, as in 1.' },
  { feel: 'lean', label: '3. As Before', short: 'As Before', line: 'Leans toward the cursor without a press, as you last saw it.' },
]

const KEY = 'syntax.trial.pressFeel'
const listeners = new Set<() => void>()

function first(): PressFeel {
  const asked = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('press')
  const kept = typeof localStorage === 'undefined' ? null : localStorage.getItem(KEY)
  const known = (value: string | null) => PRESS_FEELS.some(item => item.feel === value)
  return (known(asked) ? asked : known(kept) ? kept : 'held') as PressFeel
}

let current: PressFeel = first()

export const pressFeel = () => current

export function setPressFeel(feel: PressFeel) {
  current = feel
  try {
    localStorage.setItem(KEY, feel)
  } catch {
    // A browser that keeps nothing still switches for this visit.
  }
  listeners.forEach(listener => listener())
}

export function onPressFeel(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
