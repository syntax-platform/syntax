// All that Syntax tells an AI, read from the Markdown in directions/: what the server and each tool say, and the teaching
// handed out in answers. Nothing is copied into code, so the files are the one place to change a word.
import { readdirSync, readFileSync } from 'node:fs'
import type { ActionName } from '@syntax-platform/course/actions'
import type { Level } from '@syntax-platform/course'
import type { Teaching } from '@syntax-platform/course/plan'

const at = (path: string) => new URL(`../${path}`, import.meta.url)
const read = (path: string) => readFileSync(at(path), 'utf8').trim()
const inside = (path: string) => readdirSync(at(path)).filter(name => !name.startsWith('.')).sort()
/** A file without the comment at its top, which is for whoever edits it. */
const commentless = (text: string) => text.replace(/^<!--[\s\S]*?-->\s*/, '')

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

/** A skill a course server adds of its own (http.ts): `text` is the whole file, `body` is it without the lines at its
 *  top. Syntax has no skills of its own: what it teaches an AI is in the answers to its calls (teach.ts). */
export interface Skill {
  name: string; description: string; text: string; body: string
  metadata?: Record<string, string>
  /** The other files of its folder, by their path in it. */
  files?: readonly { path: string; text: string }[]
}

/** Advice for the topics asked for most. `when` is the pattern of the topics it is for; without one it is
 *  for every topic of its subject that nothing else fits. */
export interface Reference { subject: string; unit?: string; path: string; when: string; text: string }
const referenceOf = (path: string, file: string): Reference => {
  const { about: { subject, unit, topics = '' }, body } = opened(`${path}/${file}`)
  if (!subject) throw new Error(`${path}/${file} does not say its subject.`)
  return { subject, unit, path: file, when: topics, text: body }
}
export const REFERENCES: readonly Reference[] = inside('directions/topics').map(file => referenceOf('directions/topics', file))

/** What the server says when an AI connects. */
export const INSTRUCTIONS = read('directions/instructions.md')
/** What an AI is handed when the person lets it publish. */
export const PUBLISHING = read('directions/publishing.md')
/** What each tool does. */
export const DOES = sections<ActionName>(read('directions/tools.md'))
/** What is asked before a plan: in Claude, and in every other app. */
export const ASKING = sections<'claude' | 'other'>(read('directions/asking.md'))
/** What is different about each subject. */
export const SUBJECT_NOTES = sections<Teaching | 'puzzles'>(read('directions/subjects.md'))
/** What each level means for the teaching. */
export const LEVEL_NOTES = sections<Level>(read('directions/levels.md'))
/** What a blueprint holds, before the first one is sent. */
export const BLUEPRINT = commentless(read('directions/blueprint.md'))
/** A first lesson that works, page by page with its reasons, for the subjects that have one (directions/repertoire/). */
export const FIRST_LESSONS: Partial<Record<string, string>> = Object.fromEntries(['code'].map(way => [way, commentless(read(`directions/repertoire/${way}.md`))]))
/** What each lesson type is for. */
export const TYPES = sections<'understand' | 'explore' | 'practise' | 'apply' | 'master'>(read('directions/types.md'))
/** How a lesson is written: each rule, its reason and its examples by subject. */
export const WRITING = Object.entries(sections<string>(read('directions/writing.md'))).map(([rule, body]) => {
  const lines = body.split('\n').filter(line => line.trim())
  const examples = Object.fromEntries(lines.flatMap(line => { const [, subject, said] = /^- (\w+): (.*)$/.exec(line) ?? []; return subject ? [[subject, said!]] : [] }))
  return { rule, why: lines.filter(line => !line.startsWith('- ')).join(' '), examples: examples as Record<string, string> }
})
