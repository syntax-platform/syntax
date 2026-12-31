// app.syntax1.one can be turned off, and then sends everybody to the same place on beta.syntax1.one. A browser keeps what
// it saved apart for every address, so the first time it arrives here this brings over what it saved there: scripts/app-site
// is the page that hands it out, and it answers this address only. Nothing is taken away there.
import { mergedCoursesText, SAVED_COURSES_KEY } from '../../courses/saved'
import { COURSE_STATE_STORAGE_KEY, mergedStateText } from '../../courses/courseStateStore'
import { logInfo, logWarn } from '../log'
import { CONFIRMED_KEY, DEVICE_OWNER_KEY } from '../sync/syncState'
import { applyColorMode, readColorModePreference } from '../theme/colorMode'
import { PAPER_DATABASE, PAPER_LIST } from './papers'
import { groupOf, storedKeysOf, UNSENT_WORK } from './saved'

interface CarriedStore {
  name: string
  keyPath: string | string[] | null
  autoIncrement: boolean
  indexes: { name: string; keyPath: string | string[]; unique: boolean; multiEntry: boolean }[]
  keys: IDBValidKey[]
  values: unknown[]
}
interface CarriedDatabase { name: string; version: number; stores: CarriedStore[] }
export interface Carried { kept: Record<string, string>; databases: CarriedDatabase[] }

/** The page over there is one small file. Longer than this it does not come, and Syntax opens without it. */
const ANSWER_MS = 8_000

/** Brings it over. Never fails: what could not come is still there, and is asked for again at the next visit from there. */
export async function carryOver(from: string = import.meta.env.VITE_SYNTAX_APP_ORIGIN ?? ''): Promise<void> {
  if (!from || from === window.location.origin) return
  const frame = document.createElement('iframe')
  frame.hidden = true
  frame.src = `${from}/`
  try {
    const carried = await answerOf(frame, from)
    takeKept(carried.kept)
    const mine = ownersMatch(carried.kept[DEVICE_OWNER_KEY] ?? null)
    for (const database of carried.databases) if (mine || !database.name.startsWith(PAPER_DATABASE)) await takeDatabase(database)
    frame.contentWindow?.postMessage('syntax:carried', from)
    applyColorMode(readColorModePreference())
    logInfo('app', 'storage.carried_over', 'Brought over what this browser saved at the other address.', { keys: Object.keys(carried.kept).length, databases: carried.databases.length })
    // The word has to arrive before the frame goes.
    await new Promise(resolve => setTimeout(resolve, 50))
  } catch (error) {
    logWarn('app', 'storage.not_carried_over', 'What this browser saved at the other address could not be brought over. It is still there.', { reason: error instanceof Error ? error.message : String(error) })
  } finally {
    frame.remove()
  }
}

function answerOf(frame: HTMLIFrameElement, from: string): Promise<Carried> {
  return new Promise<Carried>((resolve, reject) => {
    const stop = (end: () => void) => {
      window.clearTimeout(timer)
      window.removeEventListener('message', hear)
      end()
    }
    const hear = (event: MessageEvent<Partial<Carried> & { failed?: string }>) => {
      if (event.origin !== from || event.source !== frame.contentWindow) return
      const { kept, databases, failed } = event.data ?? {}
      if (kept && Array.isArray(databases)) stop(() => resolve({ kept, databases }))
      else if (failed) stop(() => reject(new Error(failed)))
    }
    const timer = window.setTimeout(() => stop(() => reject(new Error('no answer'))), ANSWER_MS)
    window.addEventListener('message', hear)
    frame.addEventListener('load', () => frame.contentWindow?.postMessage('syntax:carry', from))
    document.body.append(frame)
  })
}

/** Work without a name joins whoever signs in, as claimDevice has it (core/auth/deviceOwner.ts). Two names are two people. */
function ownersMatch(there: string | null): boolean {
  const here = localStorage.getItem(DEVICE_OWNER_KEY)
  return !there || !here || there === here
}

