// A pretend chat host for /dev/ai-window: it sends the card what Claude or ChatGPT would send, in the same order.
import type { CourseDoc, LessonDoc, PageDoc } from '@syntax-platform/course'
import type { CourseJobSnapshot } from '@syntax-platform/course/actions'
import type { McpAppBridge, ToolResultPayload } from './mcpBridge'

export const SCENARIOS = [
  ['writing', 'Being Written'], ['waiting', 'Planning'], ['made', 'Just Made'], ['changed', 'Page Changed'], ['editing', 'Being Changed'],
  ['published', 'Published'], ['long', '40 Lessons'], ['unknown', 'Pages It Cannot Play'], ['refused', 'Refused'], ['stopped', 'Stopped'], ['newer', 'Newer Card Below'], ['offline', 'Offline'],
] as const
export type Scenario = (typeof SCENARIOS)[number][0]

const page = (id: string, kind: string, input: object, more: object = {}) => ({ id, kind, input, ...more }) as unknown as PageDoc

const SLOPE: CourseDoc = {
  schemaVersion: 2, kind: 'course', id: 'slope-of-a-line', name: 'Slope of a Line', colour: 'blue', description: 'How steep a line is, and how to say it with a number.',
  lessons: [
    { id: 'how-steep', name: 'How Steep Is It?', pages: [
      page('rise-over-run', 'choose-one', {
        prompt: 'A path goes up 2 metres for every 4 metres across. How much does it go up for each metre across?', answer: 'half',
        choices: [{ id: 'half', label: 'Half a metre' }, { id: 'two', label: '2 metres', hint: 'That is how far it goes up over all 4 metres.' }, { id: 'four', label: '4 metres', hint: 'That is how far it goes across.' }],
        why: 'It goes up 2 while it goes across 4, and $2 / 4 = 1/2$. That number is the slope.',
      }),
      page('move-the-line', 'plot', {
        prompt: 'Turn and lift the line until it passes through the point.', x: { min: -5, max: 5, label: 'x' }, y: { min: -5, max: 5, label: 'y' },
        curves: [{ name: 'f', formula: 'm*x + b', label: 'y = mx + b' }],
        sliders: [{ name: 'm', label: 'Slope', min: -3, max: 3, step: 0.5, start: 0 }, { name: 'b', label: 'Height at 0', min: -4, max: 4, step: 1, start: 0 }],
        points: [{ name: 'P', label: '(2, 3)', x: 2, y: 3, drag: 'none', step: 0.5 }],
        goal: { say: 'The line passes through (2, 3).', all: [{ value: 'f(2)', equals: 3 }] },
        why: 'Many lines pass through one point. A steeper one has to start lower.', hint: 'Look at where the line is above 2 on the x axis.',
      }),
      page('flat-to-steep', 'put-in-order', {
        prompt: 'Put these slopes in order, flattest first.', items: [{ id: 'zero', label: 'Slope 0' }, { id: 'half', label: 'Slope 1/2' }, { id: 'two', label: 'Slope 2' }, { id: 'four', label: 'Slope 4' }],
        why: 'The further the number is from 0, the steeper the line.',
      }),
    ] },
    { id: 'downhill', name: 'Going Downhill', pages: [
      page('down-three', 'choose-one', {
        prompt: 'A line goes down 3 for each 1 across. What is its slope?', answer: 'neg-three',
        choices: [{ id: 'three', label: '3', hint: 'That line goes up.' }, { id: 'neg-three', label: '-3' }, { id: 'neg-third', label: '-1/3', hint: 'That one goes down 1 for each 3 across.' }],
        why: 'Down is a negative rise: $-3 / 1 = -3$.',
      }),
    ] },
    { id: 'read-a-graph', name: 'Read It Off a Graph', pages: [
      page('flat', 'choose-one', { prompt: 'Which line is completely flat?', answer: 's0', choices: [{ id: 's0', label: 'Slope 0' }, { id: 's1', label: 'Slope 1', hint: 'That one climbs.' }], why: 'It does not go up at all.' }),
    ] },
  ],
} as unknown as CourseDoc

