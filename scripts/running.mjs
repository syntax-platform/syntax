#!/usr/bin/env node
// What's Running: shows every part of Syntax and changes it. docs/running/whats-running.md explains it.
//   npm run running                       what runs, where, and what it costs
//   npm run running -- app beta           what would change for one part
//   npm run running -- to quiet           what would change for all of it
//   npm run running -- to quiet --go      does it
import { execFile } from 'node:child_process'
import { appendFileSync, mkdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { github } from './running/github.mjs'
import { PARTS, STATES } from './running/parts.mjs'
import { endsOn, railwayOf } from './running/railway.mjs'
import { go, planTo, readAll } from './running/runner.mjs'
import { web } from './running/web.mjs'

/** A workflow has a key for Railway when it was given one. A terminal uses whoever is signed in to the `railway` tool. */
async function ask(query, variables) {
  let answer
  if (process.env.RAILWAY_API_TOKEN) {
    const response = await fetch('https://backboard.railway.com/graphql/v2', {
      method: 'POST', signal: AbortSignal.timeout(30_000), body: JSON.stringify({ query, variables }),
      headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.RAILWAY_API_TOKEN}` },
    })
    answer = await response.json()
  } else if (process.env.GITHUB_ACTIONS) throw new Error('this workflow has no key for Railway')
  else {
    answer = await new Promise((resolve, reject) => execFile('railway', ['api', query, '--variables', JSON.stringify(variables), '--compact', '--allow-errors'], { maxBuffer: 1e7, timeout: 60_000 }, (error, out, said) => {
      try { resolve(JSON.parse(out)) } catch { reject(new Error(error?.code === 'ENOENT' ? 'the railway tool is not on this computer' : `Railway did not answer. Is \`railway login\` done? It said: ${said.trim().split('\n').pop() || (error?.killed ? 'nothing for a minute' : error?.message.split('\n').pop()) || out.slice(0, 200)}`)) }
    }))
  }
  if (answer.errors?.length) throw new Error(`Railway said: ${answer.errors[0].message}`)
  return answer.data
}

const live = { railway: railwayOf(ask), github, web }
const dollars = value => (value < 0.005 ? '' : `$${value.toFixed(2)}`)
const capital = text => text[0].toUpperCase() + text.slice(1)

async function show() {
  const [now, money] = await Promise.all([readAll(PARTS, live), live.railway.money().catch(error => ({ problem: error.message }))])
  const costs = id => { const [environment, ...services] = PARTS[id].usage ?? []; return services.reduce((sum, one) => sum + (money.perDay?.[`${environment}/${one}`] ?? 0), 0) }
  const rows = Object.entries(PARTS).map(([id, part]) => [id, now[id].problem ? `cannot see: ${now[id].problem}` : capital(part.states[now[id].state]), part.address?.replace('https://', '') ?? '', dollars(costs(id)), part.what])
  table([['Part', 'Now', 'Address', 'Last 24 h', 'What it is'], ...rows])
  const all = Object.values(money.perDay ?? {}).reduce((sum, one) => sum + one, 0), ends = money.problem ? null : endsOn(money, all)
  const same = Object.entries(STATES).filter(([, { parts }]) => Object.entries(parts).every(([id, state]) => now[id].state === state)).map(([name]) => name)
  say('')
  say(money.problem ? `What it costs cannot be seen: ${money.problem}.` : `All of it cost ${dollars(all)} in the last 24 hours, about $${(all * 30).toFixed(2)} a month.${ends ? ` $${money.credit.toFixed(2)} of the trial is left. At this rate everything stops on ${ends.toLocaleDateString('en-CA', { month: 'long', day: 'numeric', timeZone: 'America/Toronto' })}, unless a plan is chosen.` : ''}`)
  say(same.length ? `This is the state "${same[0]}".` : `This is none of the states ${Object.keys(STATES).join(', ')}. To see what "beta" would change: npm run running -- to beta`)
}

const summary = process.env.GITHUB_STEP_SUMMARY
function say(line) { console.log(line); if (summary) appendFileSync(summary, `${line}\n\n`) }
function table(rows) {
  if (summary) appendFileSync(summary, rows.map((row, n) => `| ${row.join(' | ')} |\n${n ? '' : `|${' --- |'.repeat(row.length)}\n`}`).join('') + '\n')
  const wide = rows[0].map((_, n) => Math.max(...rows.map(row => row[n].length)))
  for (const row of rows) console.log(row.map((cell, n) => cell.padEnd(wide[n])).join('  ').trimEnd())
}
/** What was done and how it is undone: in the workflow's own page there, in a file here. */
function note(line) {
  say(line)
  if (process.env.GITHUB_ACTIONS) return
  mkdirSync(join(homedir(), '.syntax'), { recursive: true })
  appendFileSync(join(homedir(), '.syntax', 'running.log'), `${new Date().toISOString()} ${line}\n`)
}

async function main() {
  const all = process.argv.slice(2).flatMap(words => words.split(' ')).filter(Boolean), does = all.includes('--go'), words = all.filter(word => word !== '--go')
  if (!words.length || words[0] === 'show') return show()
  if (words.length !== 2) throw new Error('Say a part and its state (npm run running -- app beta), or: to and a state (npm run running -- to quiet).')
  const [part, state] = words
  if (part === 'to' && !STATES[state]) throw new Error(`There is no state called ${state}. There are: ${Object.keys(STATES).join(', ')}.`)
  const steps = planTo(PARTS, await readAll(PARTS, live), part === 'to' ? STATES[state].parts : { [part]: state })
  if (!steps.length) return say('It is already so. Nothing to change.')
  const told = ({ id, from, to }) => `${id}: from "${PARTS[id].states[from]}" to "${PARTS[id].states[to]}"`
  if (!does) {
    say('This would change, in this order:')
    steps.forEach((step, n) => say(`  ${n + 1}. ${told(step)}`))
    return say(`Nothing is changed yet. To do it: npm run running -- ${words.join(' ')} --go`)
  }
  const done = await go(PARTS, live, steps, { say: ({ doing, done }) => (doing ? say(`Changing ${told(doing)} ...`) : note(`Done: ${told(done)}. To undo it: npm run running -- ${done.id} ${done.from} --go`)) })
  if (!done.ok) { note(done.problem); process.exitCode = 1 }
}

main().catch(error => { console.error(process.env.GITHUB_ACTIONS ? `::error::${error.message}` : error.message); process.exitCode = 1 })
