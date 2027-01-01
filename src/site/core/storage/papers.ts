// The papers drawn on in lessons. Our own sheets are at the foot of this file. tldraw keeps each in a database of its own, under a start of its own, and lists their
// names in localStorage.
import { logWarn } from '../log'

const PAPER = 'syntax.paper.v1:'
const START = 'TLDRAW_DOCUMENT_v2'
const LIST = 'TLDRAW_DB_NAME_INDEX_v2'

/** What tldraw is told to keep a paper as. `id` is its course, lesson and page. */
export const paperKey = (id: string) => `${PAPER}${id}`

/** Takes every paper off this device. One that is still open goes when its lesson closes. */
export async function forgetPapers(): Promise<void> {
  if (typeof indexedDB === 'undefined') return
  indexedDB.deleteDatabase(SHEETS)
  try {
    const listed = JSON.parse(localStorage.getItem(LIST) ?? '[]') as string[]
    const there = (await indexedDB.databases?.())?.map(one => one.name ?? '') ?? []
    const papers = new Set([...listed, ...there].filter(name => name.startsWith(START + PAPER)))
    papers.forEach(name => indexedDB.deleteDatabase(name))
    if (papers.size) localStorage.setItem(LIST, JSON.stringify(listed.filter(name => !papers.has(name))))
  } catch (error) {
    logWarn('lesson', 'lesson.papers_not_forgotten', 'The papers drawn on could not be taken off this device.', { reason: String(error) })
  }
}

// ---- The sheets a question is worked out on by hand -----------------------------------------------------

const SHEETS = 'syntax.sheets.v1'

/** Opened for each use and closed after it: a sheet is written once for every line drawn, and nothing keeps it from being forgotten. */
function sheets<T>(mode: IDBTransactionMode, work: (table: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const asked = indexedDB.open(SHEETS, 1)
    asked.onupgradeneeded = () => { asked.result.createObjectStore('sheets') }
    asked.onerror = () => reject(asked.error ?? new Error('The database did not open.'))
    asked.onsuccess = () => {
      const db = asked.result, turn = db.transaction('sheets', mode), done = work(turn.objectStore('sheets'))
      turn.oncomplete = () => { db.close(); resolve(done.result) }
      turn.onerror = turn.onabort = () => { db.close(); reject(turn.error ?? new Error('The database refused.')) }
    }
  })
}
/** `id` is the course, the lesson and the page. */
export const readSheet = (id: string): Promise<unknown> => sheets('readonly', table => table.get(id))
export const writeSheet = async (id: string, sheet: unknown): Promise<void> => { await sheets('readwrite', table => table.put(sheet, id)) }
