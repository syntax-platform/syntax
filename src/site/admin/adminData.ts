// What the portal has been told. An answer is kept, so going back to a list shows it at once while it is asked for
// again, and after any change everything on screen asks again.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { ChangeAnswer, ChangeName, Paged, ReadAnswers, ReadName } from './contract'
import { sessionGeneration } from '../core/auth/sessionToken'
import { callServer, type ServerReply } from '../core/server'

const PAGE = 25

const kept = new Map<string, unknown>()
let round = 0
let missed = false
const watchers = new Set<() => void>()
const tell = () => { for (const watcher of watchers) watcher() }
const watch = (watcher: () => void) => {
  watchers.add(watcher)
  return () => void watchers.delete(watcher)
}

/** Everything on screen asks again. */
export function refreshAdmin() {
  round += 1
  tell()
}

/** What is on screen is from before: the last time it was asked for again, no answer came. */
export const useMissed = () => useSyncExternalStore(watch, () => missed, () => missed)
function setMissed(next: boolean) {
  if (missed === next) return
  missed = next
  tell()
}

const call = <T>(name: string, input: unknown): Promise<ServerReply<T>> => callServer<T>('POST', `/api/admin/${name}`, input)

const views = new Map<string, unknown>()
/** State that is still there on the way back: what was looked for, and how far a list was opened. */
export function useView<T>(name: string, first: T): [T, (next: T) => void] {
  const key = `${sessionGeneration()} ${name}`
  const [value, setValue] = useState<T>(() => (views.has(key) ? (views.get(key) as T) : first))
  return [value, next => {
    views.set(key, next)
    setValue(next)
  }]
}

export interface Answer<T> {
  value: T | undefined
  state: 'here' | 'coming' | 'failed'
  /** Why there is nothing, in words. */
  say?: string
}

function useAnswers<N extends ReadName>(name: N, inputs: readonly object[]) {
  const now = useSyncExternalStore(watch, () => round, () => round)
  const keys = inputs.map(input => `${sessionGeneration()} ${name} ${JSON.stringify(input)}`)
  const all = keys.join('\n')
  const [problem, setProblem] = useState<{ all: string; say: string } | null>(null)
  useEffect(() => {
    let alive = true
    void Promise.all(inputs.map(input => call<ReadAnswers[N]>(name, input))).then(replies => {
      if (!alive) return
      const failed = replies.find(reply => !reply.ok)
      replies.forEach((reply, at) => { if (reply.ok) kept.set(keys[at]!, reply.value) })
      setProblem({ all, say: failed && !failed.ok ? failed.say : '' })
      setMissed(Boolean(failed) && keys.every(key => kept.has(key)))
    })
    return () => { alive = false }
    // The keys say everything about the inputs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, all, now])
  const say = problem?.all === all && problem.say ? problem.say : undefined
  return { values: keys.map(key => kept.get(key) as ReadAnswers[N] | undefined), say }
}

/** `hold`: while another input is on its way, the last answer stays on screen. */
export function useRead<N extends ReadName>(name: N, input: object = {}, hold = false): Answer<ReadAnswers[N]> {
  const { values: [now], say } = useAnswers(name, [input])
  const last = useRef(now)
  if (now) last.current = now
  const value = now ?? (hold && !say ? last.current : undefined)
  return { value, state: value ? 'here' : say ? 'failed' : 'coming', say }
}

type ListName = { [N in ReadName]: ReadAnswers[N] extends Paged<unknown> ? N : never }[ReadName]
type ItemOf<N extends ListName> = ReadAnswers[N]['items'][number]

/** A long list, a page at a time. `more` is left out once all of it is here. */
export function useList<N extends ListName>(name: N, input: object, idOf: (item: ItemOf<N>) => string) {
  const about = JSON.stringify(input)
  const [depth, setDepth] = useView(name, { about, pages: 1 })
  const pages = depth.about === about ? depth.pages : 1
  const { values, say } = useAnswers(name, Array.from({ length: pages }, (_, at) => ({ ...input, limit: PAGE, offset: at * PAGE })))
  const [first] = values
  // Somebody new at the top moves everyone down one, so the same item can be on two pages.
  const seen = new Map<string, ItemOf<N>>()
  for (const page of values) for (const item of (page?.items ?? []) as ItemOf<N>[]) if (!seen.has(idOf(item))) seen.set(idOf(item), item)
  const items = [...seen.values()]
  const total = first?.total ?? 0
  const loading = values.some(page => page === undefined)
  return {
    state: (first ? 'here' : say ? 'failed' : 'coming') as Answer<unknown>['state'],
    say, items, total,
    loading: Boolean(first) && loading && !say,
    more: first && pages * PAGE < total ? () => setDepth({ about, pages: pages + 1 }) : undefined,
  }
}

export async function changeAdmin(name: ChangeName, input: object): Promise<ServerReply<ChangeAnswer>> {
  const reply = await call<ChangeAnswer>(name, input)
  // A refusal often means somebody else got there first, so the screen catches up either way.
  refreshAdmin()
  return reply
}

export async function decideAdmin(requestId: string, agree: boolean): Promise<ServerReply<ChangeAnswer>> {
  const reply = await call<ChangeAnswer>('decide', { requestId, agree })
  refreshAdmin()
  return reply
}
