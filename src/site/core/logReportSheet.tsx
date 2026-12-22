// The Report a Problem sheet: one box to write in, and all that goes with it there to be read first.
import { useRef, useState, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { Key } from '../ui/key'
import { Sheet } from '../ui/sheet'
import { copyText } from './copyText'
import { makeReport, reportWords, sendReport } from './logReport'
import './logReportSheet.css'

type State = 'writing' | 'sending' | 'sent' | 'not-sent' | 'copied'

const SAYS: Record<State, string> = {
  writing: '', sending: '',
  sent: 'Sent. Thank you. It helps us find what went wrong.',
  'not-sent': 'It could not be sent. Check your connection and try again, or copy it and send it to us yourself.',
  copied: 'Copied.',
}

export function ReportSheet({ onClosed }: { onClosed: () => void }) {
  // Made as the sheet opens, so it holds what led up to it.
  const [report] = useState(() => makeReport(''))
  const [note, setNote] = useState('')
  const [open, setOpen] = useState(true)
  const [state, setState] = useState<State>('writing')
  const box = useRef<HTMLTextAreaElement>(null)
  const sent = state === 'sent'

  const close = () => {
    setOpen(false)
    // The sheet slides away first.
    window.setTimeout(onClosed, 400)
  }
  const send = async (event: FormEvent) => {
    event.preventDefault()
    if (state === 'sending') return
    if (sent) return close()
    if (!note.trim()) return box.current?.focus()
    setState('sending')
    setState(await sendReport({ ...report, note: note.trim() }) ? 'sent' : 'not-sent')
  }
  const copy = async () => {
    if (await copyText(`${note.trim()}\n\n${reportWords(report)}`, 'report') === 'copied') setState('copied')
  }

  return (
    <Sheet open={open} onClose={close} title="Report a Problem" testId="report-sheet" initialFocusRef={box}>
      <form className="sx-report" onSubmit={send}>
        {sent ? null : (
          <>
            <label htmlFor="report-note">What happened, and what did you expect?</label>
            <textarea ref={box} id="report-note" rows={5} maxLength={1000} value={note} onChange={event => setNote(event.target.value)} />
            <details>
              <summary>What Goes With It</summary>
              <p>Which page you are on, your browser, and what Syntax did in the last few minutes. Not your name, your email or your answers.</p>
              <pre tabIndex={0} aria-label="What goes with your report">{reportWords(report)}</pre>
            </details>
          </>
        )}
        <p className="sx-report-says" role="status">{SAYS[state]}</p>
        <div className="sx-report-keys">
          {state === 'not-sent' || state === 'copied' ? <Key tone="quiet" size="small" width="words" onClick={() => void copy()}>Copy</Key> : null}
          <Key type="submit" size="small" width="words" waiting={state === 'sending' || (!sent && !note.trim())}>{sent ? 'Done' : state === 'sending' ? 'Sending' : 'Send'}</Key>
        </div>
      </form>
    </Sheet>
  )
}

export function showReportSheet(onClosed: () => void): void {
  const place = document.body.appendChild(document.createElement('div'))
  const root = createRoot(place)
  root.render(<ReportSheet onClosed={() => { root.unmount(); place.remove(); onClosed() }} />)
}
