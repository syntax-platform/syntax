// Whether this server has a voice. Nobody knows before it has answered with one, and until then nothing on the screen speaks of it.
import { useSyncExternalStore } from 'react'

let here = false
const listeners = new Set<() => void>()
const listen = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

export function voiceIsHere(now = true) {
  if (here === now) return
  here = now
  listeners.forEach(listener => listener())
}
export const useVoiceHere = () => useSyncExternalStore(listen, () => here, () => here)
