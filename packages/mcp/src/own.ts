// What this copy of the MCP is: its version, its channel and its card.
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url))
const own = JSON.parse(await readFile(here('../package.json'), 'utf8')) as { version: string }

export const VERSION = own.version
/** A version with a dash in it, like 1.1.0-beta.1, is a Beta. */
export const CHANNEL: 'beta' | 'stable' = VERSION.includes('-') ? 'beta' : 'stable'

/** Which words an AI was told: the version, and a mark that changes with any file of them. */
const told = createHash('sha256')
for (const file of readdirSync(here('../guidance'), { recursive: true, encoding: 'utf8' }).filter(name => name.endsWith('.md')).sort()) told.update(readFileSync(here(`../guidance/${file}`)))
export const GUIDANCE = `${VERSION} ${told.update(readFileSync(here('./teach.ts'))).digest('hex').slice(0, 8)}`

let card: Promise<string> | undefined
/** The course card, built from the website by `npm run build:mcp-app`. It never changes while the server runs, so it is read once. */
export const cardHtml = () => (card ??= readFile(process.env.SYNTAX_CARD || here('../card.html'), 'utf8'))

let questions: Promise<string> | undefined
/** The card of the first questions, built with the course card and hundreds of times lighter. */
export const questionsHtml = () => (questions ??= readFile(here('../questions.html'), 'utf8'))
