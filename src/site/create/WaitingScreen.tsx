import { useEffect, useRef, useState } from 'react'
import { copyText } from '../core/copyText'
import { logInfo, logWarn } from '../core/log'
import { aiChoice } from './ai'
import { ChatPicture } from './ChatPicture'
import type { Draft, DraftStore, MessageWriter } from './contract'
import { clearHandoff, peekHandoff, type CreateHandoff } from './handoff'
import { HeldMessage } from './HeldMessage'
import { openCreate } from './createSheetState'
import { usePhone } from './useMedia'

const STEPS = [
  { title: 'Paste', body: 'Press and hold, or Ctrl V, then send.' },
  { title: 'Copy the Answer', body: 'Press Copy at the top of what it makes.' },
  { title: 'Come Back Here', body: 'Your course builds itself.' },
]

export function WaitingScreen({
  draft,
  writer,
  store,
  onNavigate,
  onLanded,
}: {
  draft: Draft
  writer: MessageWriter
  store: DraftStore
  onNavigate: (path: string) => void
  onLanded: () => void
}) {
  const phone = usePhone()
  const pasteBox = useRef<HTMLTextAreaElement>(null)
  const [step, setStep] = useState(0)
  const [live, setLive] = useState(false)
  const [say, setSay] = useState<string | null>(null)
  const [fix, setFix] = useState<string | null>(null)
  const [heldFix, setHeldFix] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // Shown only when the page could not read the clipboard itself, so a phone has a real place to paste.
  const [showBox, setShowBox] = useState(false)
  const handoff = peekHandoff(draft.id)
  const choice = aiChoice(draft.ai)
  const away = useRef(false)
  const pasteButton = useRef<HTMLButtonElement>(null)
  const typed = useRef(0)
  const words = draft.ask.words.trim()

  useEffect(() => {
    // The other tab shows its own name; this one says whose course it is and where they are.
    // SiteApp names the tab after a route change, so this runs just after it.
    const title = words || 'A New Course'
    const short = title.length > 48 ? `${title.slice(0, 45)}...` : title
    const timer = window.setTimeout(() => {
      document.title = `${short} | ${STEPS[step]?.title ?? 'Paste'} | Syntax`
    }, 0)
    return () => window.clearTimeout(timer)
  }, [words, step])

  const acceptRef = useRef<(text: string) => Promise<void>>(async () => {})

  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'hidden') {
        away.current = true
        return
      }
      if (!away.current) return
      setStep(2)
      pasteButton.current?.focus({ preventScroll: false })
      logInfo('create', 'create.returned', 'Came back to paste the answer.', { id: draft.id })
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [draft.id])

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const target = event.target
      // A box you can type in keeps its own paste. The read-only message box does not: after a
      // failed copy it still has focus when the learner comes back and presses Ctrl V.
      if (target instanceof HTMLTextAreaElement && !target.readOnly && target.dataset.testid !== 'create-paste') return
      const text = event.clipboardData?.getData('text/plain')
      if (!text) return
      event.preventDefault()
      void acceptRef.current(text)
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [])

  async function accept(text: string) {
    if (busy) return
    setBusy(true)
    setSay(null)
    setFix(null)
    setHeldFix(null)
    if (isOwnMessage(text, writer.first(draft.ask))) {
      // The clipboard still holds the message Syntax wrote: the answer has not been copied yet.
      logInfo('create', 'create.own_message_pasted', 'Pasted the message instead of the answer.', { id: draft.id })
      setSay(`That is the message Syntax wrote. Paste it into ${choice.label} first, then copy its answer and bring that back.`)
      setStep(0)
      setBusy(false)
      return
    }
    const answer = writer.read(text, draft.course)
    if (!answer.ok) {
      logWarn('create', 'create.answer_refused', answer.say, { id: draft.id, why: answer.why })
      setSay(answer.say)
      setFix(answer.fixMessage)
      setStep(2)
      setBusy(false)
      return
    }
    const next: Draft = {
      ...draft,
      course: answer.course,
      past: draft.course ? [...draft.past, draft.course] : draft.past,
      changedAt: Date.now(),
      left: answer.left,
      fixMessage: answer.fixMessage,
    }
    const saved = store.save(next)
    setBusy(false)
    if (!saved.ok) {
      logWarn('create', 'create.storage_full', saved.say, { id: draft.id })
      setSay(saved.say)
      setFix(null)
      return
    }
    clearHandoff()
    logInfo('create', 'create.answer_ok', `Opened ${answer.course.name}.`, {
      id: draft.id,
      pages: answer.course.lessons.reduce((sum, lesson) => sum + lesson.pages.length, 0),
      mended: answer.mended.length,
    })
    onLanded()
    if (answer.mended.length > 0) {
      const line = answer.mended.find(note => note.startsWith('Some pages')) ?? answer.mended[0]
      if (line) setSay(line)
    }
    onNavigate(`/create/course/${encodeURIComponent(draft.id)}`)
  }

  acceptRef.current = accept

  async function pasteFromButton() {
    setStep(2)
    try {
      if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
        const text = await navigator.clipboard.readText()
        if (text.trim()) {
          await accept(text)
          return
        }
      }
    } catch (err) {
      logWarn('create', 'create.paste_unread', 'The page could not read the clipboard by itself.', {
        error: err instanceof Error ? err.message : String(err),
      })
    }
    setShowBox(true)
    setSay(null)
    window.requestAnimationFrame(() => pasteBox.current?.focus())
  }

  function copyAgain() {
    const message = writer.first(draft.ask)
    void copyText(message, 'create').then(result => {
      if (result === 'copied') {
        logInfo('create', 'create.message_copied', 'Copied the message again.', { id: draft.id })
        setHeldFix(null)
        setSay('Copied. Paste it into the same chat.')
        return
      }
      logWarn('create', 'create.copy_refused', 'The browser did not copy the message.', { id: draft.id })
      setHeldFix(message)
    })
  }

  function copyFix() {
    if (!fix) return
    void copyText(fix, 'create').then(result => {
      if (result === 'copied') {
        logInfo('create', 'create.fix_copied', 'Copied a follow-up message.', { id: draft.id })
        setSay('Copied. Paste it into the same chat, then bring the new answer back.')
        setHeldFix(null)
        return
      }
      logWarn('create', 'create.copy_refused', 'The browser did not copy the follow-up.', { id: draft.id })
      setHeldFix(fix)
    })
  }

  return (
    <div className="sx-create-screen" data-testid="create-waiting">
      <header className="sx-create-head">
        <h1 className={words.length > 60 ? 'sx-create-title is-long' : 'sx-create-title'} data-testid="create-waiting-title">
          {words || `Your Course With ${choice.label}`}
        </h1>
        <Intro handoff={handoff} choiceLabel={choice.label} href={choice.href} />
      </header>

      <div className="sx-create-wait">
        <ol className="sx-create-steps">
          {STEPS.map((item, index) => {
            const done = index < step
            const current = index === step
            return (
              <li key={item.title} className={done ? 'is-done' : current ? 'is-on' : undefined} aria-current={current ? 'step' : undefined}>
                <span className="sx-create-step-num" aria-hidden="true">{done ? '\u2713' : index + 1}</span>
                <span>
                  <strong>{item.title}</strong>
                  <span>{index === 0 && !words ? 'Paste it and send it. It asks what you want to learn.' : item.body}</span>
                </span>
              </li>
            )
          })}
        </ol>
        <ChatPicture ai={draft.ai} words={draft.ask.words} />
      </div>

      <div
        className={live ? 'sx-create-drop is-live' : 'sx-create-drop'}
        data-step={step === 2 ? 'now' : undefined}
        onDragEnter={event => {
          event.preventDefault()
          setLive(true)
        }}
        onDragOver={event => {
          event.preventDefault()
          setLive(true)
        }}
        onDragLeave={() => setLive(false)}
        onDrop={event => {
          event.preventDefault()
          setLive(false)
          const file = event.dataTransfer.files[0]
          if (file) {
            void file.text().then(text => accept(text))
            return
          }
          const text = event.dataTransfer.getData('text/plain')
          if (text) void accept(text)
        }}
      >
        <div>
          <h2>Bring the Answer Back</h2>
          <p>{phone ? 'Copy what it made, then press Paste.' : 'Copy what it made, then press Paste or Ctrl V anywhere here.'}</p>
        </div>
        <button
          ref={pasteButton}
          type="button"
          className={phone ? 'sx-create-key sx-create-paste is-large' : 'sx-create-key sx-create-paste'}
          data-testid="create-paste-button"
          disabled={busy}
          onClick={() => void pasteFromButton()}
        >
          Paste
        </button>
      </div>
      <textarea
        ref={pasteBox}
        className={showBox ? 'sx-create-paste-box' : 'sx-create-paste-sink'}
        data-testid="create-paste"
        aria-label="Paste the answer here"
        placeholder={showBox ? 'Press and hold here, then choose Paste.' : undefined}
        onChange={event => {
          // Some phone keyboards insert the clipboard without a paste event. Take a whole answer
          // arriving at once; leave letters typed one by one alone.
          const text = event.target.value
          const kind = (event.nativeEvent as InputEvent).inputType ?? ''
          const added = text.length - typed.current
          typed.current = text.length
          if (!kind.startsWith('insertFrom') && added < 40) return
          typed.current = 0
          event.target.value = ''
          void accept(text)
        }}
      />

      {say && (
        <p className="sx-create-say" role="status">{say}</p>
      )}
      {fix && (
        <button type="button" className="sx-create-chip sx-pressable" data-testid="create-copy-fix" onClick={copyFix}>
          Copy a Fix
        </button>
      )}
      {heldFix && (
        <HeldMessage text={heldFix} say="The browser didn't copy it. The message is selected below." />
      )}

      <div className="sx-create-again">
        <button type="button" className="sx-create-chip sx-pressable" onClick={copyAgain}>
          Copy the Message Again
        </button>
        <button
          type="button"
          className="sx-create-chip sx-pressable"
          onClick={() => openCreate('waiting', draft.ask.words)}
        >
          Use Another AI
        </button>
      </div>
    </div>
  )
}

