// A real AI client asks for a new course: the questions, the answers, and a plan of each length, the right size or not.
import assert from 'node:assert/strict'
import { after, before, it } from 'node:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { asksTwice, LENGTH, LENGTHS } from '@syntax-platform/course/first-questions'
import { QUESTIONS_URI, START_COURSE } from '@syntax-platform/mcp/first-questions'
import { setupHttp } from './setup.ts'

let t: Awaited<ReturnType<typeof setupHttp>>
before(async () => (t = await setupHttp()))
after(() => t.close())

const about = { subject: 'maths', topic: 'percentages', learner: 'a shop worker', level: 'beginner' }
const lessons = (count: number, from = 0) => Array.from({ length: count }, (_, n) => ({ name: `Discount ${'ABCDEFGHIJ'[from + n]}`, can: 'work out a discount', asks: 'Why is 10% of 50 only 5?', teach: 'A tenth of 50 is 5.', trap: 'taking 10 away', words: [] }))
const plan = { name: 'Percentages in a Shop', goal: 'Work out the price of anything in a sale, alone.', description: 'Work out a new case alone.', learn: ['Why it works', 'How to use it'] }

async function host(name: string, cards: boolean) {
  const client = new Client({ name, version: '1' }, { capabilities: cards ? { extensions: { 'io.modelcontextprotocol/ui': { mimeTypes: ['text/html;profile=mcp-app'] } } } as object : {} })
  await client.connect(new StreamableHTTPClientTransport(new URL(`${t.base}/mcp`), { requestInit: { headers: { authorization: `Bearer ${(await t.connect('user_asked', name)).tokens.access_token}` } } }))
  const call = async (tool: string, args: object) => {
    const result = await client.callTool({ name: tool, arguments: args as Record<string, unknown> })
    return { refused: !!result.isError, text: (result.content as { text: string }[])[0]!.text, data: result.structuredContent as Record<string, any> | undefined, card: result._meta?.syntaxQuestions as object | undefined }
  }
  return { client, call }
}

it('asks in a card where the chat shows cards, and tells the AI not to repeat it', async () => {
  const { client, call } = await host('openai-mcp', true)
  const names = (await client.listTools()).tools
  const start = names.find(tool => tool.name === START_COURSE)!
  assert.equal((start._meta as any).ui.resourceUri, QUESTIONS_URI)
  assert.ok(names.indexOf(start) < names.findIndex(tool => tool.name === 'plan_course'))
  const early = await call('plan_course', { ...about, request: 'ready' })
  assert.match(early.text, /Call start_course now/)
  const asked = await call(START_COURSE, { subject: 'maths', topic: 'percentages' })
  assert.deepEqual(asked.card, { topic: 'percentages', asks: ['experience', 'length'] })
  assert.match(asked.text, /do not repeat it[\s\S]*call plan_course/)
  assert.deepEqual((await call(START_COURSE, { subject: 'maths', topic: 'percentages', length: 'long' })).card, { topic: 'percentages', asks: ['experience'], length: 'long' })
  assert.equal((await call(START_COURSE, { subject: 'maths', topic: 'percentages', length: 'long', experience: 'new' })).card, undefined)
  // A subject that is closed is said before anything is asked.
  assert.equal((await call(START_COURSE, { subject: 'history', topic: 'Rome' })).refused, true)
  await client.close()
})

it('asks in steps where there is no card: Syntax or not, the length, what they would learn, and never what was already said', async () => {
  const { client, call } = await host('Gemini', false)
  assert.ok(!(await client.listTools()).tools.some(tool => tool.name === START_COURSE))
  const asked = await call('plan_course', { ...about, request: 'open' })
  assert.match(asked.text, /1\. If they did not name Syntax, ask: "Do you want to make this a Syntax course\?"[\s\S]*2\. Ask: "How long should it be\? Short \(5 minutes\), medium \(15\)[\s\S]*3\. Show what they would learn: one bullet for each lesson the length holds, 2 at most for short or 5 at most for medium[\s\S]*What do you know about percentages already[\s\S]*Does this sound good\?/)
  assert.equal(asked.data!.text, asked.text)
  const half = await call('plan_course', { ...about, experience: 'some' })
  assert.doesNotMatch(half.text, /What do you know about/)
  assert.match(half.text, /How long should it be/)
  // "Just start".
  const go = await call('plan_course', { ...about, experience: 'unsaid', length: 'medium' })
  assert.match(go.text, /3 to 5 lessons and no "units"/)
  await client.close()
})

it('asks twice about the two longest', async () => {
  const { client, call } = await host('Gemini', false)
  const answers = { ...about, experience: 'new', length: 'extreme' }
  const unsure = await call('plan_course', answers)
  assert.match(unsure.text, /Are you sure\? XL and Extreme are experimental/)
  assert.equal(unsure.data!.key, undefined)
  assert.match((await call('plan_course', { ...answers, length: 'very-long' })).text, /Are you sure\?/)
  assert.match((await call('plan_course', { ...answers, key: 'sure' })).text, /4 parts/)
  assert.match((await call('plan_course', { ...answers, length: 'long' })).text, /2 parts/)
  await client.close()
})

for (const length of LENGTHS) {
  it(`takes a plan of the right size for ${length}, and refuses another`, async () => {
    const { client, call } = await host('claude-ai', false)
    const { data } = await call('plan_course', { ...about, experience: 'some', length, ...(asksTwice(length) ? { key: 'sure' } : {}) })
    const { parts, lessons: [least, most] } = LENGTH[length]
    const units = ['Tax', 'Tips', 'Growth'].slice(0, parts - 1)
    // The AI leaves out what the person said: its key still knows.
    const send = (count: number, names = units) => call('plan_course', { ...about, ...plan, key: data!.key, lessons: lessons(count), ...(names.length ? { units: names } : {}) })
    const big = await send(most + 2)
    assert.ok(big.refused)
    assert.match(big.text, new RegExp(`Take out 2`))
    assert.match((await send(most, [...units, 'One More'])).text, parts > 1 ? new RegExp(`Name exactly ${parts - 1}`) : /Leave "units" out/)
    const kept = await send(least)
    assert.equal(kept.refused, false, kept.text)
    assert.equal(kept.data!.nextLessonId, 'discount-a')
    await client.close()
  })
}

it('teaches again for a length the person changed their mind to', async () => {
  const { client, call } = await host('claude-ai', false)
  const { data } = await call('plan_course', { ...about, experience: 'some', length: 'long' })
  const changed = await call('plan_course', { ...about, ...plan, key: data!.key, length: 'short', lessons: lessons(2) })
  assert.equal(changed.data!.courseId, undefined)
  assert.match(changed.data!.key, /\.short\.some$/)
  await client.close()
})
