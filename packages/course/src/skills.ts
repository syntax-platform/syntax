// The Syntax skills (plan/blueprints/mcp-extension.md section 5): the steps and craft a model follows to
// make a course, written once in skills/ and served by the MCP and shipped with the syntax-course command.
// A page kind's file is put together here from the kind's own declaration and the skill's Don't/Do table,
// so its fields and example can never drift from what the checker accepts.
import { createHash } from 'node:crypto'
import { readKind } from './schema.js'
import { courseKinds } from './parts/index.js'
import { SKILL_FILES } from './skillFiles.js'

export interface Skill {
  /** Its folder and front-matter name: "make-a-course". */
  name: string
  /** What a person sees: "Make a Course". */
  title: string
  /** When a model should read it, from the front matter. */
  description: string
  /** The SKILL.md file whole, front matter included. */
  text: string
  /** The files it names, read with `read_skill { name, file }`: "plan", "kinds/choose-one". */
  files: readonly string[]
}

const kinds = courseKinds()
const titleOf = (name: string) => name.split('-').map(word => word[0]!.toUpperCase() + word.slice(1)).join(' ')
const field = (text: string, key: string) => new RegExp(`^${key}: (.+)$`, 'm').exec(text)?.[1]?.trim() ?? ''

/** "references/kinds/plot.md" is the file "kinds/plot". */
const fileName = (path: string) => path.replace(/^references\//, '').replace(/\.md$/, '')

export const SKILLS: readonly Skill[] = SKILL_FILES.filter(file => file.path === 'SKILL.md').map(({ skill, text }) => ({
  name: skill,
  title: titleOf(skill),
  description: field(text, 'description'),
  text,
  files: SKILL_FILES.filter(file => file.skill === skill && file.path !== 'SKILL.md').map(file => fileName(file.path)),
}))

/** Changes whenever any skill's words or any kind does, so a model can tell an installed copy is old. */
export const SKILLS_VERSION = createHash('sha256')
  .update(JSON.stringify([SKILL_FILES, kinds.names().map(name => readKind(kinds, name))]))
  .digest('hex')
  .slice(0, 8)

type JsonSchema = { type?: string; properties?: Record<string, JsonSchema>; required?: string[]; items?: JsonSchema; maxLength?: number; minItems?: number; maxItems?: number; enum?: unknown[] }

/** A kind's fields on one line: "prompt (up to 400 characters), choices (2 to 5, each { id, label, hint? }), why?". */
function fieldsLine(schema: JsonSchema): string {
  const required = new Set(schema.required ?? [])
  return Object.entries(schema.properties ?? {}).filter(([name]) => name !== 'worked').map(([name, value]) => {
    const notes: string[] = []
    if (value.maxLength) notes.push(`up to ${value.maxLength} characters`)
    if (value.enum) notes.push(`one of ${value.enum.map(item => JSON.stringify(item)).join(', ')}`)
    if (value.type === 'array') {
      const count = value.maxItems ? `${value.minItems ?? 0} to ${value.maxItems}` : 'a list'
      const item = value.items?.properties ? `, each { ${Object.keys(value.items.properties).map(key => (value.items!.required ?? []).includes(key) ? key : `${key}?`).join(', ')} }` : ''
      notes.push(count + item)
    }
    return `\`${name}\`${required.has(name) ? '' : '?'}${notes.length ? ` (${notes.join('; ')})` : ''}`
  }).join(', ')
}

/** A page kind's file: what the kind is, its fields, the core's advice, its example, then the skill's table. */
function kindFile(name: string, table: string): string | null {
  const kind = readKind(kinds, name)
  if (!kind) return null
  const { worked: _, ...example } = (kind.example ?? {}) as Record<string, unknown>
  return [
    `# ${titleOf(name)} (\`${name}\`)`,
    '',
    kind.purpose,
    '',
    `**Fields of \`input\`:** ${fieldsLine(kind.input as JsonSchema)}. A field with ? may be left out.`,
    `**Usual task line:** "${kind.task}".`,
    '',
    ...(kind.advice as string[]).map(line => `- ${line}`),
    '',
    '**Example `input`:**',
    '',
    '```json',
    JSON.stringify(example, null, 2),
    '```',
    '',
    table.trim(),
    '',
  ].join('\n')
}

/**
 * A skill's SKILL.md, or one of its files. Null when there is no such skill or file; the caller says which
 * there are (`SKILLS`).
 */
export function readSkill(name: string, file?: string): string | null {
  const skill = SKILLS.find(item => item.name === name)
  if (!skill) return null
  if (!file) return skill.text
  const found = SKILL_FILES.find(item => item.skill === name && item.path !== 'SKILL.md' && fileName(item.path) === file)
  if (!found) return null
  const kind = /^kinds\/(.+)$/.exec(file)?.[1]
  return kind ? kindFile(kind, found.text) : found.text
}
