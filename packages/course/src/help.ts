// What is wrong with the help of a page (`help` in doc.ts): the next small step, for somebody who cannot begin. Help that does
// not fit is never worth a lesson: it is left out, with a word on what stands there instead.
import { answerOf } from './certain.js'
import type { PageDoc, PageHelp } from './doc.js'
import { bare, closest, partsOn, pointsTo, seenOn, strings, type Axis } from './point.js'
import { onlyTells, wordCount } from './said.js'

type Loose = Record<string, any>
/** Below this, naming the closest helps nobody. */
const CLOSE = 0.45

const clipped = (text: string) => { const flat = text.replace(/\s+/g, ' ').trim(); return flat.length > 60 ? `${flat.slice(0, 57).trimEnd()}...` : flat }
const quoted = (text: string) => `"${clipped(text)}"`
const nearest = (wanted: string, all: string[]) => { const near = closest(wanted, all); return near && near.how >= CLOSE ? ` The closest is ${quoted(near.text)}.` : '' }

/** What there is to point at, for somebody who named something else. */
function pointTrouble(page: PageDoc, point: string): string | null {
  if (pointsTo(page, point)) return null
  const { texts, programs, graph, table, picture } = seenOn(page)
  const lines = Math.max(0, ...programs.map(program => program.split('\n').length))
  const axis = ({ x, y }: { x?: Axis; y?: Axis }) => (x && y ? ` with x from ${x.min} to ${x.max} and y from ${y.min} to ${y.max}` : '')
  const parts = partsOn(page)
  const can = ['words copied from the page', ...parts.map(name => `"${name}"`), ...(lines ? [`line 1 to ${lines}`] : []), ...(graph ? [`graph, a place like (2, 5)${axis(graph)}`] : []), ...(table ? ['table'] : []), ...(picture && !graph ? ['picture'] : [])]
  const pieces = [...texts.flatMap(text => [...text.replace(/([.!?:])\s+/g, '$1\n').split('\n'), ...[...text.matchAll(/\$([^$]+)\$|`([^`]+)`|\*\*([^*]+)\*\*/g)].map(found => found[1] ?? found[2] ?? found[3] ?? '')]), ...programs.flatMap(program => program.split('\n'))]
  return `${quoted(point)} is not on this page.${nearest(point, [...parts, ...pieces])} "point" takes ${can.join('; ')}.`
}

const SHORT = 3
const spaced = (text: string) => ` ${text.toLowerCase().replace(/[`$*\\]/g, '').replace(/[^\p{L}\p{N}./%+−-]+/gu, ' ').replace(/[.](?=\s|$)/g, ' ').trim()} `
/** Whether this names the answer of the page. One that names another choice too leaves the choosing to the learner. */
function tellsAnswer(page: PageDoc, said: string): boolean {
  if (onlyTells(page)) return false
  const input = (page.input ?? {}) as Loose
  const answer = answerOf({ ...page, input }).replace(/[`$*\\]/g, '').trim()
  if (!answer || /^[[{"]/.test(answer)) return false
  const names = spaced(answer), heard = spaced(said)
  if (names.trim().length < SHORT && !/^ \d/.test(names)) return false
  const asked = spaced([input.prompt, ...(page.before ?? []).map(part => ('text' in part ? part.text : ''))].join(' '))
  const others = (Array.isArray(input.choices) ? input.choices : []).map((one: Loose) => spaced(String(one?.label ?? ''))).filter((one: string) => one.trim() && one !== names)
  return heard.includes(names) && !asked.includes(names) && !others.some((one: string) => heard.includes(one))
}

const PICK_WORDS = 12
/** What is wrong with the parts a learner can press, or null. */
function pickTrouble(page: PageDoc, pick: NonNullable<PageHelp['pick']>): string | null {
  if (pick.length < 2 || pick.length > 4) return 'Give 2 to 4 parts to press.'
  const right = pick.filter(({ say }) => !say)
  if (right.length !== 1) return `The right part has no "say", and every wrong one has: what to look at. Here ${right.length ? `${right.length} have none` : 'all have one'}.`
  const long = pick.find(({ say }) => say && wordCount(say) > PICK_WORDS)
  if (long) return `${quoted(long.say!)} is more than ${PICK_WORDS} words.`
  const programs = seenOn(page).programs, named = new Set<string>()
  for (const { on } of pick) {
    const at = pointsTo(page, on)
    if (!at || !['part', 'place', 'line', 'code'].includes(at.on)) {
      const can = [...partsOn(page).map(name => `"${name}"`), ...(programs.length ? ['"line 1" and the other lines of the program'] : []), ...(seenOn(page).graph ? ['a place like (2, 5)'] : [])]
      return `${quoted(on)} is no part to press. ${can.length ? `There is ${can.join(', ')}.` : 'Nothing on this page can be pressed.'}`
    }
    if (at.on === 'code' && programs.join('\n').split(at.code).length > 2) return `${quoted(on)} stands in the program more than once. Name its line, such as "line 3".`
    named.add(JSON.stringify(at))
  }
  if (named.size < pick.length) return 'Two of them are the same part.'
  return tellsAnswer(page, right[0]!.on) ? 'The right part is the answer of the page itself.' : null
}
export interface HelpFault { field: 'help' | 'help.point' | 'help.pick'; code: 'point-not-there' | 'help-wrong' | 'pick-wrong'; message: string }
/** What of `help` does not fit this page. */
export function helpFaults(page: PageDoc): HelpFault[] {
  const { help } = page
  if (!help) return []
  const wrong = onlyTells(page) ? 'This page asks nothing, so nobody is stuck on it.' : tellsAnswer(page, help.step) ? 'It holds the answer.' : null
  if (wrong) return [{ field: 'help', code: 'help-wrong', message: wrong }]
  const gone = help.point === undefined ? null : pointTrouble(page, help.point), unfit = help.pick && pickTrouble(page, help.pick)
  return [...(gone ? [{ field: 'help.point', code: 'point-not-there', message: gone } as const] : []), ...(unfit ? [{ field: 'help.pick', code: 'pick-wrong', message: unfit } as const] : [])]
}

const [LONGEST_STEP, LONGEST_POINT, LONGEST_PART] = [200, 200, 120]
const pointRead = (point: unknown) => (typeof point === 'string' && bare(point) ? { point: point.trim().slice(0, LONGEST_POINT) } : {})
/** `help` as somebody meant it: the step alone, or under another name. */
function helpRead(sent: unknown): PageDoc['help'] {
  const one = Array.isArray(sent) ? sent[0] : sent
  const { step, ask, say, text, point, pick } = (typeof one === 'string' ? { step: one } : one ?? {}) as Loose
  const [meant] = strings([step, ask, say, text])
  const picks = (Array.isArray(pick) ? pick : []).map((part: Loose | string) => {
    const { on, say, right } = typeof part === 'string' ? { on: part } as Loose : part ?? {}
    return { on: String(on ?? '').trim().slice(0, LONGEST_PART), ...(right !== true && strings([say]).length ? { say: say.trim().slice(0, LONGEST_STEP) } : {}) }
  })
  // What lights up is what it speaks of, so a point beside it would be a second one.
  return meant && meant.trim().length <= LONGEST_STEP ? { step: meant.trim(), ...(picks.length ? { pick: picks } : pointRead(point)) } : undefined
}

/** A page as an AI sent it, with its help fitted to it, and what was left out and why. */
export function helpMended<P extends { help?: unknown; input?: unknown }>(sent: P): { page: P; notes: string[] } {
  if (!sent?.input || typeof sent.input !== 'object' || sent.help === undefined) return { page: sent, notes: [] }
  const { help: helping, ...rest } = sent
  const help = helpRead(helping), page = { ...rest, ...(help ? { help } : {}) } as unknown as PageDoc
  const notes = helping && !help ? ['"help" was left out: send { "step": the next small step }.'] : []
  for (const { field, message } of helpFaults(page)) {
    notes.push(`"${field}" was left out. ${message}`)
    if (field === 'help.point') delete page.help!.point
    else if (field === 'help.pick') delete page.help!.pick
    else delete page.help
  }
  return { page: page as unknown as P, notes }
}

/** A whole course as it is sent, each page with its help fitted to it. */
export function withHelpMended<C>(course: C): { course: C; notes: string[] } {
  const notes: string[] = []
  const lessons = (course as { lessons?: unknown } | null)?.lessons
  if (!Array.isArray(lessons)) return { course, notes }
  const mended = lessons.map((lesson, li) => (Array.isArray(lesson?.pages) ? { ...lesson, pages: lesson.pages.map((page: { help?: unknown; input?: unknown }, pi: number) => {
    const done = helpMended(page)
    notes.push(...done.notes.map(note => `lessons[${li}].pages[${pi}]: ${note}`))
    return done.page
  }) } : lesson))
  return { course: { ...course, lessons: mended }, notes }
}

/** What an AI is told of it, with the other fields of a page. Nobody is asked for it. */
export const HELP_IN_WORDS = '"help"? goes beside a question: { "step": the next small step for somebody who cannot begin, never the answer, "point"?: "line 2", "(2, 5)" or words of the page }.'
