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

/** The files of lessons in a good order: the subject and the topics each is for. An empty pattern is for every topic nothing else fits. */
const FOR = {
  java: ['code', '\\bjava\\b(?!\\s*script)'], python: ['code', 'python'], javascript: ['code', 'java\\s*script|typescript|\\b[jt]s\\b|node'],
  web: ['code', 'html|css|web ?(?:page|site)|web design'], sql: ['code', 'sql|database'], git: ['code', '\\bgit\\b|github|version control'],
  'first-phrases': ['language', ''], quadratics: ['maths', 'quadratic|parabola|factoris|factoring'],
  'linear-equations': ['maths', '^(?!.*quadratic).*(?:linear|algebra|equation|simultaneous|solve for)'], 'fractions-and-percentages': ['maths', 'fraction|percent|decimal|ratio'],
  trigonometry: ['maths', 'trig|\\bsine?\\b|cosine|triangle'], derivatives: ['maths', 'derivative|calculus|differentiat'],
  'forces-and-motion': ['science', 'force|motion|newton|kinematic|velocity|acceleration'], 'atoms-and-reactions': ['science', 'atom|chemi|periodic table|bonding|reaction'],
  circuits: ['science', 'circuit|electric|voltage|\\bohm'], probability: ['maths', 'probabilit|chance|\\bodds\\b|\\bdice\\b'], 'logic-puzzles': ['maths', 'puzzle|riddle|deduction|logic grid'],
  cells: ['science', '\\bcells?\\b(?! phone)'], essays: ['writing', 'essay|thesis statement|persuasive|argument'], 'world-war-two': ['history', '(?:world war|ww) ?(?:two|2|ii)\\b|second world war|hitler|nazi'],
}
const START = 'make-a-course'
const references = () => readdirSync(`${root}skills/${START}/references`).sort().map(file => {
  const name = file.replace(/\.md$/, '')
  if (!(name in FOR)) throw new Error(`Say in scripts/directions.mjs which topics ${name} is for.`)
  return { subject: FOR[name][0], skill: START, path: `references/${file}`, when: FOR[name][1], text: read(`skills/${START}/references/${file}`).trim() }
})

/** The guide's topics, for an AI app without skills: the skills themselves, the main one first. */
const topicOf = ({ name, description, body }) => ({ topic: name, title: description.split('. ')[0], text: body })

export function renderDirections() {
  const skills = readdirSync(root + 'skills').sort().map(dir => {
    const text = read(`skills/${dir}/SKILL.md`)
    const { name, description, body } = readSkill(text)
    if (name !== dir) throw new Error(`The skill in ${dir}/ is named ${name}; the folder and the name must match.`)
    return { name, description, text, body }
  })
  skills.sort((a, b) => Number(b.name === START) - Number(a.name === START))
  const json = value => JSON.stringify(value, null, 2)
  return [
    '// Written by scripts/directions.mjs from directions/ and skills/. Do not edit: change the words there and run `npm run directions`.',
    '',
    `/** The server's instructions, sent when an AI connects. */`,
    `export const INSTRUCTIONS = ${json(read('directions/instructions.md').trim())}`,
    '',
    '/** The guide tool\'s topics: the skills, the main one first. */',
    `export const GUIDE_TOPICS: readonly { topic: string; title: string; text: string }[] = ${json(skills.map(topicOf))}`,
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
    '/** What is different about each subject, from directions/subjects.md. */',
    `export const SUBJECT_NOTES: Readonly<Record<string, string>> = ${json(toolSections(read('directions/subjects.md')))}`,
    '',
    '/** What each level of level.ts means for the teaching, from directions/levels.md. */',
    `export const LEVEL_NOTES: Readonly<Record<string, string>> = ${json(toolSections(read('directions/levels.md')))}`,
    '',
    '/** A good order of lessons for the topics asked for most, and the pattern of the topics each is for. */',
    `export const REFERENCES: readonly { subject: string; skill: string; path: string; when: string; text: string }[] = ${json(references())}`,
    '',
  ].join('\n')
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(root + 'src/directions.ts', renderDirections())
  console.log('Wrote src/directions.ts.')
}
