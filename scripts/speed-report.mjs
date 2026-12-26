#!/usr/bin/env node
// Turns what `measure.mjs --json --against` printed into the comment on a pull request, and says whether it got clearly slower:
//   node scripts/speed-report.mjs load.json movements.json ... --out report.md
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'

/** What a person notices, and how much worse counts: that many times the number before, and at least that much more. */
const WATCHED = {
  'KB before the page': { says: 'Download before the page', unit: 'KB', times: 1.03, more: 12 },
  'KB in all': { says: 'Download in all', unit: 'KB', times: 1.03, more: 12 },
  'page there': { says: 'Page there', unit: 'ms', times: 1.4, more: 200 },
  there: { says: 'New page there', unit: 'ms', times: 1.5, more: 60 },
  blocked: { says: 'Too busy to answer', unit: 'ms', times: 1.5, more: 100 },
  busy: { says: 'Work done', unit: 'ms', times: 1.5, more: 100 },
  clearing: { says: 'Of that, clearing memory', unit: 'ms', times: 1.5, more: 100 },
  'MB left to clear': { says: 'Memory left to clear', unit: 'MB', times: 1.5, more: 5 },
  'missed in 100': { says: 'Frames missed in 100', unit: '', times: 1.5, more: 12 },
}

const middle = list => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)]

/** Worse only when every run of the change is worse than every run of main, and by more than the allowance. One slow run is the computer. */
function compare(name, was, is) {
  const [head, tail] = name.split(': ')
  const rule = WATCHED[tail]
  if (!rule) return null
  const clear = (more, less) => Math.min(...more) > Math.max(...less) && middle(more) >= middle(less) * rule.times && middle(more) - middle(less) >= rule.more
  return { head, rule, before: middle(was), now: middle(is), verdict: clear(is, was) ? 'slower' : clear(was, is) ? 'faster' : 'same' }
}

export function judge(parts) {
  return parts.flatMap(({ runs }) => Object.keys(runs.now[0])
    .filter(name => [...runs.now, ...runs.before].every(run => run[name] !== undefined))
    .map(name => compare(name, runs.before.map(run => run[name]), runs.now.map(run => run[name])))
    .filter(Boolean))
}

/** What only one of the builds could do every time. */
export function alone(parts) {
  const heads = parts.flatMap(({ runs }) => {
    const all = [...runs.now, ...runs.before]
    return all.flatMap(Object.keys).filter(name => all.some(run => run[name] === undefined)).map(name => name.split(': ')[0])
  })
  return [...new Set(heads)]
}

const row = ({ head, rule, before, now, verdict }) => {
  const number = value => `${/^[KM]B$/.test(rule.unit) ? value.toFixed(1) : Math.round(value)}${rule.unit && ` ${rule.unit}`}`
  return `| ${head} | ${rule.says} | ${number(before)} | ${number(now)} | ${verdict === 'same' ? '' : `**${verdict}**`} |`
}
const table = rows => ['| | | main | this change | |', '|---|---|--:|--:|---|', ...rows.map(row)].join('\n')

export function report(rows, runs, missing = []) {
  const slower = rows.filter(({ verdict }) => verdict === 'slower')
  const faster = rows.filter(({ verdict }) => verdict === 'faster')
  const sizes = rows.filter(({ rule }) => rule.unit === 'KB')
  const clear = [...slower, ...faster, ...sizes.filter(({ verdict }) => verdict === 'same')]
  return `### Speed

${slower.length ? `**Clearly slower than main in ${slower.length} ${slower.length === 1 ? 'place' : 'places'}.**` : faster.length ? 'Faster than main, and nowhere clearly slower.' : 'No clear change from main.'}

${table(clear)}

<details><summary>Every number</summary>

${table(rows)}

</details>
${missing.length ? `\nNot compared, because one of the builds could not do it every time: ${missing.join(', ')}.\n` : ''}
On a phone's screen (414x714) with the processor slowed 6 times. Both builds took turns on one computer, ${runs} runs each, and the middle one is shown. A number counts as slower only when every run was, by more than chance explains.
To find the cause: \`.claude/skills/make-it-faster/SKILL.md\`.
`
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { out: { type: 'string' } } })
  const parts = positionals.map(file => JSON.parse(readFileSync(file, 'utf8')))
  const rows = judge(parts)
  if (!rows.length) throw new Error('Nothing was measured on both builds, so there is nothing to compare.')
  const text = report(rows, Math.min(...parts.map(({ runs }) => runs.now.length)), alone(parts))
  if (values.out) writeFileSync(values.out, text)
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `slower=${rows.some(({ verdict }) => verdict === 'slower')}\n`)
  console.log(text)
}
