// What this copy of the MCP is: its version, its channel and its card.
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url))
const own = JSON.parse(await readFile(here('../package.json'), 'utf8')) as { version: string }

export const VERSION = own.version
/** A version with a dash in it, like 1.1.0-beta.1, is a Beta. */
export const CHANNEL: 'beta' | 'stable' = VERSION.includes('-') ? 'beta' : 'stable'

let card: Promise<string> | undefined
/** The course card, built from the website by `npm run build:mcp-app`. It never changes while the server runs, so it is read once. */
export const cardHtml = () => (card ??= readFile(process.env.SYNTAX_CARD || here('../card.html'), 'utf8'))

let questions: Promise<string> | undefined
/** The card of the first questions, built with the course card and hundreds of times lighter. */
export const questionsHtml = () => (questions ??= readFile(here('../questions.html'), 'utf8'))
