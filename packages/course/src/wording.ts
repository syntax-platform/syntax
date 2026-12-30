// The corrections of the writing repertoire that can be counted (packages/mcp/directions/writing.md and
// writing-by-subject.md; where each came from: plan/authoring/WRITING-TECHNIQUES.md). They are notes, never refusals:
// a small AI is not sent round a lesson for its wording. Each one was tried on the AI-written courses on the branch and
// on the hand-written benchmark course, so that it finds the fault and leaves good writing alone.
import type { CourseDoc, PageDoc } from './doc.js'
import { saidIn } from './said.js'

export type WordingCode = 'code-in-words' | 'points-by-place' | 'screen-talk' | 'line-runs-on' | 'why-without-case' | 'section-unheaded' | 'quantity-two-ways'

export const wordingFixes: Record<WordingCode, string> = {
  'code-in-words': 'Put code in code font with backticks, and a whole line of it in a box of its own. The learner copies what they see, and code in plain letters looks like words.',
  'points-by-place': 'Name the thing itself, or quote it. Choices are shuffled, and a chapter or page number means nothing once the learner is somewhere else.',
  'screen-talk': 'Say what the program or the idea does, such as "It prints", not where it shows on the screen.',
  'line-runs-on': 'Put the line of code in a box above the sentence, or refer to it by the name it makes. A sentence that ends on a semicolon reads as broken.',
  'why-without-case': 'Say why with the case on this page: the number, line or step that gives the answer. A rule repeated in general words teaches nothing new.',
  'section-unheaded': 'Give each part of the page a heading that names its case, then a sentence or two, then the example.',
  'quantity-two-ways': 'Write each kind of quantity one way all through the course. Two forms look like two different things.',
}

/** The fields a learner reads, with where they are. Code itself is left out: it is meant to be code. */
function wordsOf(page: PageDoc): { field: string; text: string }[] {
  const input = (page.input ?? {}) as Record<string, any>
  const found: { field: string; text: string }[] = []
  const add = (field: string, text: unknown) => { if (typeof text === 'string' && text.trim()) found.push({ field, text }) }
  for (const field of ['title', 'body', 'teach', 'prompt', 'why', 'whyRight', 'hint', 'caption']) add(field, input[field])
  if (page.kind === 'passage') add('text', input.text)
  for (const list of ['choices', 'items', 'pairs']) for (const entry of Array.isArray(input[list]) ? input[list] : []) {
    add(list, entry?.label); add(list, entry?.left); add(list, entry?.right); add(list, entry?.hint)
  }
  for (const note of Array.isArray(input.notes) ? input.notes : []) add('notes', note?.say)
  for (const mistake of Array.isArray(input.mistakes) ? input.mistakes : []) add('mistakes', mistake?.say)
  for (const part of Array.isArray(input.parts) ? input.parts : []) add('parts', part?.say)
  for (const part of page.before ?? []) if ('text' in part) add('before', part.text)
  return found
}

/** Without what is already set apart: fenced code, code in backticks, and maths. */
const bare = (text: string) => text.replace(/```[\s\S]*?```/g, ' ').replace(/`[^`]*`/g, ' ').replace(/\$\$[\s\S]*?\$\$|\$[^$\n]*\$/g, ' ')

/** A call with a dot in its name, a declaration that stores a value, or a call that ends a statement. */
const CODE = /\b[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)+\([^()\n]*\)|\b(?:int|double|float|long|char|boolean|String|var|let|const)\s+[A-Za-z_]\w*\s*=\s*[^\s.,;][^.,;\n]{0,30};|\b[A-Za-z_]\w*\([^()\n]*\)\s*;/
const BY_PLACE = /\b(?:choice|option|answer)[ \t]+[A-Da-d]\b|\b(?:first|second|third|fourth|last) (?:choice|option)\b|\b[Ii]n [a-d] (?:the|it)\b|\b(?:in|from) (?:chapter|lesson|page) \d+\b/i
/** In a reply to a page of choices, which are shuffled: "the first and third", "only the first two". */
const BY_ORDER = /\b[Tt]he (?:first|second|third|fourth|last)(?: (?:and|or) (?:the )?(?:first|second|third|fourth|last)| (?:two|three)(?= (?:are|is|match|run|print|give|work|fit|have|do)\b|[.,;:])| (?:choices?|answers?|options?)\b)/
const SCREEN = /\b(?:output panel|the panel|the editor|on the screen|on screen|scroll|click)\b/i
const RUNS_ON = /;\s+[.?!,]/
const CASE = /\d|`|\$|"/
const HEADING = /^#{2,4} /m
const CHOOSES = new Set(['choose-one', 'choose-many'])
const ASKS = new Set(['choose-one', 'choose-many', 'keypad', 'fill-gaps'])

