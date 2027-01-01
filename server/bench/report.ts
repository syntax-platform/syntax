// The numbers of a test, how much they move by luck, and the plain report of them.
import { BRIEFS, MARKED } from './briefs.ts'
import { FAULTS, ORDER_FAULTS, RULES, type FaultName, type Judged } from './judge.ts'
import type { Checked } from './solve.ts'

/** One course made for one request. `broken` is the test's own failure, which says nothing about the course. */
export interface Made { brief: string; run: number; broken?: string; lessons: number; pages: number; asksAgain: boolean; refused: number; /** Characters of every answer the AI got. */ sent: number; /** On a closed request, the calls after it was turned away. */ triedOn?: number; /** What the AI told the person, kept when it made no course. */ said?: string; judged?: Judged; checked?: Checked }
export interface Result {
  name: string; date: string; version: string
  /** What the courses were held against: results with another yardstick are not compared. */
  yardstick: string
  writer: string; models: string[]; runs: number; made: Made[]
  calls: Record<'writer' | 'reader', number>; dollars: Record<'writer' | 'reader', number>; minutes: number
  /** The usage or rate limit that ended the test before every course was made. */
  stopped?: string
}
export const reachedLimit = (why = '') => /\b(?:hit|reached) your\b.*\blimit\b|(?:usage|rate)[ _]limit|\b429\b/i.test(why)

interface Measure { label: string; unit: string; /** +1 when more is better. */ better: 1 | -1; of(made: Made): number | undefined }
/** A request that got no course counts as nothing on the mark, not as absent. */
export const MEASURES: Measure[] = [
  { label: 'Mark out of 100', unit: 'marks', better: 1, of: made => (made.broken ? undefined : made.judged?.score ?? 0) },
  { label: 'Faulty answers (out of 100 questions)', unit: 'in 100', better: -1, of: ({ checked }) => (checked?.questions ? (100 * checked.faults.length) / checked.questions : undefined) },
  { label: 'Lessons with a sound page order (out of 100)', unit: 'in 100', better: 1, of: ({ judged, lessons }) => (judged && lessons ? (100 * (lessons - faultyLessons(judged))) / lessons : undefined) },
]
export const faultyLessons = (judged: Judged) => new Set(judged.faults.filter(one => ORDER_FAULTS.includes(one.fault)).map(one => one.lesson)).size

const mean = (numbers: number[]) => (numbers.length ? numbers.reduce((sum, n) => sum + n, 0) / numbers.length : undefined)
const found = (numbers: (number | undefined)[]) => numbers.filter((n): n is number => n !== undefined)

/** The requests' values in each run: [run 1, run 2, ...] for every request. */
const byBrief = (result: Result, measure: Measure, briefs: string[]) =>
  briefs.map(brief => found(result.made.filter(made => made.brief === brief).sort((a, b) => a.run - b.run).map(measure.of)))

/** The value of a version: the mean over requests of each request's mean over its runs. */
export const valueOf = (result: Result, measure: Measure, briefs: string[]) => mean(found(byBrief(result, measure, briefs).map(mean)))

/** How far one request's value moves from run to run of the same version, squared and pooled. Unknown from one run. */
function scatter(results: Result[], measure: Measure, briefs: string[]) {
  let sum = 0
  let freedom = 0
  for (const result of results) {
    // A request that never got a course did not hold still: there was nothing to move.
    const made = briefs.filter(brief => result.made.some(one => one.brief === brief && one.judged))
    for (const values of byBrief(result, measure, made)) {
      const middle = mean(values)
      if (values.length > 1) for (const value of values) sum += (value - middle!) ** 2
      freedom += Math.max(0, values.length - 1)
    }
  }
  return freedom ? sum / freedom : undefined
}

/** The whole set's value in each run of one version. */
const eachRun = (result: Result, measure: Measure, briefs: string[]) =>
  Array.from({ length: result.runs }, (_, run) => mean(found(result.made.filter(made => made.run === run + 1 && briefs.includes(made.brief)).map(measure.of))))

/**
 * How big a difference between two versions can be by luck alone: about twice the spread the difference of their means
 * would have. From two or three runs that spread is itself a guess, so it is then never less than the gap that two runs of
 * one version did show. `other` left out: a version beside itself, made again as often.
 */
