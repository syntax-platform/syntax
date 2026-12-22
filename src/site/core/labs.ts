import { useSyncExternalStore } from 'react'
import { getChannel, type SyntaxChannel } from './channel'
import { logInfo } from './log'

export const LABS_STORAGE_KEY = 'syntax.labs.v1'
export const LABS_WARNING_KEY = 'syntax.labs.warning-accepted.v1'

/**
 * One rollout stage per feature: the single source of truth for which channel gets it by default:
 * - 'opt-in':  Off by default everywhere (Dev, Beta, Stable). Learners opt in under Settings -> Labs.
 * - 'beta':    On by default on Beta (beta.syntax1.one) and in Dev, off by default on Stable (app.syntax1.one).
 *              Beta users can still turn it off in Labs; Stable users can still preview it early.
 * - 'default': On by default everywhere, kept briefly in Labs as a safe opt-out before removing the flag.
 */
export type LabRollout = 'opt-in' | 'beta' | 'default'

export interface LabDefinition {
  readonly id: LabId
  readonly title: string
  readonly description: string
  readonly rollout: LabRollout
}

/**
 * Every experimental or rolling-out feature in Syntax, defined once.
 * Gate call sites through `useLab('<id>')` or `isLabEnabled('<id>')` so unfinished experiments stay
 * cleanly sectioned off from core screens and can move `'opt-in' -> 'beta' -> 'default'` in one line.
 */
export const LABS = {
  pixelBanners: {
    id: 'pixelBanners',
    title: 'Pixel Page Banners',
    description:
      'Show pixel-art banner scenes across the top of Library, Settings, and What\'s New. Off by default for a tighter layout with more room for your courses.',
    rollout: 'opt-in',
  },
  newLibrary: {
    id: 'newLibrary',
    title: 'New Library',
    description:
      'A full-screen Syntax with no tabs: Home is one screen with the S and its keys, the Library shows one course at a time, and lessons open with nothing around them. Turn it off here anytime to return to the classic layout.',
    rollout: 'beta',
  },
  welcomeIntro: {
    id: 'welcomeIntro',
    title: 'Welcome Intro',
    description:
      'When Syntax opens, the S draws itself with music and lands on Home. Settings, General can turn it off or play it now.',
    rollout: 'beta',
  },
} as const satisfies Record<string, Omit<LabDefinition, 'id'> & { readonly id: string }>

export type LabId = keyof typeof LABS
export type LabState = Record<LabId, boolean>
type LabOverrides = Partial<Record<LabId, boolean>>

interface StoredLabsV2 {
  _v: 2
  overrides: LabOverrides
}

export const LAB_LIST: readonly LabDefinition[] = Object.values(LABS)

const LAB_IDS = Object.keys(LABS) as LabId[]
const listeners = new Set<() => void>()

/** Dev follows Beta, so what is opened locally is what ships next. The unit tests set it to Stable, whose layout most of them cover. */
const DEV_FOLLOWS: SyntaxChannel = import.meta.env?.VITE_DEV_LABS === 'stable' ? 'stable' : 'beta'

let cachedRaw: string | null | undefined = undefined
let cachedChannel: SyntaxChannel | undefined = undefined
let cachedOverrides: LabOverrides = {}
let cachedState: LabState = defaultLabState()

function rolloutOf(id: LabId): LabRollout {
  return LABS[id].rollout
}

/** Whether a lab starts turned on for the given channel. */
export function defaultLabEnabled(id: LabId, channel: SyntaxChannel = getChannel()): boolean {
  const rollout = rolloutOf(id)
  if (rollout === 'default') return true
  if (rollout === 'beta') return (channel === 'dev' || channel === 'local' ? DEV_FOLLOWS : channel) === 'beta'
  return false
}

function defaultLabState(channel: SyntaxChannel = getChannel()): LabState {
  const out = {} as LabState
  for (const id of LAB_IDS) {
    out[id] = defaultLabEnabled(id, channel)
  }
  return out
}

