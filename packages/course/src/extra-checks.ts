// What is wrong with the `aloud` of a page, said so that a small AI can mend it at once, and what Syntax mends by itself.
// An extra is never worth a lesson: what cannot be meant is left out, with a word on why.
import { passedOn } from './aloud.js'
import { answerOf } from './certain.js'
import { AUTHORED_MOMENTS, type AuthoredMoment, type ExtraDoc, type PageDoc } from './doc.js'
import { bare, closest, comesAfter, pointsTo, sameWriting, seenOn, strings, type Axis, type Passed } from './extras.js'
import { fencedCode } from './parts/core/text.js'

type Loose = Record<string, any>
/** Below this, naming the closest helps nobody. */
const CLOSE = 0.45

const clipped = (text: string) => { const flat = text.replace(/\s+/g, ' ').trim(); return flat.length > 60 ? `${flat.slice(0, 57).trimEnd()}...` : flat }
const quoted = (text: string) => `"${clipped(text)}"`
const nearest = (wanted: string, all: string[]) => { const near = closest(wanted, all); return near && near.how >= CLOSE ? ` The closest is ${quoted(near.text)}.` : '' }

/** What there is to point at, for somebody who named something else. */
function pointTrouble(page: PageDoc, point: string): string {
  const { texts, programs, graph, table, picture } = seenOn(page)
  const lines = Math.max(0, ...programs.map(program => program.split('\n').length))
  const axis = ({ x, y }: { x?: Axis; y?: Axis }) => (x && y ? ` with x from ${x.min} to ${x.max} and y from ${y.min} to ${y.max}` : '')
  const can = ['words copied from the page', ...(lines ? [`line 1 to ${lines}`] : []), ...(graph ? [`graph, a place like (2, 5)${axis(graph)}`] : []), ...(table ? ['table'] : []), ...(picture && !graph ? ['picture'] : [])]
  const pieces = [...texts.flatMap(text => [...text.replace(/([.!?:])\s+/g, '$1\n').split('\n'), ...[...text.matchAll(/\$([^$]+)\$|`([^`]+)`|\*\*([^*]+)\*\*/g)].map(found => found[1] ?? found[2] ?? found[3] ?? '')]), ...programs.flatMap(program => program.split('\n'))]
  return `${quoted(point)} is not on this page.${nearest(point, pieces)} "point" takes ${can.join('; ')}.`
}

const SHORT = 3
const TELLS = new Set(['text', 'read-code', 'passage'])
/** An extra is for after an idea, never for the answer of the question it stands on. After a right answer it is known. */
function tellsAnswer(page: PageDoc, extra: ExtraDoc): boolean {
  const input = (page.input ?? {}) as Loose
  if (TELLS.has(page.kind) || extra.when === 'right') return false
  const answer = answerOf({ ...page, input }).replace(/[`$*\\]/g, '').trim()
  if (!answer || /^[[{"]/.test(answer)) return false
  const spaced = (text: string) => ` ${text.toLowerCase().replace(/[`$*\\]/g, '').replace(/[^\p{L}\p{N}./%+−-]+/gu, ' ').replace(/[.](?=\s|$)/g, ' ').trim()} `
  const names = spaced(answer)
  if (names.trim().length < SHORT && !/^ \d/.test(names)) return false
  const asked = spaced([input.prompt, ...(page.before ?? []).map(part => ('text' in part ? part.text : ''))].join(' '))
  return spaced(`${extra.say} ${extra.board ?? ''}`).includes(names) && !asked.includes(names)
}

const ONE_QUESTION = /^[^?]*\?["'”’)*]*$/
export interface ExtraFault { n: number; field: 'when' | 'after' | 'point' | 'say'; code: 'aloud-when' | 'aloud-help' | 'aloud-after' | 'aloud-point' | 'aloud-answer'; message: string }
/** What is wrong with the extras of a page, each with what stands there instead. */
export function extraFaults(page: PageDoc): ExtraFault[] {
  const passed: readonly Passed[] = page.aloud ? passedOn(page) : []
  return (page.aloud ?? []).flatMap((extra, n): ExtraFault[] => {
    const found: ExtraFault[] = []
    if (TELLS.has(page.kind) && (extra.when === 'right' || extra.when === 'wrong' || extra.when === 'help')) found.push({ n, field: 'when', code: 'aloud-when', message: `This page asks nothing, so "${extra.when}" never comes.` })
    if (extra.when === 'help') {
      if (page.aloud!.findIndex(({ when }) => when === 'help') < n) found.push({ n, field: 'when', code: 'aloud-help', message: 'A page has one "help", and this is another.' })
      if (!ONE_QUESTION.test(extra.say)) found.push({ n, field: 'say', code: 'aloud-help', message: '"help" asks one thing and ends with its question mark, such as "How many rides did you count?".' })
    }
    if (!extra.when && comesAfter(extra.after, passed, page) === null) {
      const near = nearest(extra.after!, passed.map(({ seen }) => seen))
      found.push({ n, field: 'after', code: 'aloud-after', message: `${quoted(extra.after!)} is not on this page.${near || ` It says: ${passed.slice(0, 4).map(({ seen }) => quoted(seen)).join(', ') || 'nothing that is read'}.`}` })
    }
    if (extra.point !== undefined && !pointsTo(page, extra.point)) found.push({ n, field: 'point', code: 'aloud-point', message: pointTrouble(page, extra.point) })
    if (tellsAnswer(page, extra)) found.push({ n, field: 'say', code: 'aloud-answer', message: 'This says the answer before the learner has tried.' })
    return found
  })
}

const MOST_EXTRAS = 8
const MEANT: Record<string, AuthoredMoment> = { open: 'opened', opening: 'opened', start: 'opened', page: 'opened', greeting: 'hello', welcome: 'hello', begin: 'hello', correct: 'right', incorrect: 'wrong', hint: 'help', stuck: 'help' }
const LONGEST_EXTRA = 300
const LONGEST_BOARD = 28
/** As many whole sentences as fit. */
function shortened(say: string): string {
  if (say.length <= LONGEST_EXTRA) return say
  const cut = say.slice(0, LONGEST_EXTRA + 1)
  return cut.slice(0, Math.max(...['. ', '? ', '! ', '.\n'].map(end => cut.lastIndexOf(end))) + 1).trim()
}

/** The shape of `aloud` as somebody meant it: one alone, or a sentence with nothing beside it, and no marks on a board.
 *  What cannot be meant is left out, with a word on why. */
function extrasRead(sent: unknown): { extras: ExtraDoc[]; notes: string[] } {
  const notes: string[] = []
  const all = sent === undefined || sent === null ? [] : Array.isArray(sent) ? sent : [sent]
  const extras = all.flatMap((one, n): ExtraDoc[] => {
    const { when, say, text, after, point, board } = (typeof one === 'string' ? { say: one } : one ?? {}) as Loose
    const [whole] = strings([say, text]), said = whole && shortened(fencedCode(whole) === undefined ? whole.trim() : '')
    if (!said) { notes.push(`aloud[${n}] was left out: "say" takes one to three sentences, up to ${LONGEST_EXTRA} letters, and no program.`); return [] }
    if (said !== whole.trim()) notes.push(`aloud[${n}] was cut to ${LONGEST_EXTRA} letters.`)
    const named = typeof when === 'string' ? when.trim().toLowerCase() : '', moment = AUTHORED_MOMENTS.find(one => one === named) ?? MEANT[named]
    if (named && !moment) { notes.push(`aloud[${n}] was left out: "when" is one of ${AUTHORED_MOMENTS.join(', ')}, or left out.`); return [] }
    const held = typeof board === 'string' ? board.replace(/^\s*\$([^$]*)\$\s*$/, '$1').replace(/`/g, '').replace(/\\times/g, '×').replace(/\\div/g, '÷').replace(/\s+/g, ' ').trim() : typeof board === 'number' ? String(board) : ''
    if (held.length > LONGEST_BOARD) notes.push(`aloud[${n}].board was left out: it holds ${LONGEST_BOARD} letters.`)
    return [{
      ...(moment ? { when: moment } : {}), ...(!moment && typeof after === 'string' && sameWriting(after) ? { after: after.trim().slice(0, 300) } : {}), say: said,
      ...(typeof point === 'string' && bare(point) ? { point: point.trim().slice(0, 200) } : {}),
      ...(held && held.length <= LONGEST_BOARD ? { board: held } : {}),
    }]
  })
  if (extras.length > MOST_EXTRAS) notes.push(`A page has at most ${MOST_EXTRAS} in "aloud", so the first ${MOST_EXTRAS} were kept.`)
  return { extras: extras.slice(0, MOST_EXTRAS), notes }
}

