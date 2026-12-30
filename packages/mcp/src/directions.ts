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

/** Advice for the topics asked for most. Topic names are plain phrases, not matching expressions. */
export interface Reference { subject: string; unit?: string; path: string; topics: string[]; exclude: string[]; text: string }
const referenceOf = (file: string): Reference => {
  const path = `directions/topics/${file}`
  const [, header, body] = /^---\n([\s\S]*?)\n---\n+([\s\S]*)$/.exec(read(path)) ?? []
  if (header === undefined) throw new Error(`${path} starts with its fields between --- lines.`)
  const about: Record<string, string | string[]> = {}
  let list: string | undefined
  for (const line of header.split('\n')) {
    const field = /^([\w-]+):(?: (.*))?$/.exec(line)
    const item = /^  - (.+)$/.exec(line)
    if (field) {
      const [, name, value] = field
      list = value ? undefined : name
      about[name!] = value?.trim() ?? []
    } else if (item && list) {
      const values = about[list]
      if (Array.isArray(values)) values.push(item[1]!.trim())
    } else if (line.trim()) {
      throw new Error(`${path} has invalid front matter near: ${line}`)
    }
  }
  const { subject, unit, topics, exclude } = about
  if (typeof subject !== 'string' || !body?.trim()) throw new Error(`${path} needs a subject and teaching notes.`)
  if (unit !== undefined && typeof unit !== 'string') throw new Error(`${path} unit must be a plain name.`)
  if (topics !== undefined && !Array.isArray(topics)) throw new Error(`${path} topics must be a list.`)
  if (exclude !== undefined && !Array.isArray(exclude)) throw new Error(`${path} exclude must be a list.`)
  return { subject, ...(unit ? { unit } : {}), path: file, topics: (topics as string[] | undefined) ?? [], exclude: (exclude as string[] | undefined) ?? [], text: body.trim() }
}
export const REFERENCES: readonly Reference[] = inside('directions/topics').map(referenceOf)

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
/** What each lesson type is for. */
export const TYPES = sections<'understand' | 'explore' | 'practise' | 'apply' | 'master'>(read('directions/types.md'))
/** How a lesson of one subject is written: the corrections that hold for that subject only. */
export const SUBJECT_WRITING = sections<Teaching>(read('directions/writing-by-subject.md'))
/** The writing instructions shared by every subject. */
export const WRITING = commentless(read('directions/writing.md'))