function Intro({
  handoff,
  choiceLabel,
  href,
}: {
  handoff: CreateHandoff | null
  choiceLabel: string
  href: string
}) {
  if (!handoff) {
    return <Lead choiceLabel={choiceLabel} href={href} />
  }
  return (
    <div className="sx-create-intro">
      {handoff.blocked && (
        <p className="sx-create-say" role="alert">
          The new tab was blocked.{' '}
          <a href={href} target="_blank" rel="noreferrer">Open {choiceLabel}</a>
        </p>
      )}
      {!handoff.copied && (
        <HeldMessage text={handoff.message} say="The browser didn't copy the message. It is selected below." />
      )}
      {handoff.copied && !handoff.blocked && <Lead choiceLabel={choiceLabel} href={href} />}
    </div>
  )
}

function Lead({ choiceLabel, href }: { choiceLabel: string; href: string }) {
  return (
    <p className="sx-create-lead">
      Syntax wrote a message and copied it. Paste it into{' '}
      <a href={href} target="_blank" rel="noreferrer">{choiceLabel}</a>, then bring the answer back here.
    </p>
  )
}

function isOwnMessage(pasted: string, message: string): boolean {
  const a = pasted.trim()
  const b = message.trim()
  if (!a || !b) return false
  return a === b || a.startsWith(b.slice(0, 120))
}
