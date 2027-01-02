// app.syntax1.one can be turned off, and then sends everybody to the same place on beta.syntax1.one. A browser keeps what
// it saved apart for every address, so the first time it arrives here this brings over what it saved there: scripts/app-site
// is the page that hands it out, and it answers this address only. Nothing is taken away there. Assignments and papers can be
// larger than one answer, so they come in slices, and the page goes back and forth until it has the last.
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
/** One slice of the assignments and papers there, as text: where it starts, and how long all of it is. */
interface Parcel { from: number; whole: number; text: string; failed?: string }
export interface Carried { kept: Record<string, string>; parcel: string | null }

/** The page over there is one small file. Longer than this it does not come, and Syntax opens without it. */
const ANSWER_MS = 8_000

/**
 * Brings it over. Never fails: what could not come is still there, and is asked for again at the next visit from there.
 * Answers false when this page is on its way back there for the next slice, so nothing may open yet.
 */
export async function carryOver(from: string = import.meta.env.VITE_SYNTAX_APP_ORIGIN ?? '', leave = (url: string) => window.location.replace(url)): Promise<boolean> {
  if (!from || from === window.location.origin) return true
  const frame = document.createElement('iframe')
  frame.hidden = true
  frame.src = `${from}/`
  try {
    const { kept, parcel } = await answerOf(frame, from)
    const slice = parcel ? JSON.parse(parcel) as Parcel : null
    if (!slice?.from) takeKept(kept)
    if (slice) {
      if (slice.failed) throw new Error(slice.failed)
      const next = await keepSlice(slice)
      if (next !== null) {
        const { pathname, search, hash } = window.location
        leave(`${from}${pathname}${search}${search ? '&' : '?'}part=${next}${hash}`)
        return false
      }
      await takeDatabases(ownersMatch(kept[DEVICE_OWNER_KEY] ?? null))
    }
    frame.contentWindow?.postMessage('syntax:carried', from)
    applyColorMode(readColorModePreference())
    logInfo('app', 'storage.carried_over', 'Brought over what this browser saved at the other address.', { keys: Object.keys(kept).length, databases: slice?.whole ?? 0 })
    // The word has to arrive before the frame goes.
    await new Promise(resolve => setTimeout(resolve, 50))
  } catch (error) {
    logWarn('app', 'storage.not_carried_over', 'What this browser saved at the other address could not all be brought over. It is still there.', { reason: error instanceof Error ? error.message : String(error) })
  } finally {
    frame.remove()
  }
  return true
}

function answerOf(frame: HTMLIFrameElement, from: string): Promise<Carried> {
  return new Promise<Carried>((resolve, reject) => {
    const stop = (end: () => void) => {
      window.clearTimeout(timer)
      window.removeEventListener('message', hear)
      end()
    }
    const hear = (event: MessageEvent<Partial<Carried> | null>) => {
      if (event.origin !== from || event.source !== frame.contentWindow) return
      const { kept, parcel = null } = event.data ?? {}
      if (kept) stop(() => resolve({ kept, parcel }))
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

const SLICES = 'syntax.carry.v1'
const settled = <T>(asked: IDBRequest<T>) => new Promise<T>((resolve, reject) => {
  asked.onsuccess = () => resolve(asked.result)
  asked.onerror = () => reject(asked.error ?? new Error('the database refused'))
})

async function slices(): Promise<IDBDatabase> {
  const asked = indexedDB.open(SLICES, 1)
  asked.onupgradeneeded = () => asked.result.createObjectStore('slices', { keyPath: 'from' })
  return settled(asked)
}

/** Puts a slice with the ones before it. Answers where the next one starts, or null when this was the last. */
async function keepSlice({ from, whole, text }: Parcel): Promise<number | null> {
  if (from === 0) await settled(indexedDB.deleteDatabase(SLICES))
  // An empty one would have it asked for again for ever.
  if (!text) throw new Error('a slice was empty')
  const db = await slices()
  try {
    await settled(db.transaction('slices', 'readwrite').objectStore('slices').put({ from, whole, text }))
  } finally {
    db.close()
  }
  return from + text.length < whole ? from + text.length : null
}

async function takeDatabases(mine: boolean): Promise<void> {
  const db = await slices()
  const all = await settled(db.transaction('slices').objectStore('slices').getAll() as IDBRequest<Parcel[]>)
  db.close()
  await settled(indexedDB.deleteDatabase(SLICES))
  const text = all.map(slice => slice.text).join('')
  if (all.some(slice => slice.whole !== text.length)) throw new Error('some slices are missing')
  for (const database of JSON.parse(text, bytesBack) as CarriedDatabase[]) if (mine || !database.name.startsWith(PAPER_DATABASE)) await takeDatabase(database)
}

/** A picture, sent as text, as what it was: bytes, a Blob or a File. */
function bytesBack(_key: string, value: unknown): unknown {
  const { $bytes, type, file } = (value ?? {}) as { $bytes?: string; type?: string; file?: string }
  if (typeof $bytes !== 'string') return value
  const bytes = Uint8Array.from(atob($bytes), letter => letter.charCodeAt(0))
  if (type === undefined) return bytes.buffer
  return file === undefined ? new Blob([bytes], { type }) : new File([bytes], file, { type })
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
