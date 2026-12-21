// Writes directions/ into src/directions.ts, so every word the model reads that is not a skill lives in two
// text files: `npm run directions`. test/directions.test.ts fails when it is stale.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const read = path => readFileSync(root + path, 'utf8')

/** Each `## tool` section: its first paragraph is the description; `- next.case.host: words` lines are its Next: lines. */
export function toolTexts(text) {
  const tools = {}
  for (const part of text.split(/^## /m).slice(1)) {
    const [name, ...lines] = part.split('\n')
    const body = lines.join('\n').trim()
    const description = body.split(/\n\s*\n/)[0].trim()
    const next = {}
    for (const match of body.matchAll(/^- next\.([a-z]+)\.([a-z]+): (.+)$/gm)) next[`${match[1]}.${match[2]}`] = match[3].trim()
    tools[name.trim()] = { description, next }
  }
  return tools
}

export function renderDirections() {
  const json = value => JSON.stringify(value, null, 2)
  return [
    '// Written by scripts/directions.mjs from directions/. Do not edit: change the words there and run `npm run directions`.',
    '',
    `/** The server's instructions. {version} is the skills' version. */`,
    `export const INSTRUCTIONS = ${json(read('directions/instructions.md').trim())}`,
    '',
    '/** Each tool\'s description and its Next: lines, keyed "case.host" (host is card, text or any). */',
    `export const TOOL_TEXTS: Record<string, { description: string; next: Record<string, string> }> = ${json(toolTexts(read('directions/tools.md')))}`,
    '',
  ].join('\n')
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(root + 'src/directions.ts', renderDirections())
  console.log('Wrote src/directions.ts.')
}