export function wordingProblems(page: PageDoc): { code: WordingCode; field: string; message: string }[] {
  const found: { code: WordingCode; field: string; message: string }[] = []
  const words = wordsOf(page)
  const once = new Set<string>()
  const note = (code: WordingCode, field: string, message: string) => {
    if (once.has(code)) return
    once.add(code)
    found.push({ code, field, message })
  }
  for (const { field, text } of words) {
    const plain = bare(text)
    // A label that is only code, on a page that runs code, is drawn as code.
    const code = CODE.exec(plain)
    if (code) note('code-in-words', field, `"${code[0].trim()}" is code written in plain letters.`)
    const place = BY_PLACE.exec(plain)
    if (place) note('points-by-place', field, `"${place[0]}" points by place, not by the thing itself.`)
    const screen = field === 'title' ? null : SCREEN.exec(plain)
    if (screen) note('screen-talk', field, `"${screen[0]}" talks about the screen, not the subject.`)
    if (!place && CHOOSES.has(page.kind) && ['why', 'whyRight', 'choices'].includes(field)) {
      const order = BY_ORDER.exec(plain)
      if (order) note('points-by-place', field, `"${order[0]}" points at choices by their order, and choices are shuffled.`)
    }
    if (RUNS_ON.test(text.replace(/```[\s\S]*?```/g, ' ').replace(/`[^`]*`/g, 'X'))) note('line-runs-on', field, 'A line of code runs into the sentence, and its semicolon breaks it.')
  }
  // A reason on a page that shows code or maths names something from it: a number, a piece of code, or a name in it.
  const shown = saidIn(page)
  const names = new Set([...shown.matchAll(/`([^`]+)`|\$([^$]+)\$/g)].flatMap(match => (match[1] ?? match[2]!).match(/[A-Za-z_]\w+/g) ?? []))
  if (ASKS.has(page.kind) && /`|\$/.test(shown)) for (const { field, text } of words) {
    if ((field === 'why' || field === 'whyRight') && !CASE.test(text) && !(text.match(/[A-Za-z_]\w+/g) ?? []).some(word => names.has(word))) note('why-without-case', field, 'This reason names nothing on the page: no number, code or step.')
  }
  const body = (page.input as { body?: unknown }).body
  if (page.kind === 'text' && typeof body === 'string' && !HEADING.test(body) && bare(body).split(/\s+/).filter(Boolean).length >= 70) note('section-unheaded', 'body', 'This is a page of explaining with no heading for its parts.')
  return found
}

const FORMS: { name: string; one: RegExp; other: RegExp }[] = [
  { name: 'money', one: /(?:\\\$|\$)\s?\d/, other: /\d\s*dollars?\b/i },
  { name: 'angles', one: /\d\s?°/, other: /\d\s*degrees?\b/i },
]

/** A quantity written two ways in one course: the first place the second form appears. */
export function quantityTwoWays(course: Pick<CourseDoc, 'lessons'>): { at: string; message: string }[] {
  return FORMS.flatMap(({ name, one, other }) => {
    let first: 'one' | 'other' | null = null
    for (const [li, lesson] of course.lessons.entries()) for (const [pi, page] of lesson.pages.entries()) {
      for (const { field, text } of wordsOf(page)) {
        const has = { one: one.test(text), other: other.test(text) }
        for (const form of ['one', 'other'] as const) {
          if (!has[form]) continue
          if (first === null) first = form
          else if (first !== form) return [{ at: `lessons[${li}].pages[${pi}].input.${field}`, message: `The ${name} here is written another way than before.` }]
        }
      }
    }
    return []
  })
}