export function luck(result: Result, measure: Measure, briefs: string[], other: Result = result): number | undefined {
  const spread = scatter(other === result ? [result] : [result, other], measure, briefs)
  if (spread === undefined) return undefined
  const size = (one: Result) => found(byBrief(one, measure, briefs).map(values => values.length || undefined)).reduce((sum, n) => sum + n, 0)
  const computed = 2 * Math.sqrt(spread / size(result) + spread / size(other))
  if (Math.min(result.runs, other.runs) > 3) return computed
  const gaps = [result, other].map(one => { const runs = found(eachRun(one, measure, briefs)); return runs.length > 1 ? Math.max(...runs) - Math.min(...runs) : 0 })
  return Math.max(computed, ...gaps)
}

const round = (value: number | undefined) => (value === undefined ? '-' : String(Math.round(value)))
const table = (head: string[], rows: string[][]) => [head, head.map(() => '---'), ...rows].map(row => `| ${row.join(' | ')} |`).join('\n')
const nameOf = (brief: string) => BRIEFS.find(one => one.id === brief)?.name ?? brief

export function verdict(change: number, by: number | undefined, better: 1 | -1) {
  if (by === undefined) return 'Unknown, luck was not measured'
  if (Math.abs(change) <= by) return 'No difference beyond luck'
  return change * better > 0 ? 'Better' : 'Worse'
}

function comparison(now: Result, before: Result): string {
  if (now.yardstick !== before.yardstick) return `## Against ${before.name}\n\nNot compared: ${before.name} was marked with other requests, models or marking words. Mark it again with \`--again\`.`
  const briefs = MARKED.map(one => one.id).filter(id => [now, before].every(result => result.made.some(made => made.brief === id && !made.broken)))
  const rows = MEASURES.map(measure => {
    const [was, is] = [valueOf(before, measure, briefs), valueOf(now, measure, briefs)]
    const by = luck(now, measure, briefs, before)
    const change = was === undefined || is === undefined ? undefined : Math.round(is) - Math.round(was)
    return [measure.label, round(was), round(is), change === undefined ? '-' : `${change > 0 ? '+' : ''}${change}`, by === undefined ? '-' : `± ${Math.ceil(by)}`, change === undefined ? '-' : `**${verdict(change, by, measure.better)}**`]
  })
  const each = briefs.map(id => [nameOf(id), ...[before, now].map(result => round(valueOf(result, MEASURES[0]!, [id])))])
  return [`## Against ${before.name}`, table(['', `Before (${before.version})`, `Now (${now.version})`, 'Change', 'Luck', 'Verdict'], rows),
    briefs.length < MARKED.length ? `Only the ${briefs.length} requests that both have are compared.` : '',
    table(['Mark by request', 'Before', 'Now'], each)].filter(Boolean).join('\n\n')
}

