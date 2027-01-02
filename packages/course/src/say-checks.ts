// What is wrong with what the robot says on a page (`say`, `point` and `help` in doc.ts). A `say` that is missing, long, a
// reading of the page or its answer is a fault of a new page (craft.ts). A `point` or a `help` that does not fit is never
// worth a lesson: it is left out, with a word on what stands there instead.
import { answerOf } from './certain.js'
import type { PageDoc, PageHelp } from './doc.js'
import { bare, closest, partsOn, pointsTo, seenOn, strings, type Axis } from './point.js'
import { onlyTells, saidIn, wordCount } from './said.js'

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

/** The most words of a `say`: on a page that asks, and on one that tells. */
export const SAY_WORDS = { asks: 20, tells: 45 } as const
/** Words in common with the page are no fault: "now find the cost of that same point" has most of them. Read out in the
 *  page's own order, this much of it, and at least so many, it is the page read aloud. */
const [READ_OUT, READ_WORDS] = [0.75, 5]
const wordsOf = (text: string) => text.toLowerCase().replace(/['’`$*_]/g, '').match(/[\p{L}\p{N}]+/gu) ?? []
/** As many words in a row as stand on the page in the same order. */
function runOf(said: readonly string[], page: readonly string[]): number {
  let most = 0, above = page.map(() => 0)
  for (const word of said) above = page.map((one, n) => { const run = one === word ? (n ? above[n - 1]! : 0) + 1 : 0; most = Math.max(most, run); return run })
  return most
}

/** Words that guess what the learner knows or how hard it is. The same words in a plain sense pass: "the line you just
 *  drew", "just above 3", "simple interest", "how do you know", "the variable will remember it". */
const JUDGES = [
  /(?<!\b(?:do|did|would|could|how|if|what|when|once) )\byou(?: already|['’]ve already| know)\b/i, /\beas(?:y|ily)\b/i, /\bsimply\b/i, /\bobviously\b/i, /\bas always\b/i, /\byou can do (?:that|this|it)\b/i, /\bof course\b/i,
  /\bsimple\b(?! (?:interest|fractions?|machines?|events?|sentences?|circuits?|random|harmonic|pendulum))/i,
  /(?<!\b(?:you|we|it|they|have|has|had|was|were|is|are|that) )\bjust\b(?! (?:above|below|before|after|under|over|past|inside|outside|left|right|as|enough)\b)/i,
  /(?:^|[.!?,:;]\s*|\byou )remember\b/i,
]

export const sayFixes = {
  'say-missing': 'Add "say" beside "kind": in 6 to 20 words, what is new since the last page and what to do now.',
  'say-long': 'Say only what is new since the last page and what to do now.',
  'say-reads-page': 'The learner has read the page. Say what is new since the last one and what to do with it now.',
  'say-judges': 'Say what to do or what changed, not what they know or how hard it is.',
  'say-answer': 'Say what to look at or do, and let them find it.',
}
export type SayCode = keyof typeof sayFixes
/** What is wrong with the line the robot says when this page opens. */
export function sayFault(page: PageDoc): { code: SayCode; message: string } | null {
  const { say } = page
  if (!say) return { code: 'say-missing', message: 'The robot has nothing to say when this page opens.' }
  const most = onlyTells(page) ? SAY_WORDS.tells : SAY_WORDS.asks, long = wordCount(say)
  if (long > most) return { code: 'say-long', message: `"say" is ${long} words, and ${most} is the most on a page that ${onlyTells(page) ? 'tells' : 'asks'}.` }
  const judged = JUDGES.map(words => words.exec(say)?.[0]).find(Boolean)
  if (judged) return { code: 'say-judges', message: `${quoted(say)} guesses about the learner, with "${judged.replace(/^[^\p{L}]+/u, '')}".` }
  if (onlyTells(page)) return null
  const said = wordsOf(say), run = runOf(said, wordsOf(saidIn(page)))
  if (run >= READ_WORDS && run > said.length * READ_OUT) return { code: 'say-reads-page', message: `${quoted(say)} only reads the page out.` }
  return tellsAnswer(page, say) ? { code: 'say-answer', message: `${quoted(say)} says the answer before the learner has tried.` } : null
}

const ONE_QUESTION = /^[^?]*\?["'”’)*]*$/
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
export interface VoiceFault { field: 'point' | 'help' | 'help.point' | 'help.pick'; code: 'point-not-there' | 'help-wrong' | 'pick-wrong'; message: string }
/** What of `point` and `help` does not fit this page. */
export function voiceFaults(page: PageDoc): VoiceFault[] {
  const { say, point, help } = page, found: VoiceFault[] = []
  const lost = point === undefined ? null : say ? pointTrouble(page, point) : 'It is pointed at while "say" is said, and there is none.'
  if (lost) found.push({ field: 'point', code: 'point-not-there', message: lost })
  if (!help) return found
  const wrong = onlyTells(page) ? 'This page asks nothing, so nobody is stuck on it.'
    : !ONE_QUESTION.test(help.ask) ? '"help" asks one thing and ends with its question mark, such as "How many rides did you count?".'
    : tellsAnswer(page, help.ask) ? 'It holds the answer.' : null
  if (wrong) return [...found, { field: 'help', code: 'help-wrong', message: wrong }]
  const gone = help.point === undefined ? null : pointTrouble(page, help.point), unfit = help.pick && pickTrouble(page, help.pick)
  if (gone) found.push({ field: 'help.point', code: 'point-not-there', message: gone })
  if (unfit) found.push({ field: 'help.pick', code: 'pick-wrong', message: unfit })
  return found
}

const [LONGEST_ASK, LONGEST_POINT, LONGEST_PART] = [200, 200, 120]
const pointRead = (point: unknown) => (typeof point === 'string' && bare(point) ? { point: point.trim().slice(0, LONGEST_POINT) } : {})
/** `help` as somebody meant it: the question alone, or under another name. */
function helpRead(sent: unknown): PageDoc['help'] {
  const one = Array.isArray(sent) ? sent[0] : sent
  const { ask, say, question, text, point, pick } = (typeof one === 'string' ? { ask: one } : one ?? {}) as Loose
  const [asked] = strings([ask, say, question, text])
  const picks = (Array.isArray(pick) ? pick : []).map((part: Loose | string) => {
    const { on, say, right } = typeof part === 'string' ? { on: part } as Loose : part ?? {}
    return { on: String(on ?? '').trim().slice(0, LONGEST_PART), ...(right !== true && strings([say]).length ? { say: say.trim().slice(0, LONGEST_ASK) } : {}) }
  })
  // What lights up is what it speaks of, so a point beside it would be a second one.
  return asked && asked.trim().length <= LONGEST_ASK ? { ask: asked.trim(), ...(picks.length ? { pick: picks } : pointRead(point)) } : undefined
}
/** What the robot says and does on a page, beside what is printed there. */
export const VOICE_FIELDS = ['say', 'point', 'help'] as const

type Sent = { say?: unknown; point?: unknown; help?: unknown; input?: unknown }
/** A page as an AI sent it, with what the robot says fitted to it, and what was left out and why. */
export function voiceMended<P extends Sent>(sent: P): { page: P; notes: string[] } {
  if (!sent?.input || typeof sent.input !== 'object' || VOICE_FIELDS.every(field => sent[field] === undefined)) return { page: sent, notes: [] }
  const { say: saying, point: pointing, help: helping, ...rest } = sent
  const say = strings(Array.isArray(saying) ? saying : [saying]).map(line => line.trim()).join(' '), help = helpRead(helping)
  const page = { ...rest, ...(say ? { say } : {}), ...pointRead(pointing), ...(help ? { help } : {}) } as unknown as PageDoc
  const notes = helping && !help ? [`"help" was left out: send { "ask": one question, "point": what it is about }.`] : []
  for (const { field, message } of voiceFaults(page)) {
    notes.push(`"${field}" was left out. ${message}`)
    if (field === 'help.point') delete page.help!.point
    else if (field === 'help.pick') delete page.help!.pick
    else delete page[field]
  }
  return { page: page as unknown as P, notes }
}

/** A whole course as it is sent, each page with what the robot says fitted to it. */
export function withVoiceMended<C>(course: C): { course: C; notes: string[] } {
  const notes: string[] = []
  const lessons = (course as { lessons?: unknown } | null)?.lessons
  if (!Array.isArray(lessons)) return { course, notes }
  const mended = lessons.map((lesson, li) => (Array.isArray(lesson?.pages) ? { ...lesson, pages: lesson.pages.map((page: Sent, pi: number) => {
    const done = voiceMended(page)
    notes.push(...done.notes.map(note => `lessons[${li}].pages[${pi}]: ${note}`))
    return done.page
  }) } : lesson))
  return { course: { ...course, lessons: mended }, notes }
}

/** What an AI is told of it, with every other field of a page. */
export const VOICE_IN_WORDS = `"say" is what the robot says first, 6 to ${SAY_WORDS.asks} words (${SAY_WORDS.tells} if nothing is asked) not on the page: what is new, then what to do. "point"? is where it points: words on it, "line 3", "(2, 5)", graph, table or picture. "help"? is { "ask": a question back, not the answer, "point"? }. Or "pick" for "point": 2 to 4 parts to press, [{ "on": "blue line" }, { "on": "x axis", "say": what to see }]. The right one has no "say".`
