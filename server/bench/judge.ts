// One strong reader marks a course against the nine rules of the Core, and names each page-order fault. It sees one
// course alone and is never told which version of Syntax made it, or which AI.
// The rules are written out here, not read from the MCP's own guidance: a yardstick must not move with what it measures.
import type { CourseDoc } from '@syntax-platform/course'
import { asText } from './measure.ts'
import { isRecord, readAs } from './read.ts'

export const JUDGE = 'opus'

export const RULES = [
  ['Try Before Told', 'The learner tries before being told. Two or three small tries, one thing changed each time, then one short page that names what they found.'],
  ['Explains The Cause', 'Says what does what to which, joined with because, so, until or but. Never retells the sum just done.'],
  ['About This Page', 'Uses this page\'s numbers, lines and picture. No sentence that would fit in any textbook.'],
  ['Thing Then Name', 'The thing first, then its name, in bold, in the line that says what it means.'],
  ['Picture Is The Question', 'What has to be seen is drawn and moved by the learner. A picture is never only described in words.'],
  ['Wrong Answers Get Their Reason', 'A wrong answer gets what that answer would cause, and the one link it broke. Never only "try again", never only a question.'],
  ['Short Plain Lines', 'Short lines, one idea each, said to one person. No praise, no warm-up, no summary, no moral at the end.'],
  ['Plain Titles', 'Titles say what you learn, in plain words.'],
  ['Each Page Harder', 'No two pages ask the same thing. Each is harder in one way, and the last joins the whole lesson in a new case where the usual mistake is tempting.'],
] as const

/** The faults in the order of pages, then the other two seen in trials. */
export const FAULTS = {
  same: 'The same question twice (new numbers alone are still the same question)',
  'second-idea': 'A second new idea slips into a lesson',
  'weak-last': 'The last page is not the hardest',
  untaught: 'A page needs something never taught',
  'told-early': 'Told too early, or the telling page answers the next one',
  'gives-away': 'A question or picture gives its own answer away',
  'false-words': 'A sentence or reply that is false',
} as const
export type FaultName = keyof typeof FAULTS
export const ORDER_FAULTS: readonly FaultName[] = ['same', 'second-idea', 'weak-last', 'untaught', 'told-early']

export interface Judged { marks: number[]; score: number; faults: { lesson: number; fault: FaultName; what: string }[]; worst: string[] }
type Said = Omit<Judged, 'score'>

const fits = (value: unknown): value is Said => isRecord(value) && Array.isArray(value.marks) && value.marks.length === RULES.length
  && value.marks.every(mark => typeof mark === 'number' && mark >= 1 && mark <= 10) && Array.isArray(value.worst) && Array.isArray(value.faults)
  && value.faults.every(one => isRecord(one) && typeof one.lesson === 'number' && typeof one.fault === 'string' && one.fault in FAULTS)

export const promptFor = (asked: string, learner: string) => `You judge an interactive course. The learner is ${learner}, and asked: "${asked}"
Each page is shown alone on a phone. "text" pages are read, the others are answered, and a wrong answer shows its reply.

Mark each of these nine rules from 1 to 10, over the whole course. 10 is kept everywhere, as in the best course you know; 7 kept with clear slips; 5 broken as often as kept; 3 mostly broken; 1 never kept. Be strict and use the whole scale. A course that leaves out much of what was asked cannot score above 5 on any rule.
${RULES.map(([name, means], n) => `${n + 1}. ${name}: ${means}`).join('\n')}

Then go through every lesson, page by page, and list each fault you find, once for each lesson it is in:
${Object.entries(FAULTS).map(([name, means]) => `- "${name}": ${means}`).join('\n')}
The first lesson of a course may open by saying what the subject is; that is not a fault. A lesson of a single coding workspace page has no page order to fault.

Answer with JSON only: {"marks": [nine numbers in the order above], "faults": [{"lesson": 1, "fault": "same", "what": "one sentence that quotes the page"}], "worst": ["the three worst faults of the course, each one plain sentence naming lesson and page"]}

THE COURSE
`

export async function judge(course: CourseDoc, asked: string, learner: string) {
  const { found, asked: calls } = await readAs(JUDGE, promptFor(asked, learner) + asText(course), fits)
  const score = Math.round((10 * found.marks.reduce((sum, mark) => sum + mark, 0)) / found.marks.length)
  return { judged: { ...found, score } satisfies Judged, asked: calls }
}
