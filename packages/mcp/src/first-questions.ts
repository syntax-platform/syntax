// The first questions about a new course, for every AI: a card where the chat shows one, else one short message. Both
// are made from packages/course/src/first-questions.ts, so an app that is added later needs nothing here.
import type { CallToolResult, Tool } from '@modelcontextprotocol/server'
import { MCP_APP_MIME_TYPE } from '@syntax-platform/course/actions'
import { asksTwice, EXPERIENCE, EXPERIENCES, LENGTH, LENGTHS, lessonsInPart, partsOf, QUESTIONS, USUAL_LENGTH, type FirstQuestions, type Length } from '@syntax-platform/course/first-questions'
import { questionsHtml } from './own.ts'

const either = (words: readonly string[]) => new Intl.ListFormat('en-GB', { type: 'disjunction' }).format(words)
const sentence = (words: string) => words[0]!.toUpperCase() + words.slice(1)

/** The questions as one short message. */
export function inOneMessage({ topic, asks }: FirstQuestions): string {
  return [
    ...(asks.includes('experience') ? [`${QUESTIONS.experience(topic)} ${sentence(either(EXPERIENCES.map(one => EXPERIENCE[one].said)))}?`] : []),
    ...(asks.includes('length') ? [`${QUESTIONS.length} ${sentence(either(LENGTHS.map((one, n) => `${LENGTH[one].name.toLowerCase()} (${LENGTH[one].minutes}${n ? '' : ' minutes'}${one === 'extreme' ? `, ${QUESTIONS.notAdvised}` : ''})`)))}?`] : []),
    'Or say "just start".',
  ].join(' ')
}

/** The key that says the person was asked twice about one of the longest courses. */
export const IS_SURE = 'sure'
const SURE = `"${QUESTIONS.sure} ${QUESTIONS.experimental}"`

/** What to send once the person answered. */
function thenPlan({ asks, experience, length }: FirstQuestions): string {
  const known = [...(experience ? [`"experience": "${experience}"`] : []), ...(length ? [`"length": "${length}"`] : [])]
  return [
    `Then call plan_course with the same subject, topic and learner, request "ready", no lessons yet${known.length ? `, ${known.join(', ')}` : ''}, and what they said:`,
    ...(asks.includes('experience') ? [`- "experience": ${either(EXPERIENCES.map(one => `"${one}" (${EXPERIENCE[one].said})`))}`] : []),
    ...(asks.includes('length') ? [
      `- "length": ${either(LENGTHS.map(one => `"${one}"`))}`,
      `- For ${either(LENGTHS.filter(asksTwice).map(one => `"${one}"`))} also "key": "${IS_SURE}", once they said they are sure. If they did not, ask: ${SURE}`,
    ] : []),
    `If they say "just start", or leave it to you: ${[...(asks.includes('experience') ? ['experience "unsaid"'] : []), ...(asks.includes('length') ? [`length "${USUAL_LENGTH}"`] : [])].join(' and ')}. Do not ask twice.`,
  ].join('\n')
}

const taskSheet = 'For a class, a test or an assignment, ask in the same message for the task sheet, if they have not given it.'

export const askInWords = (questions: FirstQuestions) => [
  'Nothing is planned yet. Ask the person this, as one short message in their language, and wait for their reply:',
  inOneMessage(questions), taskSheet, thenPlan(questions),
].join('\n\n')

const askInCard = (questions: FirstQuestions) => [
  'Nothing is planned yet. The person now sees a card that asks this, so do not repeat it. Say one short line at most, and stop. Their answer comes as their next message, from the card or in their own words.',
  taskSheet.replace('in the same message ', ''), thenPlan(questions),
].join('\n\n')

export const askIfSure = `Nothing is planned yet. If the person has not said they are sure of a course this long, ask them: ${SURE} Then call plan_course again with "key": "${IS_SURE}", or with the shorter length they choose. If they already said it, call it now with that key.`

/** What to plan for the length the person chose. */
export function planForLength(length: Length): string {
  const { name, minutes, parts } = LENGTH[length]
  const more = parts - 1
  return [
    `## How Long\n\nThe person chose ${name}: about ${minutes} minutes, in ${partsOf(parts)}. Syntax refuses a plan of another size.`,
    more ? `Send ${lessonsInPart(length)} for the first part, and name exactly ${more} more in "units", in teaching order. Each is planned after the one before it is written, with ${lessonsInPart(length)} too. Longer means more ideas and more practice, never padding: every part teaches what the others do not, and uses what came before.`
      : `Send ${lessonsInPart(length)} and no "units".`,
  ].join(' ')
}

export const START_COURSE = 'start_course'
export const QUESTIONS_URI = 'ui://syntax/first-questions-1.html'

const startTool = (plan: Tool): Tool => {
  const { subject, topic, experience, length } = plan.inputSchema.properties as Record<string, Record<string, string>>
  return {
    name: START_COURSE,
    title: 'Start Course',
    description: 'Call this first for every new course, before plan_course. It shows the person a card that asks what they know and how long the course should be.',
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
    inputSchema: { type: 'object', properties: { subject: subject!, topic: topic!, experience: experience!, length: length! }, required: ['subject', 'topic'] },
    outputSchema: { type: 'object', properties: { next: { type: 'string', description: 'What to do now.' } } },
    _meta: { ui: { resourceUri: QUESTIONS_URI }, 'ui/resourceUri': QUESTIONS_URI },
  }
}

/** The list of tools, with the one that shows the card where the chat shows cards. A chat draws a card under every call
 *  of its tool, and plan_course is called several times, so the card has a tool of its own. */
export function withStart(shows: boolean, list: { tools: Tool[] }): { tools: Tool[] } {
  const plan = list.tools.find(tool => tool.name === 'plan_course')
  if (!shows || !plan) return list
  return { tools: list.tools.flatMap(tool => (tool === plan ? [startTool(plan), { ...plan, description: `After ${START_COURSE}. ${plan.description}` }] : [tool])) }
}

/** The answer of start_course. Without a card the message says it all. */
export function started(questions: FirstQuestions | undefined, shows: boolean): CallToolResult {
  const next = !questions ? 'The person has said all there is to ask. Call plan_course now, with their experience and length.' : shows ? askInCard(questions) : askInWords(questions)
  return { content: [{ type: 'text', text: next }], structuredContent: { next }, ...(questions ? { _meta: { syntaxQuestions: questions } } : {}) }
}
/** The answer of plan_course when it was called too early. */
export function askFirst(questions: FirstQuestions, shows: boolean): CallToolResult {
  const text = shows ? `Nothing is planned yet. Call ${START_COURSE} now with the same subject and topic: it shows the person two short questions.` : askInWords(questions)
  return { content: [{ type: 'text', text }], structuredContent: { text } }
}

export const questionsResource = { uri: QUESTIONS_URI, name: 'Syntax first questions', description: 'What the person knows, and how long the course should be.', mimeType: MCP_APP_MIME_TYPE }
export const readQuestions = async () => ({
  contents: [{
    uri: QUESTIONS_URI, mimeType: MCP_APP_MIME_TYPE, text: await questionsHtml(),
    // Claude's own typeface comes from here; every other host sends none or a font the device has.
    _meta: { ui: { prefersBorder: false, csp: { resourceDomains: ['https://assets.claude.ai'] } } },
  }],
})