/**
 * Parses explicit user overrides from browser storage.
 * - v2 format (`{ _v: 2, overrides }`): stores only flags the user explicitly changed away from channel defaults.
 * - Legacy v1 format (`{ [id]: boolean }`): older builds wrote every lab on any toggle when all defaults were `false`.
 *   Preserve explicit `true` opt-ins, and preserve `false` only when it differs from a `'default'` flag so Beta users
 *   who previously toggled another lab are not stuck with Beta defaults frozen off.
 */
function parseLabOverrides(raw: string | null, channel: SyntaxChannel): LabOverrides {
  if (!raw) return {}
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const rec = parsed as Record<string, unknown>
    const out: LabOverrides = {}
    if (rec._v === 2 && rec.overrides && typeof rec.overrides === 'object' && !Array.isArray(rec.overrides)) {
      const ov = rec.overrides as Record<string, unknown>
      for (const id of LAB_IDS) {
        if (typeof ov[id] === 'boolean' && ov[id] !== defaultLabEnabled(id, channel)) {
          out[id] = ov[id]
        }
      }
      return out
    }
    for (const id of LAB_IDS) {
      if (typeof rec[id] !== 'boolean') continue
      const val = rec[id]
      if (val === true && !defaultLabEnabled(id, channel)) out[id] = true
      else if (val === false && rolloutOf(id) === 'default') out[id] = false
    }
    return out
  } catch {
    return {}
  }
}

function resolveState(overrides: LabOverrides, channel: SyntaxChannel): LabState {
  const state = defaultLabState(channel)
  for (const id of LAB_IDS) {
    if (typeof overrides[id] === 'boolean') state[id] = overrides[id]
  }
  return state
}

function readSnapshot(): LabState {
  const channel = getChannel()
  let raw: string | null = null
  try {
    raw = typeof localStorage !== 'undefined' ? localStorage.getItem(LABS_STORAGE_KEY) : null
  } catch {
    raw = null
  }
  if (raw === cachedRaw && channel === cachedChannel) return cachedState
  cachedRaw = raw
  cachedChannel = channel
  cachedOverrides = parseLabOverrides(raw, channel)
  cachedState = resolveState(cachedOverrides, channel)
  return cachedState
}

function notify(): void {
  cachedRaw = undefined
  cachedChannel = undefined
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
  return useSyncExternalStore(subscribe, () => readSnapshot()[id], () => defaultLabEnabled(id))
}

/** React hook returning the full map of Labs flags. */
export function useAllLabs(): LabState {
  return useSyncExternalStore(subscribe, readSnapshot, () => defaultLabState())
}

/** Toggles one Labs flag and persists only explicit overrides away from this channel's defaults. */
export function setLabEnabled(id: LabId, enabled: boolean): boolean {
  readSnapshot()
  const channel = getChannel()
  const nextOverrides: LabOverrides = { ...cachedOverrides }
  if (enabled === defaultLabEnabled(id, channel)) {
    delete nextOverrides[id]
  } else {
    nextOverrides[id] = enabled
  }
  try {
    if (typeof localStorage !== 'undefined') {
      if (Object.keys(nextOverrides).length === 0) {
        localStorage.removeItem(LABS_STORAGE_KEY)
      } else {
        const payload: StoredLabsV2 = { _v: 2, overrides: nextOverrides }
        localStorage.setItem(LABS_STORAGE_KEY, JSON.stringify(payload))
      }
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

/** Returns true if any Labs flag differs from this channel's default. */
export function hasCustomLabs(state: LabState = readSnapshot()): boolean {
  const channel = getChannel()
  return LAB_IDS.some(id => state[id] !== defaultLabEnabled(id, channel))
}

/** Resets every Labs flag back to this channel's defaults. */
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
  cachedChannel = undefined
  cachedOverrides = {}
  cachedState = defaultLabState()
}
