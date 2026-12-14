import { useCallback, useEffect, useRef, useState } from 'react'
import { motionPage, type PageDoc } from '@syntax-platform/course'
import { WORKED_EXAMPLES } from '@syntax-platform/course/parts'
import { logInfo } from '../../core/log'
import { Key } from '../../ui/key'
import { AiWindow, type AiWindowCheck, type AiWindowJob, type AiWindowPage } from './AiWindow'
import './aiWindow.css'

/*
 * Dev page: a pretend chat where a pretend AI makes a course. Pages arrive one by one, a check
 * runs, and Publish becomes ready. Nothing here talks to a real AI.
 */

const PAGES: readonly AiWindowPage[] = [
  { id: 'p1', lessonName: 'What Slope Means', page: { id: 'p1', kind: 'text', input: { title: 'How Steep Is a Line?', body: 'Slope tells you how steep a line is. Rise is how far it goes up. Run is how far it goes across.' } } },
  {
    id: 'p2',
    lessonName: 'What Slope Means',
    page: {
      id: 'p2',
      kind: 'choose-one',
      input: {
        prompt: 'A line rises 2 for every 4 it runs. What is its slope?',
        choices: [
          { id: 'half', label: '1/2' },
          { id: 'two', label: '2' },
          { id: 'four', label: '4' },
        ],
        answer: 'half',
        why: 'Slope is rise over run, so 2 over 4 is 1/2.',
      },
    } as PageDoc,
  },
  { id: 'p3', lessonName: 'Watching Lines Move', page: { ...motionPage('p3', 'cm-4') } },
  { id: 'p4', lessonName: 'Working It Out', page: { id: 'p4', kind: 'keypad', input: WORKED_EXAMPLES.keypad } as PageDoc },
  { id: 'p5', lessonName: 'Working It Out', page: { id: 'p5', kind: 'build-from-tiles', input: WORKED_EXAMPLES['build-from-tiles'] } as PageDoc },
  { id: 'p6', lessonName: 'Wrapping Up', page: { id: 'p6', kind: 'text', input: { title: 'Well Done', body: 'You can now tell how steep any line is, from two of its points.' } } },
]

const CHECKS: readonly string[] = ['Every Page Opens', 'Every Answer Is Right', 'Words Are Easy to Read']

function freshJob(): AiWindowJob {
  return {
    courseName: 'Slope of a Line',
    phase: 'making',
    pages: [],
    plannedPages: undefined,
    checks: CHECKS.map((label, i) => ({ id: `c${i}`, label, done: false })),
  }
}

export function AiWindowDevPage() {
  const [job, setJob] = useState<AiWindowJob>(freshJob)
  const [run, setRun] = useState(0)
  const timers = useRef<number[]>([])

  const later = useCallback((ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms))
  }, [])

  useEffect(() => {
    setJob(freshJob())
    let t = 900
    later(t, () => setJob(j => ({ ...j, plannedPages: PAGES.length })))
    PAGES.forEach(page => {
      t += 1500
      later(t, () => setJob(j => ({ ...j, pages: [...j.pages, page] })))
    })
    t += 900
    later(t, () => setJob(j => ({ ...j, phase: 'checking' })))
    CHECKS.forEach((_, i) => {
      t += 700
      later(t, () =>
        setJob(j => ({ ...j, checks: j.checks.map((c, k): AiWindowCheck => (k === i ? { ...c, done: true } : c)) })),
      )
    })
    t += 600
    later(t, () => setJob(j => ({ ...j, phase: 'ready' })))
    const own = timers.current
    return () => {
      own.forEach(id => window.clearTimeout(id))
      timers.current = []
    }
  }, [run, later])

  const publish = () => {
    logInfo('create', 'ai_window.publish', 'Published the pretend course from the AI window.', { pages: job.pages.length })
    setJob(j => ({ ...j, phase: 'publishing' }))
    later(1100, () => setJob(j => ({ ...j, phase: 'published' })))
  }

  return (
    <div className="sx-aiw-dev" data-testid="ai-window-dev">
      <div className="sx-aiw-dev-bar">
        <p className="sx-aiw-dev-note">A pretend chat. The window below is what you would see inside your AI.</p>
        <Key tone="quiet" size="small" width="words" onClick={() => setRun(r => r + 1)} data-testid="ai-window-replay">
          Play Again
        </Key>
      </div>
      <div className="sx-aiw-chat">
        <div className="sx-aiw-bubble is-you">Make me a short course on the slope of a line, with a few practice questions.</div>
        <div className="sx-aiw-bubble is-ai">Making it in Syntax now. You can watch each page arrive below.</div>
        <AiWindow job={job} onPublish={publish} onOpen={() => window.open('#/library', '_self')} />
        {job.phase === 'published' && (
          <div className="sx-aiw-bubble is-ai">Done. Slope of a Line is in your Syntax Library.</div>
        )}
      </div>
    </div>
  )
}
