import { useSyncExternalStore } from 'react'

/**
 * Whether the welcome is holding the screen. The site shows the welcome while nobody is signed in,
 * and keeps showing it after the account appears until the welcome has finished its last moments
 * (You're In, the age question, the first lesson card) and says where to go.
 */
let held = false
const listeners = new Set<() => void>()

function emit(): void {
  for (const listener of listeners) {
    try {
      listener()
    } catch {
      // A subscriber never breaks the welcome.
    }
  }
}

export function holdWelcome(): void {
  if (held) return
  held = true
  emit()
}

export function releaseWelcome(): void {
  if (!held) return
  held = false
  emit()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useWelcomeHold(): boolean {
  return useSyncExternalStore(subscribe, () => held, () => false)
}

export function resetWelcomeHoldForTest(): void {
  held = false
  emit()
}

/*
 * Where to go after a fresh load. Clerk's sign-up form watches the address (it wraps the
 * browser's history calls) and sends any address it does not know to the hosted sign-up page,
 * even while it is being taken off the screen. So the sign-in screen never changes the address
 * itself: it keeps the target here, for this tab only, and loads the page again. On start,
 * before anything of Clerk is drawn, the site moves to the target.
 */
const ENTRY_KEY = 'syntax.welcome.entry.v1'

/** Keeps the target and reloads. Returns false when this browser will not keep it. */
export function enterAfterLoad(target: string): boolean {
  try {
    sessionStorage.setItem(ENTRY_KEY, target)
  } catch {
    return false
  }
  window.location.reload()
  return true
}

/** Moves the address to a kept target, once. Call before the site first draws. */
export function applyEntryAfterLoad(): string | null {
  let target: string | null = null
  try {
    target = sessionStorage.getItem(ENTRY_KEY)
    sessionStorage.removeItem(ENTRY_KEY)
  } catch {
    return null
  }
  if (!target || !target.startsWith('/')) return null
  try {
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}#${target}`)
  } catch {
    window.location.hash = target
  }
  return target
}
