// Writes packages/course/directions/ and skills/ into src/directions.ts, so the server, the command and the tool
// descriptions read the same words: `npm run directions`. test/directions.test.ts fails when it is stale.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const read = path => readFileSync(root + path, 'utf8')

/** The tool descriptions: each `## name` section of tools.md, without the comment before the first. */
export function toolSections(text) {
  const sections = {}
  for (const part of text.split(/^## /m).slice(1)) {
    const [name, ...body] = part.split('\n')
    sections[name.trim()] = body.join('\n').trim()
  }
  return sections
}

/** A skill's front matter (name, description) and the words after it. */
export function readSkill(text) {
  const match = /^---\n([\s\S]*?)\n---\n+([\s\S]*)$/.exec(text)
  if (!match) throw new Error('A SKILL.md starts with front matter between --- lines.')
  const field = key => new RegExp(`^${key}: (.+)$`, 'm').exec(match[1])?.[1].trim()
  return { name: field('name'), description: field('description'), body: match[2].trim() }
}

/** The guide's topics: each `## ` section of the make-a-course skill, named by its heading. */
export function guideTopics(body) {
  return body.split(/^## /m).slice(1).map(part => {
    const [title, ...rest] = part.split('\n')
    const topic = title.toLowerCase().replace(/\(.*\)|'/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    return { topic, title: title.trim(), text: rest.join('\n').trim() }
  })
}

export function renderDirections() {
  const skills = readdirSync(root + 'skills').sort().map(dir => {
    const text = read(`skills/${dir}/SKILL.md`)
    const { name, description, body } = readSkill(text)
    if (name !== dir) throw new Error(`The skill in ${dir}/ is named ${name}; the folder and the name must match.`)
    return { name, description, text, body }
  })
  const json = value => JSON.stringify(value, null, 2)
  return [
    '// Written by scripts/directions.mjs from directions/ and skills/. Do not edit: change the words there and run `npm run directions`.',
    '',
    `/** The server's instructions, sent when an AI connects. */`,
    `export const INSTRUCTIONS = ${json(read('directions/instructions.md').trim())}`,
    '',
    '/** The guide tool\'s topics: the sections of skills/make-a-course/SKILL.md, then directions/publishing.md. */',
    `export const GUIDE_TOPICS: readonly { topic: string; title: string; text: string }[] = ${json([...guideTopics(skills.find(skill => skill.name === 'make-a-course').body), { topic: 'publishing', title: 'Publishing', text: read('directions/publishing.md').trim() }])}`,
    '',
    '/** What an AI is handed when the person lets it publish, from directions/publishing.md. */',
    `export const PUBLISHING = ${json(read('directions/publishing.md').trim())}`,
    '',
    '/** Each tool\'s description, from directions/tools.md. */',
    `export const DOES = ${json(toolSections(read('directions/tools.md')))} as const`,
    '',
    '/** The skills, from skills/<name>/SKILL.md: `text` is the file, `body` the words after its front matter. */',
    `export const SKILLS: readonly { name: string; description: string; text: string; body: string }[] = ${json(skills)}`,
    '',
  ].join('\n')
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(root + 'src/directions.ts', renderDirections())
  console.log('Wrote src/directions.ts.')
}
