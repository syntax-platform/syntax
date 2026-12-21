// The one place the AI screens read from. It starts the feed
// when the first screen needs it, and starts afresh when a different person signs in.
import { useSyncExternalStore } from 'react'
import { getSessionStatus, getSiteAccount, subscribeAccount } from '../account'
import { logWarn } from '../core/log'
import { serverUrl } from '../core/server'
import { readDevAiOverride, readDevCreatePreset, subscribeMadeCourses } from '../create/space/createClient'
import { createServerSource } from './serverSource'
import type { Activity, AiConnection, AiJob, AiSource, ProblemKind, RemovedConnection, Result, UndoOutcome } from './types'

export type Connections =
  | { status: 'loading' }
  | { status: 'ready'; list: AiConnection[]; removed?: RemovedConnection[] }
  | { status: 'problem'; why: ProblemKind; say: string }

export interface AiState {
  connections: Connections
  activity: Activity
}

const NO_ACTIVITY: Activity = { jobs: [], people: {}, live: true }
const LOADING: AiState = { connections: { status: 'loading' }, activity: NO_ACTIVITY }

let state: AiState = LOADING
let source: AiSource | null = null
let stopWatching: (() => void) | null = null
let startedFor: string | null = null
const listeners = new Set<() => void>()

function set(next: Partial<AiState>) {
  state = { ...state, ...next }
  for (const listener of listeners) listener()
}

const problem = (why: ProblemKind, say: string): Connections => ({ status: 'problem', why, say })

/** Whose AIs to show, as one key: a change of person starts the feed again. */
function wanted(): string {
  const devPreset = readDevCreatePreset()
  if (devPreset) return `dev-preset:${devPreset}`
  if (!serverUrl()) return 'not-set-up'
  if (!getSiteAccount()) return 'signed-out'
  // While sign-in is still answering there is no token to ask with.
  return getSessionStatus() === 'ready' ? `person:${getSiteAccount()?.uid ?? ''}` : 'waiting'
}

async function restart() {
  const key = wanted()
  if (key === startedFor) return
  stop()
  startedFor = key
  const override = readDevAiOverride()
  if (override) {
    set({ connections: override.connections, activity: override.activity })
    return
  }
  if (key === 'not-set-up') return set({ ...LOADING, connections: problem('not-set-up', 'Connecting an AI is not switched on yet.') })
  if (key === 'signed-out') return set({ ...LOADING, connections: problem('signed-out', 'Sign in to connect an AI.') })
  set(LOADING)
  if (key === 'waiting') return
  const next = createServerSource()
  source = next
  stopWatching = next.watch(activity => set({ activity }))
  await refreshConnections()
}

function stop() {
  stopWatching?.()
  stopWatching = null
  source = null
  startedFor = null
}

export async function refreshConnections(): Promise<void> {
  const from = source
  if (!from) return
  const hadReady = state.connections.status === 'ready'
  if (!hadReady) set({ connections: { status: 'loading' } })
  const answer = await from.connections()
  if (source !== from) return
  if (answer.ok) return set({ connections: { status: 'ready', ...answer.value } })
  logWarn('ai', 'ai.connections_failed', answer.say, { why: answer.why, preserved: hadReady && answer.why === 'failed' })
  // Keep the last-known-good connection list across momentary background refresh hiccups.
  if (hadReady && answer.why === 'failed') return
  set({ connections: problem(answer.why, answer.say) })
}

function without(id: string) {
  if (state.connections.status !== 'ready') return
  const { list, removed } = state.connections
  set({ connections: { status: 'ready', list: list.filter(item => item.id !== id), removed: removed?.filter(item => item.id !== id) } })
}

/** Disconnects an AI, or, for one Syntax removed, stops telling the person about it. */
export async function disconnectAi(id: string): Promise<Result<null>> {
  if (readDevCreatePreset()) {
    without(id)
    return { ok: true, value: null }
  }
  if (!source) return { ok: false, why: 'failed', say: 'Try again in a moment.' }
  const answer = await source.disconnect(id)
  if (answer.ok) without(id)
  if (!answer.ok) logWarn('ai', 'ai.disconnect_failed', answer.say, { why: answer.why })
  return answer
}

export async function undoJob(job: AiJob): Promise<Result<UndoOutcome>> {
  if (readDevCreatePreset()) {
    set({
      activity: {
        ...state.activity,
        jobs: state.activity.jobs.map(item => (item.id === job.id ? { ...item, undone: true, canUndo: false } : item)),
      },
    })
    return { ok: true, value: { undone: 1, kept: [] } }
  }
  if (!source) return { ok: false, why: 'failed', say: 'Try again in a moment.' }
  const answer = await source.undo(job)
  if (!answer.ok) logWarn('ai', 'ai.undo_failed', answer.say, { runId: job.id, why: answer.why })
  return answer
}

const restartNow = () => void restart()
let unwire: (() => void)[] = []

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  if (listeners.size === 1) {
    unwire = [subscribeAccount(restartNow), subscribeMadeCourses(restartNow)]
    const onFocus = () => document.visibilityState === 'visible' && void refreshConnections()
    const onChanged = () => void refreshConnections()
    document.addEventListener('visibilitychange', onFocus)
    window.addEventListener('online', onFocus)
    window.addEventListener('syntax:ai-connections-changed', onChanged)
    unwire.push(
      () => document.removeEventListener('visibilitychange', onFocus),
      () => window.removeEventListener('online', onFocus),
      () => window.removeEventListener('syntax:ai-connections-changed', onChanged),
    )
    restartNow()
  }
  return () => {
    listeners.delete(listener)
    if (listeners.size > 0) return
    for (const undo of unwire) undo()
    unwire = []
    stop()
    state = LOADING
  }
}

export function useAi(): AiState {
  return useSyncExternalStore(subscribe, () => state, () => LOADING)
}
