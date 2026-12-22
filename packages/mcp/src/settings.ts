// Which Syntax this MCP speaks to when it runs by itself. The channel is the published copy's own (package.json);
// SYNTAX_SERVER points it anywhere else, such as a course server on this computer.
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import type { Remote } from './remote.ts'

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url))
const own = JSON.parse(await readFile(here('../package.json'), 'utf8')) as { syntax: { channel: 'beta' | 'stable' } }

const CHANNELS: Record<'beta' | 'stable', Remote> = {
  beta: { server: 'https://api-beta.syntax1.one', site: 'https://beta.syntax1.one' },
  stable: { server: 'https://api.syntax1.one', site: 'https://app.syntax1.one' },
}

export function settings(env: NodeJS.ProcessEnv = process.env): Remote & { port: number } {
  const known = CHANNELS[own.syntax.channel]
  const server = (env.SYNTAX_SERVER || known.server).replace(/\/+$/, '')
  const site = (env.SYNTAX_SITE || Object.values(CHANNELS).find(channel => channel.server === server)?.site || server).replace(/\/+$/, '')
  return { server, site, port: Number(env.PORT || 8790) }
}

/** The built card. A copy that was not published has none, and says so where the card would be. */
export const cardHtml = () => readFile(process.env.SYNTAX_CARD || here('../card.html'), 'utf8')
  .catch(() => '<!doctype html><html><body><p>The course card is not in this copy. Open the course in Syntax instead.</p></body></html>')

/** One line of JSON on stderr for each thing worth knowing. Standard output belongs to the stdio form. */
export function log(level: string, event: string, fields: Record<string, unknown>): void {
  process.stderr.write(JSON.stringify({ time: new Date().toISOString(), level, event, ...fields }) + '\n')
}
