// All that Syntax tells an AI, read from the Markdown beside this folder: the skills (skills/<group>/<name>/), and what
// the server and each tool say (directions/). Nothing is copied into code, so the files are the one place to change a word.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import type { ActionName } from '@syntax-platform/course/actions'
import { ALL_OFFERED, LEVELS, type Level } from '@syntax-platform/course'
import type { Teaching } from '@syntax-platform/course/plan'

const at = (path: string) => new URL(`../${path}`, import.meta.url)
const read = (path: string) => readFileSync(at(path), 'utf8').trim()
const isFolder = (path: string) => statSync(at(path)).isDirectory()
const inside = (path: string) => readdirSync(at(path)).filter(name => !name.startsWith('.')).sort()
/** Every file under a folder, by its path from that folder. */
const filesIn = (path: string, from = ''): string[] => inside(`${path}/${from}`).flatMap(name => (isFolder(`${path}/${from}${name}`) ? filesIn(path, `${from}${name}/`) : [`${from}${name}`]))

/** The `## name` sections of a file, without the comment before the first. */
export function sections<Name extends string>(text: string): Record<Name, string> {
  return Object.fromEntries(text.split(/^## /m).slice(1).map(part => {
    const [name, ...body] = part.split('\n')
    return [name!.trim(), body.join('\n').trim()]
  })) as Record<Name, string>
}

/** The fields between the --- lines at the top of a file, those under `metadata:` too, and the words after them. */
function opened(path: string): { about: Record<string, string>; text: string; body: string } {
  const text = read(path)
  const [, top, body] = /^---\n([\s\S]*?)\n---\n+([\s\S]*)$/.exec(text) ?? []
  if (top === undefined) throw new Error(`${path} starts with its fields between --- lines.`)
  return { about: Object.fromEntries([...top.matchAll(/^ {0,2}([\w-]+): (.+)$/gm)].map(([, name, value]) => [name!, value!.trim()])), text: `${text}\n`, body: body!.trim() }
}

/** When a skill's first part is handed out: with the plan, with how to write a lesson, at the last look, or as the notes on its subject. */
export const MOMENTS = ['plan', 'write', 'look-back', 'subject'] as const
export type Moment = (typeof MOMENTS)[number]

/** One skill: `text` is the whole file, `body` is it without the lines at its top, and `first` is its part above the
 *  first `##`, which Syntax hands out in its answers because many AIs never open a skill. A course server's own skills
 *  have only the first four. */
export interface Skill {
  name: string; description: string; text: string; body: string
  title?: string; first?: string; given?: Moment; metadata?: Record<string, string>; levels?: readonly Level[]; subjects?: readonly string[]
  /** The other files of its folder, by their path in it. */
  files?: readonly { path: string; text: string }[]
}

const GROUPS = ['start', 'plan', 'lesson', 'page', 'check', 'subject']
/** The skill the others start from. */
const FIRST = 'making-a-course'
const listOf = (value: string | undefined) => value?.split(',').map(one => one.trim()).filter(Boolean)
const ALL: Skill[] = GROUPS.flatMap(group => inside(`skills/${group}`).map(folder => {
  const path = `skills/${group}/${folder}`
  const { about: { name, description, given, levels, subjects }, text, body } = opened(`${path}/SKILL.md`)
  const metadata = Object.fromEntries(Object.entries({ given, levels, subjects }).filter(([, value]) => value)) as Record<string, string>
  if (name !== folder || !description) throw new Error(`${path}/SKILL.md needs a description, and the name of its folder.`)
  if (given && !MOMENTS.includes(given as Moment)) throw new Error(`${path}/SKILL.md: "given" is one of ${MOMENTS.join(', ')}.`)
  const levelList = listOf(levels)
  if (levelList?.some(level => !LEVELS.includes(level as Level))) throw new Error(`${path}/SKILL.md: a level it names is not one of ${LEVELS.join(', ')}.`)
  const [, title = name, first = ''] = /^# (.+)\n+([\s\S]*?)(?=\n## |$(?![\s\S]))/.exec(body) ?? []
  const files = filesIn(path).filter(file => file !== 'SKILL.md' && (!file.startsWith('types/') || ALL_OFFERED.get(file.slice(6, -3)))).map(file => ({ path: file, text: `${read(`${path}/${file}`)}\n` }))
  return { name, description, text, body, title, first: first.trim(), ...(Object.keys(metadata).length ? { metadata } : {}), ...(given ? { given: given as Moment } : {}), ...(levelList ? { levels: levelList as Level[] } : {}), ...(subjects ? { subjects: listOf(subjects)! } : {}), files }
}))
/** In the order the first skill names them, which is the order of the work. */
const named = ALL.find(skill => skill.name === FIRST)!.body
const rank = (skill: Skill) => (skill.name === FIRST ? -1 : named.indexOf(`\`${skill.name}\``) >>> 0)
export const SKILLS: readonly Skill[] = ALL.sort((a, b) => rank(a) - rank(b))

