import { readText, writeText } from './storage/device'
import { useSyncExternalStore } from 'react'
import { getChannel, type SyntaxChannel } from './channel'
import { logInfo } from './log'

export const LABS_STORAGE_KEY = 'syntax.labs.v1'
export const LABS_WARNING_KEY = 'syntax.labs.warning-accepted.v1'

/**
 * One rollout stage per feature: the single source of truth for which channel gets it by default:
 * - 'opt-in':  Off by default everywhere (Dev, Beta, Stable). Learners opt in under Settings -> Labs.
 * - 'beta':    On by default on Alpha, Beta and in Dev, off by default on Stable.
 *              Beta users can still turn it off in Labs; Stable users can still preview it early.
 * - 'default': On by default everywhere, kept briefly in Labs as a safe opt-out before removing the flag.
 */
type LabRollout = 'opt-in' | 'beta' | 'default'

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
const LABS = {
  welcomeIntro: {
    id: 'welcomeIntro',
    title: 'Welcome Intro',
    description:
      'The first time Syntax opens, the S opens and says welcome. Settings, General can play it now, or every time.',
    rollout: 'beta',
  },
  oneRunButton: {
    id: 'oneRunButton',
    title: 'New Code Screen',
    description: 'Where you write code there is one button, Run, and one place that shows what you got. Code you put together from pieces runs too.',
    rollout: 'beta',
  },
  planProblems: {
    id: 'planProblems',
    title: 'Problems With a Plan',
    description: 'Maths problems on a graph with a numbered plan: first solved for you, then a line at a time, then on your own.',
    rollout: 'opt-in',
  },
  coursePictures: {
    id: 'coursePictures',
    title: 'Course Pictures',
    description: 'A course an AI makes gets its own pixel picture of what it is about. Open Syntax again after changing this.',
    rollout: 'opt-in',
  },
  assignments: {
    id: 'assignments',
    title: 'Assignments',
    description: "Do a teacher's own question by hand, with paper beside it to type and draw on. It opens from the menu, and is kept on this device only.",
    rollout: 'opt-in',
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
  if (rollout === 'beta') return (channel === 'dev' || channel === 'local' ? DEV_FOLLOWS : channel) !== 'stable'
  return false
}

function defaultLabState(channel: SyntaxChannel = getChannel()): LabState {
  const out = {} as LabState
  for (const id of LAB_IDS) {
    out[id] = defaultLabEnabled(id, channel)
  }
  return out
}

/** Only what the person changed away from this channel's defaults is saved. */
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
  const raw = readText(LABS_STORAGE_KEY)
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
  const payload: StoredLabsV2 = { _v: 2, overrides: nextOverrides }
  const saved = Object.keys(nextOverrides).length === 0 ? null : JSON.stringify(payload)
  if (!writeText(LABS_STORAGE_KEY, saved)) return false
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
  if (!writeText(LABS_STORAGE_KEY, null)) return false
  notify()
  logInfo('settings', 'labs.reset', 'Reset all Labs features back to defaults.')
  return true
}

/** Whether the learner has acknowledged the one-time Labs warning on this device. */
export function hasAcceptedLabsWarning(): boolean {
  return readText(LABS_WARNING_KEY) === '1'
}

/** Marks the one-time Labs warning as accepted on this device. */
export function acceptLabsWarning(): boolean {
  if (!writeText(LABS_WARNING_KEY, '1')) return false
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
