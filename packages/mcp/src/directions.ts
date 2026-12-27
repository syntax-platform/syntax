// All that Syntax tells an AI, read from the Markdown beside this folder: the skills (skills/), and what the server and
// each tool say (directions/). Nothing is copied into code, so the files are the one place to change a word.
import { readdirSync, readFileSync } from 'node:fs'
import type { ActionName } from '@syntax-platform/course/actions'
import type { Level } from '@syntax-platform/course'
import type { Teaching } from '@syntax-platform/course/plan'

const at = (path: string) => new URL(`../${path}`, import.meta.url)
const read = (path: string) => readFileSync(at(path), 'utf8').trim()

/** The `## name` sections of a file, without the comment before the first. */
export function sections<Name extends string>(text: string): Record<Name, string> {
  return Object.fromEntries(text.split(/^## /m).slice(1).map(part => {
    const [name, ...body] = part.split('\n')
    return [name!.trim(), body.join('\n').trim()]
  })) as Record<Name, string>
}

/** The fields between the --- lines at the top of a file, and the words after them. */
function opened(path: string): { about: Record<string, string>; text: string; body: string } {
  const text = read(path)
  const [, top, body] = /^---\n([\s\S]*?)\n---\n+([\s\S]*)$/.exec(text) ?? []
  if (top === undefined) throw new Error(`${path} starts with its fields between --- lines.`)
  return { about: Object.fromEntries([...top.matchAll(/^([\w-]+): (.+)$/gm)].map(([, name, value]) => [name!, value!.trim()])), text: `${text}\n`, body: body!.trim() }
}

/** One skill: `text` is the whole file, `body` is it without the lines at its top. */
export interface Skill { name: string; description: string; text: string; body: string }

/** The skill the others start from. */
const FIRST = 'make-a-course'
export const SKILLS: readonly Skill[] = readdirSync(at('skills')).filter(name => !name.startsWith('.')).sort((a, b) => Number(b === FIRST) - Number(a === FIRST) || a.localeCompare(b)).map(folder => {
  const { about: { name, description }, text, body } = opened(`skills/${folder}/SKILL.md`)
  if (name !== folder || !description) throw new Error(`skills/${folder}/SKILL.md needs a description, and the name of its folder.`)
  return { name, description, text, body }
})

/** A good order of lessons for the topics asked for most. `when` is the pattern of the topics it is for; without one it is for every topic of its subject that nothing else fits. */
export interface Reference { subject: string; skill: string; path: string; when: string; text: string }
export const REFERENCES: readonly Reference[] = readdirSync(at(`skills/${FIRST}/references`)).sort().map(file => {
  const path = `references/${file}`
  const { about: { subject, topics = '' }, body } = opened(`skills/${FIRST}/${path}`)
  if (!subject) throw new Error(`skills/${FIRST}/${path} does not say its subject.`)
  return { subject, skill: FIRST, path, when: topics, text: body }
})

/** What the server says when an AI connects. */
export const INSTRUCTIONS = read('directions/instructions.md')
/** What an AI is handed when the person lets it publish. */
export const PUBLISHING = read('directions/publishing.md')
/** What each tool does. */
export const DOES = sections<ActionName>(read('directions/tools.md'))
/** What is different about each subject. */
export const SUBJECT_NOTES = sections<Teaching | 'puzzles'>(read('directions/subjects.md'))
/** What each level means for the teaching. */
export const LEVEL_NOTES = sections<Level>(read('directions/levels.md'))
/** The guide's topics, for an AI app without skills: the skills themselves, the first one first. */
export const GUIDE_TOPICS = SKILLS.map(({ name, description, body }) => ({ topic: name, title: description.split('. ')[0]!, text: body }))
