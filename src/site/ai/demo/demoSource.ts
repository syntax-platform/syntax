// Made-up AI work for the dev build, so every state can be looked at without an AI. It answers the same
// questions as the server and never touches a real course.
import type { Activity, AiConnection, AiJob, AiSource, AiStep, Place } from '../types'
import type { DemoChoice } from './demoChoice'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
/** A new step lands this often while the demo works. */
const STEP_MS = 4_000

export const DEMO_COURSE = 'demo-slope'

function place(lessonId: string, lessonName: string, pageId: string, pageNumber: number): Place {
  return { courseId: DEMO_COURSE, courseName: 'Slope of a Line', lessonId, lessonName, pageId, pageNumber }
}

const START = ['start', 'A First Step'] as const
const RUN = ['kinds', 'Rise and Run'] as const

/** What the demo does, oldest first. It stops at the end, as a real job does. */
const SCRIPT: readonly { words: string; line: string; place: Place }[] = [
  { words: 'Made the opening shorter', line: 'Making the opening shorter', place: place(...START, 'hello', 1) },
  { words: 'Rewrote how rise and run are explained', line: 'Explaining rise and run', place: place(...RUN, 'read', 1) },
  { words: 'Wrote a question about 2 over 4', line: 'Writing a question', place: place(...RUN, 'pick', 2) },
  { words: 'Made the hint clearer', line: 'Making the hint clearer', place: place(...RUN, 'pick', 2) },
  { words: 'Added a curve you can drag', line: 'Making the curve', place: place(...RUN, 'curve', 4) },
  { words: 'Added a number question', line: 'Writing a number question', place: place(...RUN, 'keys', 5) },
  { words: 'Fixed a wrong answer', line: 'Checking every answer', place: place(...RUN, 'keys', 5) },
  { words: 'Added tiles to put in order', line: 'Making the last page', place: place(...RUN, 'tiles', 6) },
]

const step = (index: number, at: number): AiStep => {
  const { words, place: where } = SCRIPT[index]!
  return { id: `demo-${index}`, words, place: where, at, madeCourse: false }
}

export function createDemoSource(choice: DemoChoice): AiSource {
  const now = Date.now()
  const undone = new Set<string>()
  let connections: AiConnection[] =
    choice === 'none' ? [] : [
      { id: 'demo-claude', name: 'Claude', allowedAt: now - 12 * 24 * HOUR, lastUsedAt: choice === 'working' ? now - MINUTE / 2 : now - 3 * HOUR },
      { id: 'demo-chatgpt', name: 'ChatGPT', allowedAt: now - 2 * 24 * HOUR, lastUsedAt: null },
    ]
  let steps = SCRIPT.slice(0, 4).map((_, index) => step(index, now - (4 - index) * MINUTE))
  let tell: ((activity: Activity) => void) | null = null
  let timer = 0

  function jobs(): AiJob[] {
    if (choice !== 'working' && choice !== 'recent') return []
    const finished = steps.length === SCRIPT.length
    const first: AiJob = {
      id: 'demo-job', aiName: 'Claude',
      state: choice === 'working' && !finished ? 'working' : 'done',
      line: choice === 'working' && !finished ? SCRIPT[steps.length]!.line : 'Added three pages with practice',
      startedAt: now - 4 * MINUTE, lastAt: steps.at(-1)!.at, steps: [...steps].reverse(), canUndo: true, undone: false,
    }
    const earlier: AiJob = {
      id: 'demo-earlier', aiName: 'ChatGPT', state: 'done', line: 'Made the hints friendlier',
      startedAt: now - 3 * HOUR, lastAt: now - 3 * HOUR + 6 * MINUTE, canUndo: true, undone: false,
      steps: [
        { id: 'e2', words: 'Made two hints friendlier', place: { ...place(...RUN, 'e', 3), courseId: 'demo-circuits', courseName: 'Circuits That Decide', lessonName: 'Is One Wire Enough?' }, at: now - 3 * HOUR + 6 * MINUTE, madeCourse: false },
        { id: 'e1', words: 'Renamed a lesson', place: { courseId: 'demo-circuits', courseName: 'Circuits That Decide', lessonId: 'l1', lessonName: 'Is One Wire Enough?' }, at: now - 3 * HOUR, madeCourse: false },
      ],
    }
    return [first, earlier].map(job => (undone.has(job.id) ? { ...job, state: 'done', undone: true } : job))
  }

  const publish = () => tell?.({ jobs: jobs(), people: choice === 'working' ? { [DEMO_COURSE]: [{ clientId: 'demo-person' }] } : {}, live: true })

  function work() {
    if (steps.length < SCRIPT.length && !undone.has('demo-job')) steps = [...steps, step(steps.length, Date.now())]
    publish()
    if (steps.length < SCRIPT.length) timer = window.setTimeout(work, STEP_MS)
  }

  return {
    async connections() {
      if (choice === 'loading') return new Promise(() => {})
      if (choice === 'offline') return { ok: false, why: 'offline', say: "You're offline. Reconnect, then try again." }
      if (choice === 'failed') return { ok: false, why: 'failed', say: 'Syntax did not answer. Check your connection, then try again.' }
      return { ok: true, value: connections }
    },
    async disconnect(id) {
      connections = connections.filter(item => item.id !== id)
      return { ok: true, value: null }
    },
    async undo(job) {
      undone.add(job.id)
      publish()
      return { ok: true, value: { undone: 1, kept: [] } }
    },
    watch(onChange) {
      tell = onChange
      publish()
      if (choice === 'working') timer = window.setTimeout(work, STEP_MS)
      return () => {
        tell = null
        window.clearTimeout(timer)
      }
    },
  }
}