export function givenAt(moment: Exclude<Moment, 'subject'>): string {
  return SKILLS.filter(skill => skill.given === moment)
    .map(skill => moment === 'write' ? skill.body.replace(/^# .*\n+/, '') : skill.first).join('\n\n')
}

/** Advice for the topics asked for most. `when` is the pattern of the topics it is for; without one it is
 *  for every topic of its subject that nothing else fits. `skill` is the skill it is a file of, if it is one. */
export interface Reference { subject: string; unit?: string; skill?: string; path: string; when: string; text: string }
const referenceOf = (path: string, file: string, skill?: string): Reference => {
  const { about: { subject, unit, topics = '' }, body } = opened(`${path}/${file}`)
  if (!subject) throw new Error(`${path}/${file} does not say its subject.`)
  return { subject, unit, ...(skill ? { skill } : {}), path: file, when: topics, text: body }
}
export const REFERENCES: readonly Reference[] = [
  ...SKILLS.filter(skill => skill.given === 'subject').flatMap(skill => skill.files!.filter(file => file.path.startsWith('topics/')).map(file => referenceOf(`skills/subject/${skill.name}`, file.path, skill.name))),
  ...inside('directions/topics').map(file => referenceOf('directions/topics', file)),
]

/** What the server says when an AI connects. */
export const INSTRUCTIONS = read('directions/instructions.md')
/** What an AI is handed when the person lets it publish. */
export const PUBLISHING = read('directions/publishing.md')
/** What each tool does. */
export const DOES = sections<ActionName>(read('directions/tools.md'))
/** What is asked before a plan: in Claude, and in every other app. */
export const ASKING = sections<'claude' | 'other'>(read('directions/asking.md'))
/** What is different about each subject: maths and code from their skills, the rest from directions/subjects.md. */
export const SUBJECT_NOTES = {
  ...sections<Teaching | 'puzzles'>(read('directions/subjects.md')),
  ...Object.fromEntries(SKILLS.filter(skill => skill.given === 'subject').flatMap(skill => skill.subjects!.map(subject => [subject, skill.first!]))),
} as Record<Teaching | 'puzzles', string>
/** What each level means for the teaching. */
export const LEVEL_NOTES = sections<Level>(read('directions/levels.md'))
/** The words of a skill file after its --- fields, for an AI that cannot open the file. */
const shown = (text: string) => (/^---\n[\s\S]*?\n---\n+([\s\S]*)$/.exec(text)?.[1] ?? text).trim()
const topicName = (path: string) => path.replace(/^(topics|types)\//, '').replace(/\.md$/, '')
/** The guide's topics, for an AI app without skills: the skills themselves, the first one first. Topic files are requested separately. */
export const GUIDE_TOPICS = SKILLS.map(({ name, description, body }) => ({
  topic: name, title: description.split('. ')[0]!,
  text: body,
}))
/** A topic file by its short name, for a call such as guide java. */
export const GUIDE_NOTES = SKILLS.flatMap(skill => (skill.files ?? []).filter(file => file.path.startsWith('topics/') || file.path.startsWith('types/')).map(file => ({
  topic: topicName(file.path), title: shown(file.text).split('\n')[0]!.replace(/^# /, ''), text: shown(file.text),
})))