const LONG: CourseDoc = {
  ...SLOPE, id: 'lines-from-the-start', name: 'Everything About Lines, From the First Step to the Last', colour: 'green',
  lessons: Array.from({ length: 40 }, (_, i): LessonDoc => ({ ...SLOPE.lessons[i % 3]!, id: `lesson-${i + 1}`, name: `${SLOPE.lessons[i % 3]!.name.replace('?', '')} ${i + 1}` })),
}

/** What this card gets when Syntax has gone on without it: a kind from later, and one it knows in a shape it does not. */
const LATER: CourseDoc = {
  ...SLOPE, lessons: [{ id: 'later', name: 'Pages from Later', pages: [
    page('wheel', 'turn-a-wheel', { prompt: 'Turn the small wheel until the big one has gone round once.', teeth: [12, 36] }, { before: [{ text: 'Two wheels hold each other by their teeth. The small one has 12, and the big one has 36.' }] }),
    page('gears', 'choose-one', { prompt: 'Which wheel turns faster?', choices: 'see the picture' }),
    ...SLOPE.lessons[2]!.pages,
  ] }],
} as unknown as CourseDoc

function snapshotOf(doc: CourseDoc, more: Partial<CourseJobSnapshot> = {}, only?: string): CourseJobSnapshot {
  const now = Date.now()
  return {
    runId: 'dev', aiName: 'Claude', connected: true, state: 'finished', line: null, startedAt: now, updatedAt: now, endedAt: now,
    courseId: `c-${doc.id}`, courseName: doc.name, courseStatus: 'draft', version: 1, publishedVersion: null, maker: null,
    active: { courseId: doc.id, lessonId: only ?? doc.lessons[0]!.id, pageId: null },
    outline: { lessons: doc.lessons.map(({ id, name, pages }) => ({ id, name, pages: pages.map(p => ({ id: p.id, kind: p.kind, task: '' })) })) },
    pages: doc.lessons.filter(lesson => !only || lesson.id === only).flatMap(lesson => lesson.pages.map(p => ({ lessonId: lesson.id, lessonName: lesson.name, page: p }))),
    look: { id: doc.id, colour: doc.colour }, urls: { publish: '#', create: 'https://beta.syntax1.one/create', open: 'https://beta.syntax1.one/' }, ...more,
  }
}
const answer = (syntax: CourseJobSnapshot, isError = false): ToolResultPayload => ({ content: [{ type: 'text', text: 'Saved.' }], _meta: { syntax }, isError })

/** The arguments as a host shows them half way: cut off, with the open strings and brackets closed. */
export function cut(json: string, at: number): Record<string, unknown> {
  for (let end = at; end > 0; end--) {
    const open: string[] = []
    let quoted = false
    for (let i = 0; i < end; i++) {
      const char = json[i]!
      if (quoted) { if (char === '\\') i++; else if (char === '"') quoted = false }
      else if (char === '"') quoted = true
      else if (char === '{' || char === '[') open.push(char === '{' ? '}' : ']')
      else if (char === '}' || char === ']') open.pop()
    }
    try { return JSON.parse(json.slice(0, end) + (quoted ? '"' : '') + open.reverse().join('')) as Record<string, unknown> } catch { /* one letter less */ }
  }
  return {}
}