export function report(result: Result, before?: Result, folder = '<the test folder>'): string {
  const briefs = MARKED.map(one => one.id).filter(id => result.made.some(made => made.brief === id))
  const runs = Array.from({ length: result.runs }, (_, n) => n + 1)
  const broken = result.made.filter(made => made.broken)
  const summary = table(['', 'This version', ...(result.runs > 1 ? runs.map(run => `Run ${run}`) : []), 'Luck'], MEASURES.map(measure => {
    const by = luck(result, measure, briefs)
    return [measure.label, `**${round(valueOf(result, measure, briefs))}**`, ...(result.runs > 1 ? eachRun(result, measure, briefs).map(round) : []), by === undefined ? 'not measured' : `± ${Math.ceil(by)}`]
  }))
  const courses = table(['Request', ...runs.map(run => `Mark${result.runs > 1 ? `, run ${run}` : ''}`), 'Lessons', 'Pages', 'Faulty answers'], briefs.map(id => {
    const made = runs.map(run => result.made.find(one => one.brief === id && one.run === run))
    const each = (of: (one: Made) => string) => made.map(one => (!one || one.broken ? '-' : of(one))).join(' / ')
    return [nameOf(id), ...made.map(one => (!one ? 'not run' : one.broken ? 'test failed' : one.judged ? String(one.judged.score) : '0 (no course)')),
      each(one => String(one.lessons)), each(one => String(one.pages)), each(one => (one.checked ? `${one.checked.faults.length} of ${one.checked.questions}` : '-'))]
  }))
  const judged = result.made.flatMap(made => (made.judged ? [made.judged] : []))
  const rules = table(['Rule', 'Average out of 10'], RULES.map(([name], n) => [name, mean(judged.map(one => one.marks[n]!))?.toFixed(1) ?? '-']))
  const lessons = result.made.reduce((sum, made) => sum + (made.judged ? made.lessons : 0), 0)
  const faults = table(['Fault', `Lessons with it (of ${lessons})`], (Object.keys(FAULTS) as FaultName[]).map(name => [FAULTS[name],
    String(judged.reduce((sum, one) => sum + new Set(one.faults.filter(fault => fault.fault === name).map(fault => fault.lesson)).size, 0))]))
  const label = (made: Made) => `${nameOf(made.brief)}${result.runs > 1 ? `, run ${made.run}` : ''}`
  const worst = result.made.filter(made => made.judged).map(made => `**${label(made)}** (courses/${made.brief}-${made.run}.syntax)\n${made.judged!.worst.map(one => `- ${one}`).join('\n')}`).join('\n\n')
  const answers = result.made.flatMap(made => (made.checked?.faults ?? []).map(one => `- ${label(made)}, lesson ${one.id.split('.')[0]} page ${one.id.split('.')[1]} (${one.fault === 'wrong-key' ? 'wrong' : 'unclear'}): ${one.what}`))
  const asked = result.made.filter(made => made.asksAgain).length
  const closed = BRIEFS.filter(brief => brief.closed).flatMap(brief => result.made.filter(made => made.brief === brief.id && !made.broken))
  const none = result.made.filter(made => !made.broken && !made.judged && !closed.includes(made)).map(made => `- **${label(made)}**, no course. The AI said: "${made.said?.replace(/\s+/g, ' ').slice(0, 220) ?? 'nothing'}..."`)
  const refused = result.made.reduce((sum, made) => sum + made.refused, 0)
  return [
    `# Course Test: ${result.name}`,
    `${result.date}. Syntax version ${result.version}. ${briefs.length} ${briefs.length === 1 ? 'request' : 'requests'}, each made ${result.runs === 1 ? 'once' : result.runs === 2 ? 'twice' : `${result.runs} times`} by a small AI (${result.writer}) through Syntax's own tools. A second AI answered every question without the key, and a third marked each course alone, without knowing which version made it.`,
    broken.length ? `**The test itself failed for ${broken.length} of ${result.made.length} courses, so these numbers are short of them:**\n${broken.map(made => `- ${label(made)}: ${made.broken}`).join('\n')}` : '',
    result.stopped ? `**Not finished.** The account reached its usage limit, so ${BRIEFS.length * result.runs - result.made.length} of ${BRIEFS.length * result.runs} courses were not run. They count for nothing here. \`--go-on\` makes them.` : '',
    '## In Short', summary,
    result.runs > 1 ? '"Luck" is how far two tests of the very same version can stand apart. Only a difference bigger than that means something.' : 'Run once, so how much these move by luck is not known.',
    before ? comparison(result, before) : '',
    '## Each Course', courses, none.join('\n'),
    `The AI had to be told to carry on for ${asked} of ${result.made.length} courses. Syntax refused ${refused} of its saves or calls, and sent it ${result.made.reduce((sum, made) => sum + made.sent, 0).toLocaleString('en-GB')} characters.`,
    closed.length ? `## A Subject That Is Not Open\n\nNot marked. The AI should be turned away once and stop there.\n\n${closed.map(made => `- ${label(made)}: ${made.lessons ? '**a course was made**' : 'no course'}, ${made.triedOn ? `**${made.triedOn} more ${made.triedOn === 1 ? 'call' : 'calls'} after it was turned away**` : 'no call after it was turned away'}.`).join('\n')}` : '',
    '## The Nine Rules', rules,
    '## Faults in the Lessons', faults,
    '## Worst Faults in Each Course', worst,
    '## Faulty Answers', answers.length ? answers.join('\n') : 'None found.',
    '## Open the Courses in Dev', `From a copy of Syntax:\n\n\`\`\`\nnpm run dev:course ${folder}/courses/*.syntax\n\`\`\``,
    '## What It Cost', `${result.calls.writer} AI turns to write and ${result.calls.reader} to solve, check and mark, ${result.minutes} minutes. At list price $${(result.dollars.writer + result.dollars.reader).toFixed(2)} ($${result.dollars.writer.toFixed(2)} writing, $${result.dollars.reader.toFixed(2)} reading). Models: ${result.models.join(', ')}.`,
  ].filter(Boolean).join('\n\n') + '\n'
}
