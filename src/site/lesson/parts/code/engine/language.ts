// The door of a language: load it, and run a program with its tests. What its mistakes mean is in the course package
// (languages/). A new language is one more file here and one more line in ENGINES.
import { useSyncExternalStore } from 'react'
import type { CodeTest, RawRun, RawTest } from '@syntax-platform/course/parts/code/run'
import { largeLibraries, rulesOf, type WorkLanguage } from '@syntax-platform/course/languages'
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
  /** Only fetches it, for a lesson that comes later. */
  fetchAhead?(): Promise<unknown>
  /** Does what can be done of a run before it is asked for. Only for a language that takes a while to make a program. */
  prepare?(job: Job): Promise<void>
}

/** What has to be run: a language, and in its files the large libraries that it brings in. */
export interface Asks { language: WorkLanguage; files: readonly { code: string; solution?: string }[] }
/** A language by itself, or with libraries: each is started on its own. */
const nameOf = (asks: Asks) => [asks.language, ...largeLibraries(asks)].join('+')

/** What the learner waits for, by name. */
export const calledOf = (asks: Asks): string => largeLibraries(asks).join(', ').replace(/, ([^,]+)$/, ' and $1') || rulesOf(asks.language).name
/** Megabytes, so it is not started before its lesson is open. */
export const isLarge = (asks: Asks): boolean => !!rulesOf(asks.language).large || largeLibraries(asks).length > 0

const DOORS: Record<WorkLanguage, (libraries: readonly string[]) => Promise<Language>> = {
  python: libraries => libraries.length ? import('./pythonFull').then(all => all.pythonFull(libraries)) : import('./python').then(all => all.python),
  java: () => import('./java').then(all => all.java),
}
export const languageOf = (asks: Asks): Promise<Language> => DOORS[asks.language](largeLibraries(asks))

/** This browser is from before what the language stands on. */
export class TooOld extends Error {}
/** What this lesson needs is not in the chat's card, which is one file. */
export class NotInCard extends Error {}

/** How far a language is on its way here: from 0 to 1, or why there is none. */
export interface Arrival { part: number; at: 'coming' | 'ready' | 'failed' | 'too-old' | 'not-in-card' }
const arrivals = new Map<string, Arrival>()
const watching = new Set<() => void>()
const say = (name: string, next: Arrival) => {
  arrivals.set(name, next)
  watching.forEach(tell => tell())
}
const NOT_ASKED: Arrival = { part: 0, at: 'coming' }

/** The language, started. Asked for again after a failure, it is fetched again. */
export async function startLanguage(asks: Asks): Promise<Language> {
  const name = nameOf(asks)
  const before = arrivals.get(name)
  if (!before || before.at === 'failed') say(name, NOT_ASKED)
  try {
    const language = await languageOf(asks)
    await language.load(part => say(name, { part, at: 'coming' }))
    if (arrivals.get(name)?.at !== 'ready') say(name, { part: 1, at: 'ready' })
    return language
  } catch (error) {
    say(name, { part: 0, at: error instanceof TooOld ? 'too-old' : error instanceof NotInCard ? 'not-in-card' : 'failed' })
    throw error
  }
}
export function useArrival(asks: Asks): Arrival {
  const name = nameOf(asks)
  return useSyncExternalStore(tell => {
    watching.add(tell)
    return () => { watching.delete(tell) }
  }, () => arrivals.get(name) ?? NOT_ASKED)
}