type Sent = { aloud?: unknown; input?: unknown }
/** A page as an AI sent it, with extras that fit it, and what was left out and why. */
export function extrasMended<P extends Sent>(sent: P): { page: P; notes: string[] } {
  if (sent?.aloud === undefined || !sent.input || typeof sent.input !== 'object') return { page: sent, notes: [] }
  const { extras, notes } = extrasRead(sent.aloud)
  const { aloud: _, ...rest } = sent
  const faults = extraFaults({ ...rest, aloud: extras } as unknown as PageDoc)
  const kept = extras.flatMap((extra, n) => {
    const mine = faults.filter(fault => fault.n === n), whole = mine.find(({ field }) => field !== 'point')
    const why = whole ?? mine[0]
    if (!why) return [extra]
    notes.push(`aloud[${n}]${whole ? '' : '.point'} was left out. ${why.message}`)
    const { point: __, ...without } = extra
    return whole ? [] : [without]
  })
  return { page: (kept.length ? { ...rest, aloud: kept } : rest) as P, notes }
}

/** A whole course as it is sent, each page with the extras that fit it. */
export function withExtrasMended<C>(course: C): { course: C; notes: string[] } {
  const notes: string[] = []
  const lessons = (course as { lessons?: unknown } | null)?.lessons
  if (!Array.isArray(lessons)) return { course, notes }
  const mended = lessons.map((lesson, li) => (Array.isArray(lesson?.pages) ? { ...lesson, pages: lesson.pages.map((page: Sent, pi: number) => {
    const done = extrasMended(page)
    notes.push(...done.notes.map(note => `lessons[${li}].pages[${pi}]: ${note}`))
    return done.page
  }) } : lesson))
  return { course: { ...course, lessons: mended }, notes }
}

/** What an AI is told of it, with every other field of a page. */
export const EXTRAS_IN_WORDS = 'A page may have "aloud" beside "kind", said by the robot only: [{ "after": "words of the page", "say": "another example", "point": "3x + 3 = 12", "board": "12 - 3 = 9" }]. "when" instead of "after": "opened" (instead of the page), "right", "wrong", "help" (one question if stuck), or "hello" (first page). "point": words of the page, "line 3", "(2, 5)", graph, table or picture. Never say the answer.'
