// Writes skills/ into src/skillFiles.ts, so the MCP and the syntax-course command serve the same words:
// `npm run skills`. test/skills.test.ts fails when it is stale. Only .md files are served.
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))

/** Every .md file under a folder, as paths relative to it, in a fixed order. */
function markdown(dir, prefix = '') {
  return readdirSync(dir).sort().flatMap(name => {
    const path = `${dir}/${name}`
    if (statSync(path).isDirectory()) return markdown(path, `${prefix}${name}/`)
    return name.endsWith('.md') ? [`${prefix}${name}`] : []
  })
}

export function renderSkillFiles() {
  const files = readdirSync(root + 'skills').sort().flatMap(skill =>
    markdown(`${root}skills/${skill}`).map(path => ({ skill, path, text: readFileSync(`${root}skills/${skill}/${path}`, 'utf8') })))
  return [
    '// Written by scripts/skills.mjs from skills/. Do not edit: change the words there and run `npm run skills`.',
    '',
    '/** Every .md file of every skill: `path` is relative to the skill\'s folder. */',
    `export const SKILL_FILES: readonly { skill: string; path: string; text: string }[] = ${JSON.stringify(files, null, 2)}`,
    '',
  ].join('\n')
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(root + 'src/skillFiles.ts', renderSkillFiles())
  console.log('Wrote src/skillFiles.ts.')
}
