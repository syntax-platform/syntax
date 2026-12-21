import { useSyncExternalStore } from 'react'
import { getChannel } from './channel'
import { logInfo } from './log'

export const LABS_STORAGE_KEY = 'syntax.labs.v1'
export const LABS_WARNING_KEY = 'syntax.labs.warning-accepted.v1'

export interface LabDefinition {
  readonly id: LabId
  readonly title: string
  readonly description: string
  readonly defaultEnabled: boolean
  /** On from the start in Beta, where what Stable gets next is tried first. Anyone can still turn it off. */
  readonly onInBeta?: boolean
  readonly stage: 'experimental' | 'preview'
}

/**
 * Every experimental feature in Syntax, defined once and off unless opted in, or unless Beta tries it first.
 * Gate call sites through `useLab('<id>')` or `isLabEnabled('<id>')` so unfinished experiments stay
 * cleanly sectioned off from core screens and can be graduated or deleted in one place.
 */
export const LABS = {
  pixelBanners: {
    id: 'pixelBanners',
    title: 'Pixel Page Banners',
    description:
      'Show pixel-art banner scenes across the top of Library, Settings, and What\'s New. Off by default for a tighter layout with more room for your courses.',
    defaultEnabled: false,
    stage: 'experimental',
  },
  newLibrary: {
    id: 'newLibrary',
    title: 'New Library',
    description:
      'A full-screen Syntax with no tabs: Home is one screen with the S and its keys, the Library is a course player, and lessons open with nothing around them. Turn it off here anytime.',
    defaultEnabled: false,
    onInBeta: true,
    stage: 'experimental',
  },
  welcomeIntro: {
    id: 'welcomeIntro',
    title: 'Welcome Intro',
    description:
      'When Syntax opens, the S draws itself with music and lands on Home. Settings, General can turn it off or play it now.',
    defaultEnabled: false,
    onInBeta: true,
    stage: 'experimental',
  },
} as const satisfies Record<string, Omit<LabDefinition, 'id'> & { readonly id: string }>

export type LabId = keyof typeof LABS
export type LabState = Record<LabId, boolean>

export const LAB_LIST: readonly LabDefinition[] = Object.values(LABS)

const LAB_IDS = Object.keys(LABS) as LabId[]
const listeners = new Set<() => void>()

let cachedRaw: string | null | undefined = undefined
let cachedState: LabState = defaultLabState()

function defaultOf(id: LabId): boolean {
  const lab: LabDefinition = LABS[id]
  return lab.defaultEnabled || (lab.onInBeta === true && getChannel() === 'beta')
}

function defaultLabState(): LabState {
  const out = {} as LabState
  for (const id of LAB_IDS) {
    out[id] = defaultOf(id)
  }
  return out
}

function parseLabState(raw: string | null): LabState {
  const base = defaultLabState()
  if (!raw) return base
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return base
    const rec = parsed as Record<string, unknown>
    for (const id of LAB_IDS) {
      if (typeof rec[id] === 'boolean') base[id] = rec[id]
    }
  } catch {
    return base
  }
  return base
}

function readSnapshot(): LabState {
  let raw: string | null = null
  try {
    raw = typeof localStorage !== 'undefined' ? localStorage.getItem(LABS_STORAGE_KEY) : null
  } catch {
    raw = null
  }
  if (raw === cachedRaw) return cachedState
  cachedRaw = raw
  cachedState = parseLabState(raw)
  return cachedState
}

function notify(): void {
  cachedRaw = undefined
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === LABS_STORAGE_KEY || event.key === LABS_WARNING_KEY) {
      notify()
    }
  }
  if (typeof window !== 'undefined') window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    if (typeof window !== 'undefined') window.removeEventListener('storage', onStorage)
  }
}

/** Reads whether a single Labs feature is enabled right now. */
export function isLabEnabled(id: LabId): boolean {
  return readSnapshot()[id]
}

/** Reads all Labs flags synchronously. */
export function readAllLabs(): LabState {
  return readSnapshot()
}

/** React hook that re-renders whenever the given Labs flag changes. */
export function useLab(id: LabId): boolean {
  return useSyncExternalStore(subscribe, () => readSnapshot()[id], () => defaultOf(id))
}

/** React hook returning the full map of Labs flags. */
export function useAllLabs(): LabState {
  return useSyncExternalStore(subscribe, readSnapshot, defaultLabState)
}

/** Toggles one Labs flag and persists it to browser storage. */
export function setLabEnabled(id: LabId, enabled: boolean): boolean {
  const next: LabState = { ...readSnapshot(), [id]: enabled }
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LABS_STORAGE_KEY, JSON.stringify(next))
    }
  } catch {
    return false
  }
  notify()
  logInfo('settings', 'labs.toggled', `${enabled ? 'Enabled' : 'Disabled'} lab "${id}".`, {
    lab: id,
    enabled,
  })
  return true
}

/** Returns true if any Labs flag differs from its default. */
export function hasCustomLabs(state: LabState = readSnapshot()): boolean {
  return LAB_IDS.some(id => state[id] !== defaultOf(id))
}

/** Resets every Labs flag back to its default. */
export function resetAllLabs(): boolean {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(LABS_STORAGE_KEY)
    }
  } catch {
    return false
  }
  notify()
  logInfo('settings', 'labs.reset', 'Reset all Labs features back to defaults.')
  return true
}

/** Whether the learner has acknowledged the one-time Labs warning on this device. */
export function hasAcceptedLabsWarning(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(LABS_WARNING_KEY) === '1'
  } catch {
    return false
  }
}

/** Marks the one-time Labs warning as accepted on this device. */
export function acceptLabsWarning(): boolean {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LABS_WARNING_KEY, '1')
    }
  } catch {
    return false
  }
  notify()
  logInfo('settings', 'labs.warning_accepted', 'Accepted the Labs warning on this device.')
  return true
}

/** Clears cached state in unit tests after localStorage.clear(). */
export function resetLabsCacheForTest(): void {
  cachedRaw = undefined
  cachedState = defaultLabState()
}