export function devHost(scenario: Scenario, { say, still }: { say: (text: string) => void; still?: number }): { app: McpAppBridge; start: () => () => void } {
  const app: McpAppBridge = {
    ontoolinputpartial: null, ontoolinput: null, ontoolresult: null, ontoolcancelled: null, onhostcontextchanged: null, onteardown: null, onerror: null,
    async callServerTool({ name, arguments: args }) {
      await new Promise(resolve => setTimeout(resolve, 350))
      if (scenario === 'offline') throw new Error('offline')
      const doc = scenario === 'long' ? LONG : scenario === 'unknown' ? LATER : SLOPE
      if (name === 'read_lesson') return { content: [{ type: 'text', text: JSON.stringify({ version: 1, lesson: doc.lessons.find(lesson => lesson.id === args.lessonId) }) }] }
      if (name === 'read_course') return answer(snapshotOf(doc))
      return { content: [{ type: 'text', text: 'Write its description, then call publish_course.' }] }
    },
    getHostContext: () => undefined,
    getHostVersion: () => ({ name: 'Claude' }),
    async openLink({ url }) { say(`Opened ${url}`) },
    async sendMessage({ content }) { say(content[0]!.text); return {} },
    async updateModelContext() {},
  }
  const stream = (args: object, done: () => void) => {
    const json = JSON.stringify(args)
    if (still !== undefined) return void app.ontoolinputpartial?.({ arguments: cut(json, Math.round(json.length * still)) })
    let at = 0
    const timer = setInterval(() => {
      at += 14
      if (at < json.length) return app.ontoolinputpartial?.({ arguments: cut(json, at) })
      clearInterval(timer)
      app.ontoolinput?.({ arguments: args as Record<string, unknown> })
      done()
    }, 60)
    return () => clearInterval(timer)
  }
  const reworded = page('rise-over-run', 'choose-one', { ...(SLOPE.lessons[0]!.pages[0]!.input as object), prompt: 'A ramp for wheelchairs goes up 1 metre for every 12 metres across. How much does it go up for each metre across?',
    choices: [{ id: 'half', label: 'One twelfth of a metre' }, { id: 'two', label: '1 metre', hint: 'That is how far it goes up over all 12 metres.' }, { id: 'four', label: '12 metres', hint: 'That is how far it goes across.' }] })
  const oneLesson = { ...SLOPE, lessons: SLOPE.lessons.slice(0, 1) }
  const slightly = page('rise-over-run', 'choose-one', { ...(SLOPE.lessons[0]!.pages[0]!.input as object), prompt: 'A path goes up 2 metres for every 4 metres across. How much does it climb for each metre you walk forward?' })
  const start = (): (() => void) => {
    const later: (() => void)[] = []
    const go = () => {
      switch (scenario) {
        case 'waiting': return
        case 'writing': return stream({ asked: 'Teach me slope', course: oneLesson }, () => app.ontoolresult?.(answer(snapshotOf(oneLesson))))
        case 'editing': return stream({ courseId: 'c-slope-of-a-line', summary: 'A real ramp', ops: [
          { op: 'page.set', args: { lessonId: 'how-steep', pageId: 'rise-over-run', input: reworded.input } }, { op: 'lesson.add', args: SLOPE.lessons[1] },
        ] }, () => app.ontoolresult?.(answer(snapshotOf(SLOPE, { version: 2 }))))
        case 'changed': return app.ontoolresult?.(answer(snapshotOf(
          { ...SLOPE, lessons: [{ ...SLOPE.lessons[0]!, pages: [slightly, ...SLOPE.lessons[0]!.pages.slice(1)] }, ...SLOPE.lessons.slice(1)] },
          { version: 2, was: { 'how-steep/rise-over-run': SLOPE.lessons[0]!.pages[0]! } })))
        case 'published': return app.ontoolresult?.(answer(snapshotOf(SLOPE, { courseStatus: 'published', publishedVersion: 1 })))
        case 'unknown': return app.ontoolresult?.(answer(snapshotOf(LATER)))
        case 'long': return app.ontoolresult?.(answer(snapshotOf(LONG, {}, 'lesson-17')))
        case 'refused': return app.ontoolresult?.(answer(snapshotOf(SLOPE, { problems: [{ message: 'Two pages of reading in a row.' }] }), true))
        case 'stopped': return app.ontoolcancelled?.({})
        case 'newer': {
          app.ontoolresult?.(answer(snapshotOf(SLOPE)))
          const timer = setTimeout(() => {
            const channel = new BroadcastChannel('syntax-card:c-slope-of-a-line')
            channel.postMessage({ courseId: 'c-slope-of-a-line', version: 9, from: 'dev' })
            channel.close()
          }, 300)
          return () => clearTimeout(timer)
        }
        default: return app.ontoolresult?.(answer(snapshotOf(SLOPE)))
      }
    }
    const stop = go()
    if (stop) later.push(stop)
    return () => later.forEach(end => end())
  }
  return { app, start }
}
