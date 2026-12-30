// "Nothing is asked before it is taught", as a light warning and never a refusal (plan/authoring/DESIGN.md, section 3).
// The lesson is saved; the answer names the page and the piece of notation, so the AI can mend it with edit_course, or
// carry on if it meant it. What counts is decided by three things together:
//   - the subject's own notation for the topic (teaching/<subject>.ts, and for code the language's first steps),
//   - the course's level, which says which tiers of that notation a learner brings along,
//   - what the course has explained so far: earlier pages, the explaining parts of this one, and the record of what was taught.
// A piece is asked about only where the learner has to read or use it: in a question, its choices, the code they type
// or trace, a figure above it. Words that only explain are never asked about, so a text page cannot trip it.
import type { LessonDoc, PageDoc } from '../doc.js'
import type { Level } from '../level.js'
import type { Problem } from '../problems.js'
import type { LessonOrder } from '../progression.js'
import { subjectTeaching, type Notation, type Term } from './subject.js'

/** Kinds that show and explain. A page of these asks nothing. */
const EXPLAINS = new Set(['text', 'passage', 'read-code', 'workspace'])
/** Fields a learner sees only after answering, or never: they explain, or they are the key. */
const AFTER = new Set(['why', 'whyRight', 'hint', 'hints', 'mistakes', 'say', 'tests', 'sameAs', 'teach', 'title', 'body', 'notes', 'id', 'answer', 'form', 'to', 'pad', 'language', 'kind'])

const textOf = (value: unknown): string => (typeof value === 'string' ? value : Array.isArray(value) ? value.map(textOf).join('\n') : value && typeof value === 'object' ? Object.values(value).map(textOf).join('\n') : '')

/** The notation on a page that the learner must read or use to answer. */
function askedOn(page: PageDoc, notation: Notation): string {
  if (EXPLAINS.has(page.kind)) return ''
  const found: string[] = []
  // A line of tiles that says its language is code whole, and so are its tiles.
  const language = (page.input as { language?: unknown } | undefined)?.language
  const coded = typeof language === 'string' && language !== 'text'
  const whole = (key: string) => notation.fields.has(key) || (coded && (key === 'text' || key === 'answers' || key === 'extra'))
  const walk = (value: unknown, key: string, inWhole: boolean) => {
    if (AFTER.has(key)) return
    if (typeof value === 'string') {
      if (inWhole || whole(key)) found.push(value)
      else for (const match of value.matchAll(notation.marked)) found.push(match.slice(1).find(Boolean) ?? '')
    } else if (Array.isArray(value)) for (const one of value) walk(one, key, inWhole || whole(key))
    else if (value && typeof value === 'object') for (const [name, inner] of Object.entries(value)) walk(inner, name, inWhole)
  }
  walk(page.input, '', false)
  // Above the question, a figure is part of what is asked; words there explain.
  for (const part of page.before ?? []) if ('figure' in part) walk(part.figure, 'code', false)
  const asked = found.join('\n')
  return notation.drop ? asked.replace(notation.drop, '') : asked
}

/** What a page explains: all of a page that shows, and the words above a question or beside an editor. */
const explainedOn = (page: PageDoc) => (EXPLAINS.has(page.kind) ? textOf(page) : [
  ...(page.before ?? []).filter(part => 'text' in part).map(textOf),
  textOf((page.input as { teach?: unknown } | undefined)?.teach),
].join('\n'))

/** Explained, or met in an earlier question, which was warned of then. A warning is given once in a course. */
const metIn = (text: string, term: Term) => term.find.test(text) || (term.says !== false && (term.says ?? named(term)).test(text))
/** The term's own name as a word of its own: "int", and not the "int" in "prints". */
const named = (term: Term) => new RegExp(`(?<![\\p{L}\\p{N}_])${term.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}_])`, 'iu')

export interface Course {
  way: string; topic: string; level?: Level; knows: readonly string[]; taught: readonly string[]
  /** A course whose lessons each stand alone counts only the pages before the question in the same lesson. */
  order?: LessonOrder
}

/** The pages of a new lesson that ask about a piece of the subject's notation no page before has explained, for a
 *  learner at this level. Each is a note: the lesson is saved. */
export function askedBeforeTaught({ way, topic, level = 'beginner', knows, taught, order }: Course, earlier: readonly LessonDoc[], lesson: LessonDoc): Problem[] {
  const alone = order === 'standalone'
  const subject = subjectTeaching(way)
  const notation = subject?.notation?.(topic)
  if (!subject || !notation) return []
  const assumed = new Set(subject.assumes?.(level) ?? [])
  const open = notation.terms.filter(term => !assumed.has(term.tier))
  if (!open.length) return []
  let seen = [...knows, ...(alone ? [] : [...taught, ...earlier.flatMap(one => one.pages).map(textOf)])].join('\n')
  return lesson.pages.flatMap((page, n) => {
    const asked = askedOn(page, notation)
    const here = `${seen}\n${explainedOn(page)}`
    const unseen = asked ? open.filter(term => term.find.test(asked) && !metIn(here, term)) : []
    seen = `${seen}\n${textOf(page)}`
    if (!unseen.length) return []
    const named = unseen.slice(0, 3).map(term => `\`${term.name}\``).join(', ')
    const one = unseen.length === 1
    return [{
      at: `pages[${n}]`, code: 'asked-unseen',
      message: alone
        ? `This page asks about ${named}, which no page before it in this lesson explains, and every lesson of this course stands alone.`
        : `This page asks about ${named}, which no page before it explains, and this course starts at ${level}.`,
      fix: `If that is what you meant, carry on. If not, explain ${one ? 'it' : 'them'} on a page before this one with edit_course, or ask without ${one ? 'it' : 'them'}.`,
    }]
  })
}
