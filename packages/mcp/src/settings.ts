// Which Syntax this MCP speaks to when it runs by itself. Beta's website and Stable's share one course server and one
// account, so both channels speak to it and only the website their links open differs. SYNTAX_SERVER points it anywhere
// else, such as a course server on this computer. api-beta.syntax1.one is for trying server changes: no website shows
// the courses made there.
import { CHANNEL } from './own.ts'
import type { Remote } from './remote.ts'

const SERVER = 'https://api.syntax1.one'
const SITES = { beta: 'https://beta.syntax1.one', stable: 'https://app.syntax1.one' }

export function settings(env: NodeJS.ProcessEnv = process.env): Remote & { port: number } {
  const server = (env.SYNTAX_SERVER || SERVER).replace(/\/+$/, '')
  const site = (env.SYNTAX_SITE || (server === SERVER ? SITES[CHANNEL] : server)).replace(/\/+$/, '')
  return { server, site, port: Number(env.PORT || 8790) }
}

/** One line of JSON on stderr for each thing worth knowing. */
export function log(level: string, event: string, fields: Record<string, unknown>): void {
  process.stderr.write(JSON.stringify({ time: new Date().toISOString(), level, event, ...fields }) + '\n')
}
