// All that Syntax tells an AI, read from the Markdown in guidance/ (its README says what is sent when). Nothing is copied
// into code, so the files are the one place to change a word, and one more file in subjects/ is one more subject.
import { readdirSync, readFileSync } from 'node:fs'
import { ALL_OFFERED, mentions, typesFor, type LessonTypes, type Level, type Offers, type OpenSubject } from '@syntax-platform/course'
import type { ActionName } from '@syntax-platform/course/actions'
import { courseLessonTypes } from '@syntax-platform/course/parts'

const at = (path: string) => new URL(`../guidance/${path}`, import.meta.url)
const read = (path: string) => readFileSync(at(path), 'utf8').replace(/<!--[\s\S]*?-->/g, '').trim()
const filesIn = (folder: string) => readdirSync(at(folder)).filter(name => name.endsWith('.md')).sort().map(name => name.slice(0, -3))

interface Part { heading: string; text: string }
/** What stands above the first `##`, and the parts under each. */
function partsOf(text: string): { top: string; parts: Part[] } {
  const [top = '', ...parts] = text.split(/^## /m)
  return { top: top.trim(), parts: parts.map(part => {
    const [heading = '', ...body] = part.split('\n')
    return { heading: heading.trim(), text: body.join('\n').trim() }
  }) }
}
const sections = <Name extends string>(path: string) =>
  Object.fromEntries(partsOf(read(path)).parts.map(({ heading, text }) => [heading, text])) as Record<Name, string>
export const shown = ({ heading, text }: Part) => `## ${heading}\n\n${text}`

export interface Subject extends OpenSubject {
  /** The order its ideas come in, sent with the plan. */
  order: Part
  /** Sent before the first lesson. */
  rules: readonly Part[]
  topics: readonly { words: readonly string[]; part: Part }[]
}

const LONGEST = { file: 7000, order: 2000 }
const every = courseLessonTypes()
const KINDS = every.names()
const listOf = (text: string) => text.split(/,(?![^(]*\))/).map(one => one.trim()).filter(Boolean)
/** "optics (light, lens)": what is said, and every word that means it. */
const topicsIn = (text: string) => listOf(text).map(one => {
  const [, said = one, also = ''] = /^([^(]*)\(([^)]*)\)$/.exec(one) ?? []
  return { said: said.trim(), words: [said.trim(), ...listOf(also)] }
})

/** One file of subjects/, and everything wrong with it in words its author can act on. */
export function readSubject(key: string, text: string, offers: Offers = ALL_OFFERED): { subject: Subject; problems: string[] } {
  const { top, parts } = partsOf(text.replace(/<!--[\s\S]*?-->/g, '').trim())
  const problems: string[] = []
  const lines = top.split('\n').map(line => line.trim()).filter(Boolean)
  const [, name = ''] = /^# (.+)$/.exec(lines[0] ?? '') ?? []
  const says = (problem: string) => void problems.push(`${name || `${key}.md`} ${problem}`)
  if (!/^[a-z]+(?:-[a-z]+)*$/.test(key)) says(`is in the file "${key}.md". Name the file with small letters and hyphens, like "film-history.md".`)
  if (!name) says('has no title. Start the file with "# " and the name of the subject.')
  else if (name.toLowerCase().replace(/[^a-z]+/g, '-') !== key) says(`has the title "${name}", and its file is "${key}.md". Give both the same name.`)

  let only: Subject['only']
  for (const line of lines.slice(name ? 1 : 0)) {
    const [, option, value = ''] = /^(Only): *(.*)$/i.exec(line) ?? []
    if (!option) says(`has a line above its first heading that Syntax does not know: "${line.slice(0, 60)}". Only "Only:" stands there. Put the rest under a heading.`)
    else if (!value) says(`says "${option}:" and nothing after it. Fill it in, or take the line out.`)
    else only = topicsIn(value)
  }

  const isTopic = ({ heading }: Part) => /^topic\b/i.test(heading)
  const [order, ...rules] = parts.filter(part => !isTopic(part))
  if (!order || !rules.length) says('needs two parts, each under a heading that starts with "## ": first the order to teach things in, then its rules.')
  const topics = parts.filter(isTopic).map(part => {
    const [, title = ''] = /^topic: *(.+)$/i.exec(part.heading) ?? []
    if (!title) says(`has the heading "## ${part.heading}". Write "## Topic: " and what it is about.`)
    const about = topicsIn(title)
    return { words: about.flatMap(({ words }) => words), part: { heading: about.map(({ said }) => said).join(', '), text: part.text } }
  })
  const headings = parts.map(({ heading }) => heading)
  for (const { heading, text } of parts) if (!text) says(`has nothing under "## ${heading}". Write it, or take the heading out.`)
  for (const twice of new Set(headings.filter((heading, n) => headings.indexOf(heading) !== n))) says(`has the heading "## ${twice}" twice.`)
  const unfinished = KINDS.filter(kind => kind.includes('-') && !offers.get(kind) && new RegExp(`\\b${kind}\\b`).test(text))
  for (const kind of unfinished) says(`speaks of "${kind}", a lesson type that is not offered.`)
  if (text.includes('—')) says('has a long dash (—). Use a comma, a colon or a full stop.')
  if (text.length > LONGEST.file) says(`is ${text.length} characters long. At most ${LONGEST.file}, because every word is read in the chat.`)
  if (order && order.text.length > LONGEST.order) says(`has ${order.text.length} characters under "## ${order.heading}". At most ${LONGEST.order}.`)

  return { subject: { key, name, ...(only ? { only } : {}), order: order ?? { heading: '', text: '' }, rules, topics }, problems }
}

/** The subjects a new course can be made in: every file there is. */
export const SUBJECTS: readonly Subject[] = filesIn('subjects').map(key => {
  const { subject, problems } = readSubject(key, read(`subjects/${key}.md`))
  // The rest of what is wrong stops the test and never the server.
  if (!subject.name || !subject.order.text) throw new Error(problems.join('\n'))
  return subject
})
export const subjectOf = (key: string) => SUBJECTS.find(subject => subject.key === key)
/** "coding, maths and science (only biology or optics)" */
export const SUBJECTS_SAID = new Intl.ListFormat('en-GB').format(SUBJECTS.map(({ key, only }) =>
  key.replaceAll('-', ' ') + (only ? ` (only ${new Intl.ListFormat('en-GB', { type: 'disjunction' }).format(only.map(({ said }) => said))})` : '')))

/** What a subject's file says about this topic. */
export const topicsFor = (subject: Subject | undefined, topic: string) => (subject?.topics ?? []).filter(({ words }) => mentions(topic, words)).map(({ part }) => part)


const GENERAL = sections('general.md') as Record<string, string>
const general = (...headings: string[]) => headings.map(heading => shown({ heading, text: GENERAL[heading]! })).join('\n\n')
/** Sent with the plan, and wherever a chat begins to write or to change a lesson. */
export const CORE = general('The Core')
/** The same nine rules by their first words, for an AI that has read them in this chat. */
export const CORE_AGAIN = `Keep to The Core: ${[...GENERAL['The Core']!.matchAll(/^\d+\. \*\*(.+?)[.,]?\*\*/gm)].map(([, rule]) => rule).join('. ')}.`
export const COURSE_CLIMBS = general('How a Course Climbs')
export const COURSE_OPENS = general('How a Course Opens')
export const BEFORE_YOU_SEND = general('Before You Send')
/** The little things an explanation gets right, by subject: one line each, under the kind of thing it is. */
const WHOLE = partsOf(read('little-things.md')).parts.find(({ heading }) => heading === 'Whole Pages')!.text.split('\n').filter(line => line.startsWith('> ')).join('\n').replace(/\n(?=> Before)/g, '\n\n')
const LITTLE = Object.fromEntries(partsOf(read('little-things.md')).parts.map(({ heading, text }) => [heading, text.split('\n').filter(line => line.startsWith('- '))]))
/** As many little things as asked for: two of the subject's own to one for any subject, in the order they are written. */
export function littleThings(subject: string, many: number): string {
  const own = [...(LITTLE[subjectOf(subject)?.name ?? ''] ?? [])]
  const any = [...LITTLE['Any Subject']!]
  const taken: string[] = []
  while (taken.length < many && (own.length || any.length)) {
    const line = (taken.length % 3 === 2 ? any.shift() ?? own.shift() : own.shift() ?? any.shift())!
    taken.push(line)
  }
  return taken.join('\n')
}
/** Sent with the explanations of a lesson, once, before it is saved, with the little things of its subject. */
export const SECOND_LOOK = (subject: string, many = LITTLE_THINGS) => general('The Second Look')
  .replace('{whole pages}', WHOLE).replace('{little things}', littleThings(subject, many))
/** How many little things the second look hands over. */
export const LITTLE_THINGS = 4
/** The rest, for the first lesson written in a chat. */
export const HOW_TO_WRITE = general(...Object.keys(GENERAL).filter(heading => !['The Core', 'How a Course Climbs', 'How a Course Opens', 'Before You Send', 'The Second Look'].includes(heading)))

/** What each level means for the teaching. */
export const LEVEL_NOTES = sections<Level>('levels.md')

/** The bullets for each AI app, by its name. */
export const PROVIDERS = Object.fromEntries(filesIn('providers').map(app => [app, read(`providers/${app}.md`).replace(/^# .*\n+/, '')])) as Record<string, string>

const SAID = sections<ActionName | 'When an app lists Syntax' | 'When an AI connects' | 'Asking the person' | 'When publishing is allowed'>('tools.md')
/** What the server says when an AI connects. */
/** What an app shows beside Syntax's name, and may choose it by. */
export const DESCRIPTION = SAID['When an app lists Syntax'].replace('{subjects}', SUBJECTS_SAID)
export const INSTRUCTIONS = SAID['When an AI connects'].replace('{subjects}', SUBJECTS_SAID)
export const ASKING = SAID['Asking the person']
/** What an AI is handed when the person lets it publish. */
export const PUBLISHING = SAID['When publishing is allowed']
/** What each tool does. */
export const DOES: Record<ActionName, string> = SAID
