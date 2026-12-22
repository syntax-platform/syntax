// Report a Problem, one window in three quiet steps: what went wrong and Send; then a box for the person's own words;
// then thank you. The report is made and sent on the first press, so closing the window at any later moment loses nothing.
import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { LazyMotion, MotionConfig } from 'framer-motion'
import { ChevronDown } from 'lucide-react'
import { NOTE_LIMIT } from '@syntax-platform/course/reports'
import { Key } from '../ui/key'
import { Sheet } from '../ui/sheet'
import { TextBox } from '../ui/textBox'
import type { LogEntry } from './log'
import { keepDraft, makeReport, makeWords, newestProblem, readDraft, reportWords, sendReport } from './logReportSend'
import './logReportSheet.css'

type Step = 'send' | 'words' | 'end'
type Going = 'sending' | 'sent' | 'kept'

/** These two carry the browser's own words, which are for Details. */
const RAW = ['app.window_error', 'app.unhandled_rejection', 'app.unhandled_error']
const said = (problem: LogEntry) => RAW.includes(problem.event) ? 'Something on this page stopped working.' : problem.message

function where(problem: LogEntry): string {
  const [first, , third] = problem.route.split('/').filter(Boolean)
  const page = !first ? 'Home' : third === 'lesson' ? 'a lesson' : first === 'course' ? 'a course' : first.replace(/-/g, ' ').replace(/^./, letter => letter.toUpperCase())
  const minutes = Math.floor((Date.now() - Date.parse(problem.time)) / 60_000)
  return `${third === 'lesson' || first === 'course' ? 'In' : 'On'} ${page}, ${minutes < 1 ? 'just now' : minutes === 1 ? 'a minute ago' : `${minutes} minutes ago`}.`
}

const SAYS: Record<Going, [string, string]> = {
  sending: ['Sending', 'You can close this now. Nothing is lost.'],
  sent: ['Sent. Thank you.', 'We have what we need to look into it.'],
  kept: ['Saved, not sent yet', 'It could not go just now. Syntax keeps it here and sends it by itself later.'],
}

export function ReportSheet({ onClosed }: { onClosed: () => void }) {
  const [draft] = useState(readDraft)
  const [problem] = useState(newestProblem)
  // Made as the window opens, so it holds what led up to it.
  const [report] = useState(() => makeReport(problem))
  const [step, setStep] = useState<Step>(draft ? 'words' : 'send')
  const [going, setGoing] = useState<Going>('sent')
  const [words, setWords] = useState(draft?.words ?? '')
  const [open, setOpen] = useState(true)
  const box = useRef<HTMLTextAreaElement>(null)
  const head = useRef<HTMLHeadingElement>(null)
  const first = useRef(true)
  const about = draft?.about ?? report.id

  // The button that was pressed is gone. A phone keeps its keyboard down until the box is touched.
  useEffect(() => {
    if (first.current) { first.current = false; return }
    const next = step === 'words' && window.matchMedia?.('(hover: hover)').matches ? box.current : head.current
    next?.focus({ preventScroll: true })
  }, [step])

  const close = () => {
    setOpen(false)
    // The sheet slides away first.
    window.setTimeout(onClosed, 400)
  }
  const send = async (item: Parameters<typeof sendReport>[0]) => {
    setGoing('sending')
    setGoing(await sendReport(item) ? 'sent' : 'kept')
  }
  const add = () => {
    if (!words.trim()) return box.current?.focus()
    keepDraft(about, '')
    setStep('end')
    void send(makeWords(about, words))
  }
  const write = (value: string) => { setWords(value); keepDraft(about, value) }
  const [title, line] = SAYS[going]

  return (
    <Sheet open={open} onClose={close} title="Report a Problem" testId="report-sheet" initialFocusRef={head} resizes>
      <div className="sx-report" key={step}>
        {step === 'send' && (
          <>
            <div className="sx-report-says">
              <h3 ref={head} tabIndex={-1}>{problem ? said(problem) : 'Syntax noticed no error'}</h3>
              <p>{problem ? where(problem) : 'Send it anyway, and we will look. It holds the last minute of activity: the pages you opened and what Syntax did.'}</p>
            </div>
            <details>
              <summary>Details<ChevronDown size={16} strokeWidth={2} aria-hidden="true" /></summary>
              {problem && <p className="sx-report-raw">{problem.event}: {problem.message}</p>}
              <p>This is all that is sent:</p>
              <pre tabIndex={0} aria-label="What is sent">{reportWords(report)}</pre>
            </details>
            <p className="sx-report-small">No name, no email, no answers.</p>
            <Key width="full" onClick={() => { setStep('words'); void send(report) }}>Send</Key>
          </>
        )}
        {step === 'words' && (
          <>
            <div className="sx-report-says" role="status">
              <h3 ref={head} tabIndex={-1}>{title}</h3>
              <p>{line}</p>
            </div>
            <TextBox
              boxRef={box} label="What were you doing when it happened?" placeholder="I pressed Next, and the page stayed empty."
              hint="If you like. Only plain words about the screen are sent. Every other word, like a name, becomes a star."
              value={words} onChange={write} onSubmit={add} limit={NOTE_LIMIT}
              action={<Key size="small" width="words" waiting={!words.trim()} onClick={add}>Add</Key>}
            />
          </>
        )}
        {step === 'end' && (
          <>
            <div className="sx-report-says" role="status">
              <h3 ref={head} tabIndex={-1}>{going === 'sent' ? 'Added. Thank you.' : going === 'kept' ? 'Saved. Thank you.' : title}</h3>
              <p>{going === 'sent' ? 'Your words are with your report.' : line}</p>
            </div>
            <Key width="full" onClick={close}>Done</Key>
          </>
        )}
      </div>
    </Sheet>
  )
}

export function showReportSheet(onClosed: () => void): void {
  const place = document.body.appendChild(document.createElement('div'))
  const root = createRoot(place)
  root.render(
    <LazyMotion features={() => import('./motionFeatures').then(mod => mod.default)} strict>
      <MotionConfig reducedMotion="user">
        <ReportSheet onClosed={() => { root.unmount(); place.remove(); onClosed() }} />
      </MotionConfig>
    </LazyMotion>,
  )
}
