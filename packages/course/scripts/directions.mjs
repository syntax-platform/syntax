// Writes packages/course/directions/ and skills/ into src/directions.ts, so the server, the command and the tool
// descriptions read the same words: `npm run directions`. test/directions.test.ts fails when it is stale.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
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

/** What topic each reference is for, as a pattern. An empty one is for every topic of its skill nothing else fits. */
const FOR = {
  'teach-code/java': '\\bjava\\b(?!\\s*script)', 'teach-code/python': 'python', 'teach-code/javascript': 'java\\s*script|typescript|\\b[jt]s\\b|node',
  'teach-code/web': 'html|css|web ?(?:page|site)|web design', 'teach-code/sql': 'sql|database', 'teach-code/git': '\\bgit\\b|github|version control',
  'teach-a-language/first-phrases': '', 'teach-maths/quadratics': 'quadratic|parabola|factoris|factoring',
  'teach-maths/linear-equations': '^(?!.*quadratic).*(?:linear|algebra|equation|simultaneous|solve for)', 'teach-maths/fractions-and-percentages': 'fraction|percent|decimal|ratio',
  'teach-maths/trigonometry': 'trig|\\bsine?\\b|cosine|triangle', 'teach-maths/derivatives': 'derivative|calculus|differentiat',
  'teach-science/forces-and-motion': 'force|motion|newton|kinematic|velocity|acceleration', 'teach-science/atoms-and-reactions': 'atom|chemi|periodic table|bonding|reaction',
  'teach-science/cells': '\\bcells?\\b(?! phone)', 'teach-writing/essays': 'essay|thesis statement|persuasive|argument', 'teach-history/world-war-two': '(?:world war|ww) ?(?:two|2|ii)\\b|second world war|hitler|nazi',
}
export const referencesOf = dir => (existsSync(`${root}skills/${dir}/references`) ? readdirSync(`${root}skills/${dir}/references`).sort() : []).map(file => {
  const name = `${dir}/${file.replace(/\.md$/, '')}`
  if (!(name in FOR)) throw new Error(`Say in scripts/directions.mjs which topics ${name} is for.`)
  return { skill: dir, path: `references/${file}`, when: FOR[name], text: read(`skills/${dir}/references/${file}`).trim() }
})

/** The guide's topics, for an AI app without skills: the skills themselves, the main one first. */
const START = 'make-a-course'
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
    '/** The files beside a skill: a good order of lessons for the topics asked for most, and the pattern of the topics each is for. */',
    `export const REFERENCES: readonly { skill: string; path: string; when: string; text: string }[] = ${json(skills.flatMap(skill => referencesOf(skill.name)))}`,
    '',
  ].join('\n')
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(root + 'src/directions.ts', renderDirections())
  console.log('Wrote src/directions.ts.')
}
