// Reads the problems people reported.
//   npm run reports                    the newest, from Beta and Stable
//   npm run reports -- <id>            one whole report, and what the server wrote down for each of its requests
//   npm run reports -- --local [id]    the ones sent to `npm run dev` (it needs SYNTAX_REPORT_READ_KEY, as the server does)
// The read key is asked of Railway each time, with your own sign-in there, and never written down or shown.
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

const PROJECT = 'ebb160a6-8f56-4c58-b3a7-076bac7f2e05'
const SERVICE = 'syntax-server'
const PLACES = {
  beta: { server: 'https://api-beta.syntax1.one', environment: 'beta' },
  stable: { server: 'https://api.syntax1.one', environment: 'production' },
  local: { server: process.env.SYNTAX_SERVER_URL ?? 'http://localhost:8787' },
}

const railway = (...args) => execFileSync('railway', [...args, '-p', PROJECT, '-s', SERVICE], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26 })

function keyFor({ environment }) {
  if (!environment) return process.env.SYNTAX_REPORT_READ_KEY
  try {
    return JSON.parse(railway('variable', 'list', '-e', environment, '--json')).SYNTAX_REPORT_READ_KEY
  } catch {
    throw new Error('Railway did not answer. Run `railway login`, then try again.')
  }
}

async function read(name) {
  const place = PLACES[name]
  const key = keyFor(place)
  if (!key) return { name, say: 'reading is not set up here (no SYNTAX_REPORT_READ_KEY)' }
  const answer = await fetch(`${place.server}/api/reports`, { headers: { Authorization: `Bearer ${key}` }, redirect: 'error' }).catch(error => error)
  if (answer instanceof Error) return { name, say: `no answer (${answer.cause?.code ?? answer.message})` }
  const body = answer.ok ? await answer.json() : null
  if (!Array.isArray(body?.reports)) return { name, say: `this server does not have reports yet (${answer.status})` }
  return { name, reports: joined(body.reports) }
}

/** Words come as a report of their own that names the first. Read together; without the first, they stand alone. */
export function joined(reports) {
  const wordsFor = id => reports.filter(report => report.about === id).sort((a, b) => a.received - b.received).map(report => report.note)
  return reports.filter(report => !reports.some(first => first.id === report.about))
    .map(report => ({ ...report, note: [report.note, ...wordsFor(report.id)].filter(Boolean).join('\n') }))
}

export const oneLine = report => `${report.id}  ${new Date(report.received).toISOString().slice(0, 16).replace('T', ' ')}  ${report.channel}  ${report.route}  ${report.note.replace(/\s+/g, ' ').slice(0, 80) || '(no words)'}`

export function whole(report, serverLines = []) {
  const lines = report.lines.map(line => ({ time: line.time, words: `${line.level.padEnd(5)} ${line.event}  ${line.route}  ${JSON.stringify(line.data ?? {})}` }))
  const server = serverLines.map(({ time, level, event, requestId, ...rest }) => ({ time, words: `${level.padEnd(5)}   server: ${event}  ${JSON.stringify({ requestId, ...rest })}` }))
  return [
    report.note || '(no words)', '', `${report.channel} ${report.build}  ${report.route}  ${report.screen}`, report.browser, `Sent ${new Date(report.received).toISOString()}`, '',
    ...[...lines, ...server].sort((a, b) => (a.time < b.time ? -1 : 1)).map(({ time, words }) => `${time.slice(11, 23)} ${words}`),
  ].join('\n')
}

/** The server's own lines for the requests a report names. */
function serverLines(report, { environment }) {
  const ids = [...new Set(report.lines.map(line => line.data?.requestId).filter(Boolean))].slice(-20)
  if (!environment || !ids.length) return []
  try {
    return railway('logs', '-e', environment, '--json', '-n', '500', '-f', ids.map(id => `@requestId:${id}`).join(' OR ')).split('\n').filter(Boolean)
      .map(line => { const { timestamp, message, ...rest } = JSON.parse(line); return { time: timestamp, event: message, ...rest } })
  } catch {
    console.error('(Railway gave no server log for this report.)')
    return []
  }
}

async function main(args) {
  const local = args.includes('--local')
  const id = args.find(arg => !arg.startsWith('-'))
  for (const found of await Promise.all((local ? ['local'] : ['beta', 'stable']).map(read))) {
    if (found.say) { console.error(`${found.name}: ${found.say}`); continue }
    if (!id) { console.log(`${found.name}: ${found.reports.length} report${found.reports.length === 1 ? '' : 's'}`); for (const report of found.reports) console.log('  ' + oneLine(report)); continue }
    const report = found.reports.find(item => item.id === id || item.id.startsWith(id))
    if (report) return console.log(whole(report, serverLines(report, PLACES[found.name])))
  }
  if (id) throw new Error(`No report starts with ${id}.`)
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2)).catch(error => { console.error(error.message); process.exitCode = 1 })
