// The door of a language: load it, and run a program with its tests. What its mistakes mean is in the course package
// (languages/). A new language is one more file here and one more line in ENGINES.
import { useSyncExternalStore } from 'react'
import type { CodeTest, RawRun, RawTest } from '@syntax-platform/course/parts/code/run'
import type { WorkLanguage } from '@syntax-platform/course/languages'
import type { OnProgress, Watch } from './box'

export interface Job {
  source: string
  files?: readonly { name: string; code: string }[]
  tests: readonly CodeTest[]
  seed?: number
  each?: true
}
export interface RunProgress { line?: string; test?: RawTest }

export interface Language {
  /** Fetches and starts it. Asked for again, it is there already. */
  load(onProgress?: OnProgress): Promise<void>
  run(job: Job, watch: Watch<RunProgress>): Promise<RawRun>
  /** Does what can be done of a run before it is asked for. Only for a language that takes a while to make a program. */
  prepare?(job: Job): Promise<void>
}

const DOORS: Record<WorkLanguage, () => Promise<Language>> = {
  python: () => import('./python').then(all => all.python),
  java: () => import('./java').then(all => all.java),
}
export const languageOf = (name: WorkLanguage): Promise<Language> => DOORS[name]()

/** This browser is from before what the language stands on. */
export class TooOld extends Error {}

/** How far a language is on its way here: from 0 to 1, or why there is none. */
export interface Arrival { part: number; at: 'coming' | 'ready' | 'failed' | 'too-old' }
const arrivals = new Map<WorkLanguage, Arrival>()
const watching = new Set<() => void>()
const say = (name: WorkLanguage, next: Arrival) => {
  arrivals.set(name, next)
  watching.forEach(tell => tell())
}
const NOT_ASKED: Arrival = { part: 0, at: 'coming' }

/** The language, started. Asked for again after a failure, it is fetched again. */
export async function startLanguage(name: WorkLanguage): Promise<Language> {
  const before = arrivals.get(name)
  if (!before || before.at === 'failed') say(name, NOT_ASKED)
  try {
    const language = await languageOf(name)
    await language.load(part => say(name, { part, at: 'coming' }))
    if (arrivals.get(name)?.at !== 'ready') say(name, { part: 1, at: 'ready' })
    return language
  } catch (error) {
    say(name, { part: 0, at: error instanceof TooOld ? 'too-old' : 'failed' })
    throw error
  }
}
export function useArrival(name: WorkLanguage): Arrival {
  return useSyncExternalStore(tell => {
    watching.add(tell)
    return () => { watching.delete(tell) }
  }, () => arrivals.get(name) ?? NOT_ASKED)
}