/** All of it is saved, or none of it. */
export function takeKept(there: Record<string, string>): void {
  const before = new Map<string, string | null>()
  try {
    for (const [key, text] of toTake(there)) {
      before.set(key, localStorage.getItem(key))
      localStorage.setItem(key, text)
    }
  } catch (error) {
    for (const [key, text] of before) {
      if (text === null) localStorage.removeItem(key)
      else localStorage.setItem(key, text)
    }
    throw error
  }
}

function toTake(there: Record<string, string>): [string, string][] {
  const absent = (key: string) => localStorage.getItem(key) === null
  const waiting = Object.entries(there).filter(([key]) => key.startsWith(UNSENT_WORK) && absent(key))
  const owner = there[DEVICE_OWNER_KEY]
  if (owner && !ownersMatch(owner)) {
    // Somebody else's. It waits for them to sign in here, as work left unsent on a shared device does.
    const work = { [COURSE_STATE_STORAGE_KEY]: there[COURSE_STATE_STORAGE_KEY] ?? null, [SAVED_COURSES_KEY]: there[SAVED_COURSES_KEY] ?? null }
    const key = UNSENT_WORK + owner
    return Object.values(work).some(Boolean) && absent(key) && !(key in there) ? [...waiting, [key, JSON.stringify(work)]] : waiting
  }

  const untouched = storedKeysOf('learning').every(absent)
  const taken = waiting
  for (const [key, text] of Object.entries(there)) {
    const group = groupOf(key)
    const wanted = key === DEVICE_OWNER_KEY || key === PAPER_LIST || (group !== null && group !== 'device')
    // What the account last confirmed is true only of exactly the work it was said about.
    if (!wanted || (key === CONFIRMED_KEY && !untouched)) continue
    const here = localStorage.getItem(key)
    if (here === null) taken.push([key, text])
    else if (key === COURSE_STATE_STORAGE_KEY) taken.push([key, mergedStateText(here, text)])
    else if (key === SAVED_COURSES_KEY) taken.push([key, mergedCoursesText(here, text)])
    else if (key === PAPER_LIST) taken.push([key, JSON.stringify([...new Set([...JSON.parse(here) as string[], ...JSON.parse(text) as string[]])])])
  }
  return taken
}

/** Assignments are added one by one. A paper is one drawing, so one that is here already stays as it is. */
async function takeDatabase({ name, version, stores }: CarriedDatabase): Promise<void> {
  const there = (await indexedDB.databases?.())?.find(one => one.name === name)
  if (there && name.startsWith(PAPER_DATABASE)) return
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const asked = indexedDB.open(name, Math.max(version, there?.version ?? 0))
    asked.onupgradeneeded = () => {
      for (const { name: store, keyPath, autoIncrement, indexes } of stores) {
        if (asked.result.objectStoreNames.contains(store)) continue
        const table = asked.result.createObjectStore(store, { keyPath, autoIncrement })
        for (const index of indexes) table.createIndex(index.name, index.keyPath, index)
      }
    }
    asked.onsuccess = () => resolve(asked.result)
    asked.onerror = () => reject(asked.error ?? new Error(`${name} did not open`))
    asked.onblocked = () => reject(new Error(`${name} is in use`))
  })
  try {
    const known = stores.filter(store => store.keys.length && db.objectStoreNames.contains(store.name))
    if (!known.length) return
    await new Promise<void>((resolve, reject) => {
      const turn = db.transaction(known.map(store => store.name), 'readwrite')
      for (const { name: store, keys, values } of known) {
        const table = turn.objectStore(store)
        const here = table.getAllKeys()
        here.onsuccess = () => {
          const have = new Set(here.result.map(key => JSON.stringify(key)))
          keys.forEach((key, i) => { if (!have.has(JSON.stringify(key))) table.put(values[i], table.keyPath === null ? key : undefined) })
        }
      }
      turn.oncomplete = () => resolve()
      turn.onerror = turn.onabort = () => reject(turn.error ?? new Error(`${name} could not be saved`))
    })
  } finally {
    db.close()
  }
}
