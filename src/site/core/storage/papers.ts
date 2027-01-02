// The papers drawn on in lessons. tldraw keeps each in a database of its own, under a start of its own, and lists their
// names in localStorage.
import { logWarn } from '../log'

const PAPER = 'syntax.paper.v1:'
const START = 'TLDRAW_DOCUMENT_v2'
export const PAPER_LIST = 'TLDRAW_DB_NAME_INDEX_v2'
/** The start of the name of each paper's database. */
export const PAPER_DATABASE = START + PAPER

/** What tldraw is told to keep a paper as. `id` is its course, lesson and page. */
export const paperKey = (id: string) => `${PAPER}${id}`

/** Takes every paper off this device. One that is still open goes when its lesson closes. */
export async function forgetPapers(): Promise<void> {
  if (typeof indexedDB === 'undefined') return
  try {
    const listed = JSON.parse(localStorage.getItem(PAPER_LIST) ?? '[]') as string[]
    const there = (await indexedDB.databases?.())?.map(one => one.name ?? '') ?? []
    const papers = new Set([...listed, ...there].filter(name => name.startsWith(PAPER_DATABASE)))
    papers.forEach(name => indexedDB.deleteDatabase(name))
    if (papers.size) localStorage.setItem(PAPER_LIST, JSON.stringify(listed.filter(name => !papers.has(name))))
  } catch (error) {
    logWarn('lesson', 'lesson.papers_not_forgotten', 'The papers drawn on could not be taken off this device.', { reason: String(error) })
  }
}
