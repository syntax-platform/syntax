// Where the questions and the work on them are kept: a database in this browser, since drawings and pictures are too
// large for the storage everything else uses. Nothing here is sent anywhere.
import { readDeviceOwner } from '../core/sync/syncState'
import { logInfo, logWarn } from '../core/log'
import { assignmentOf, inOrder, newId, type Question } from './model'

const DB = 'syntax.assignments.v1'
type Table = 'questions' | 'pictures'

export const whoIsHere = (): string => readDeviceOwner() ?? ''

let opening: Promise<IDBDatabase> | null = null
function open(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const asked = indexedDB.open(DB, 1)
    asked.onupgradeneeded = () => {
      for (const table of ['questions', 'pictures'] satisfies Table[]) asked.result.createObjectStore(table, { keyPath: 'id' }).createIndex('who', 'who')
    }
    asked.onsuccess = () => {
      const db = asked.result
      // The browser can close it, or another tab may need a newer one: the next use opens it again.
      const gone = () => { opening = null }
      db.onclose = gone
      db.onversionchange = () => { db.close(); gone() }
      resolve(db)
    }
    asked.onerror = () => reject(asked.error ?? new Error('The database did not open.'))
  }).catch(error => {
    opening = null
    throw error
  })
  return opening
}

async function use<T>(name: Table, mode: IDBTransactionMode, work: (table: IDBObjectStore) => IDBRequest<T> | null): Promise<T | undefined> {
  const db = await open()
  return new Promise((resolve, reject) => {
    const turn = db.transaction(name, mode)
    const asked = work(turn.objectStore(name))
    turn.oncomplete = () => resolve(asked?.result)
    turn.onerror = turn.onabort = () => reject(turn.error ?? new Error('The database refused.'))
  })
}

// ---- Telling the other pages and tabs --------------------------------------------------------------

type Heard = (id: string | null) => void
const heard = new Set<Heard>()
const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(DB)
if (channel) channel.onmessage = event => heard.forEach(tell => tell(event.data as string | null))
function told(id: string | null) {
  channel?.postMessage(id)
}
/** Hears of a question another tab changed. Null: any of them. */
export function onElsewhere(tell: Heard): () => void {
  heard.add(tell)
  return () => { heard.delete(tell) }
}

// ---- The questions -----------------------------------------------------------------------------------

/** Work from before anyone signed in here belongs to whoever then does, as learning does (claimDevice in core/auth/deviceOwner.ts). */
async function join(who: string): Promise<void> {
  if (who === '') return
  for (const name of ['pictures', 'questions'] satisfies Table[]) {
    const all = (await use(name, 'readonly', table => table.index('who').getAll('') as IDBRequest<{ id: string }[]>)) ?? []
    if (all.length) await use(name, 'readwrite', table => { all.forEach(one => table.put({ ...one, who })); return null })
  }
}

/** This person's questions, the one changed last first. */
export async function readQuestions(): Promise<Question[]> {
  const who = whoIsHere()
  await join(who)
  const all = (await use('questions', 'readonly', table => table.index('who').getAll(who) as IDBRequest<Question[]>)) ?? []
  return all.sort((a, b) => b.changedAt - a.changedAt)
}

/** The questions of one assignment, in order. */
export const readAssignment = async (id: string): Promise<Question[]> => inOrder((await readQuestions()).filter(one => assignmentOf(one) === id))

export async function readQuestion(id: string): Promise<Question | null> {
  await join(whoIsHere())
  const found = await use('questions', 'readonly', table => table.get(id) as IDBRequest<Question | undefined>)
  return found && found.who === whoIsHere() ? found : null
}

let asked = false
/** Asks the browser not to clear this away when the device is full. Firefox would put a question to the person, so it is not asked there. */
function keepForGood() {
  if (asked || /firefox/i.test(navigator.userAgent)) return
  asked = true
  void navigator.storage?.persist?.().catch(() => undefined)
}

export async function writeQuestion(question: Question): Promise<void> {
  try {
    await use('questions', 'readwrite', table => table.put(question))
  } catch (error) {
    logWarn('assignments', 'assignments.not_saved', 'Work on an assignment could not be saved on this device.', { reason: String(error) })
    throw error
  }
  keepForGood()
  told(question.id)
}

/** The first pictures were kept as the Blob itself. */
type Kept = { who: string; bytes: ArrayBuffer; type: string } | { who: string; blob: Blob }

/** Kept as bytes: a private window in Safari refuses a Blob. */
export async function writePicture(blob: Blob): Promise<string> {
  const id = newId()
  const bytes = await blob.arrayBuffer()
  await use('pictures', 'readwrite', table => table.put({ id, who: whoIsHere(), bytes, type: blob.type }))
  return id
}
export async function readPicture(id: string): Promise<Blob | null> {
  const found = await use('pictures', 'readonly', table => table.get(id) as IDBRequest<Kept | undefined>)
  if (!found || found.who !== whoIsHere()) return null
  return 'blob' in found ? found.blob : new Blob([found.bytes], { type: found.type })
}
/** Questions framed in one picture share it, so it goes with the last of them. `but` is the question that let go of it. */
export async function letPictureGo(id: string, but: string): Promise<void> {
  if ((await readQuestions()).some(one => one.picture === id && one.id !== but)) return
  await use('pictures', 'readwrite', table => table.delete(id) as IDBRequest<undefined>)
}

export async function removeQuestion({ id, picture }: Question): Promise<void> {
  await use('questions', 'readwrite', table => table.delete(id) as IDBRequest<undefined>)
  told(id)
  if (picture) await letPictureGo(picture, id)
}
export async function removeAssignment(id: string): Promise<void> {
  for (const one of await readAssignment(id)) await removeQuestion(one)
}
/** Its other questions take the name too. `but` is the one it was changed on, which writes its own. */
export async function renameAssignment(id: string, name: string, but: string): Promise<void> {
  const who = whoIsHere()
  await use('questions', 'readwrite', table => {
    const asked = table.index('who').getAll(who) as IDBRequest<Question[]>
    asked.onsuccess = () => { for (const one of asked.result) if (assignmentOf(one) === id && one.id !== but) table.put({ ...one, name }) }
    return null
  })
  told(null)
}

/** Delete Everything: all of this person's, and nobody else's. */
export async function forgetAssignments(who: string): Promise<void> {
  if (typeof indexedDB === 'undefined') return
  try {
    let count = 0
    for (const name of ['questions', 'pictures'] satisfies Table[]) {
      const ids = (await use(name, 'readonly', table => table.index('who').getAllKeys(who))) ?? []
      if (ids.length) await use(name, 'readwrite', table => { ids.forEach(id => table.delete(id)); return null })
      count += ids.length
    }
    if (!count) return
    told(null)
    logInfo('assignments', 'assignments.forgotten', 'Took the assignments off this device.', { count })
  } catch (error) {
    logWarn('assignments', 'assignments.not_forgotten', 'The assignments could not be taken off this device.', { reason: String(error) })
  }
}
