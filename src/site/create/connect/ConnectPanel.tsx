import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import { ArrowLeft, Check, ChevronRight, ClipboardPaste, Copy, ExternalLink } from 'lucide-react'
import { copyText } from '../../core/copyText'
import { logInfo, logWarn } from '../../core/log'
import { AI_CHOICES, aiChoice, rememberAi, rememberedAi } from '../ai'
import type { AiName, Ask, DraftStore, MessageWriter } from '../contract'
import { isCreateOpen } from '../createSheetState'
import { HeldMessage } from '../HeldMessage'
import { isOwnMessage } from '../message/write'
import { usePrefersReducedMotion } from '../useMedia'
import { CONNECT_ROUTES } from './routes'

/** The instructions a learner keeps in their AI. What they want to learn is said in each chat. */
const STANDING: Ask = { words: '', who: 'me', length: 'half-hour' }

export const CONNECT_TITLE = 'How to Connect Your AI'
export const CONNECT_LEAD = 'Set it up once. After that, every course is one message to your AI.'

/**
 * Create, as one panel: choose an AI, follow that AI's own steps to set Syntax up in it once, then
 * paste the course it writes. The pop-up and the Create page both show it.
 */
export function ConnectPanel({
  topic,
  heading = false,
  writer,
  store,
  onNavigate,
  onDone,
}: {
  /** Words a door brought in, such as a Library search. */
  topic: string
  /** The Create page shows its own title. The pop-up has it in its header instead. */
  heading?: boolean
  writer: MessageWriter
  store: DraftStore
  onNavigate: (path: string) => void
  /** Called as a course opens, so a pop-up can close. */
  onDone?: () => void
}) {
  const reduced = usePrefersReducedMotion()
  const [ai, setAi] = useState<AiName | null>(null)
  const last = rememberedAi()
  const forward = ai !== null
  const slide = reduced
    ? { initial: false as const, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0 } }
    : {
        initial: { opacity: 0, x: forward ? 28 : -28 },
        animate: { opacity: 1, x: 0 },
        exit: { opacity: 0, x: forward ? -28 : 28 },
        transition: { duration: 0.24, ease: [0.22, 1, 0.36, 1] as const },
      }
  const paste = { topic, onPage: heading, writer, store, onNavigate, onDone }

  return (
    <div className="sx-connect" data-testid="create-start">
      {heading && (
        <header className="sx-create-head">
          <h1 className="sx-create-title">{CONNECT_TITLE}</h1>
          <p className="sx-create-lead">{CONNECT_LEAD}</p>
        </header>
      )}
      <AnimatePresence mode="wait" initial={false}>
        {ai === null ? (
          <m.div key="choose" className="sx-connect-view" {...slide}>
            <ul className="sx-connect-ais" aria-label="Choose your AI">
              {AI_CHOICES.map(choice => (
                <li key={choice.id}>
                  <button
                    type="button"
                    className="sx-connect-ai sx-pressable"
                    data-testid={`create-ai-${choice.id}`}
                    onClick={() => {
                      logInfo('create', 'create.route_opened', `Opened the ${choice.label} steps.`, { ai: choice.id })
                      setAi(choice.id)
                    }}
                  >
                    <span className="sx-connect-mark">
                      <img src={choice.mark} alt="" width={26} height={26} />
                    </span>
                    <span className="sx-connect-ai-text">
                      <span className="sx-connect-ai-name">{choice.label}</span>
                      <span className="sx-connect-ai-via">
                        {last === choice.id ? 'The one you used last' : CONNECT_ROUTES[choice.id].via}
                      </span>
                    </span>
                    <ChevronRight className="sx-connect-ai-go" size={18} strokeWidth={2} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
            <div className="sx-connect-have">
              <p className="sx-connect-have-words">
                <strong>Already set up?</strong> Ask your AI for a course, then bring it here.
              </p>
              <PasteBack ai={last ?? 'chatgpt'} quiet {...paste} />
            </div>
          </m.div>
        ) : (
          <m.div key={`route-${ai}`} className="sx-connect-view" {...slide}>
            <Route ai={ai} onBack={() => setAi(null)} {...paste} />
          </m.div>
        )}
      </AnimatePresence>
    </div>
  )
}

interface PasteProps {
  topic: string
  /** On the Create page, which the pop-up can cover. */
  onPage: boolean
  writer: MessageWriter
  store: DraftStore
  onNavigate: (path: string) => void
  onDone?: () => void
}

function Route({ ai, onBack, ...paste }: PasteProps & { ai: AiName; onBack: () => void }) {
  const route = CONNECT_ROUTES[ai]
  const choice = aiChoice(ai)
  const back = useRef<HTMLButtonElement>(null)
  const [copied, setCopied] = useState(false)
  const [opened, setOpened] = useState(false)
  const [held, setHeld] = useState<string | null>(null)
  const topic = paste.topic.trim()

  useEffect(() => {
    back.current?.focus({ preventScroll: true })
  }, [])

  function copy() {
    const instructions = paste.writer.first(STANDING)
    void copyText(instructions, 'create').then(result => {
      if (result === 'copied') {
        logInfo('create', 'create.instructions_copied', 'Copied the instructions.', { ai, length: instructions.length })
        setCopied(true)
        setHeld(null)
        return
      }
      logWarn('create', 'create.copy_refused', 'The browser did not copy the instructions.', { ai })
      setHeld(instructions)
    })
  }

  return (
    <div className="sx-connect-route" data-testid={`create-route-${ai}`}>
      <div className="sx-connect-route-head">
        <button ref={back} type="button" className="sx-connect-back sx-pressable" onClick={onBack}>
          <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" />
          All AIs
        </button>
        <span className="sx-connect-route-name">
          <span className="sx-connect-mark is-small">
            <img src={choice.mark} alt="" width={18} height={18} />
          </span>
          {choice.label}
        </span>
      </div>

      <ol className="sx-connect-steps">
        <Step
          n={1}
          done={copied}
          title="Copy Syntax's instructions"
          detail={`They teach ${choice.label} how to write a course you can do.`}
        >
          <button type="button" className="sx-connect-action sx-pressable" data-testid="create-copy-instructions" onClick={copy}>
            {copied ? <Check size={16} strokeWidth={2.4} aria-hidden="true" /> : <Copy size={16} strokeWidth={2} aria-hidden="true" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </Step>
        {held && (
          <li className="sx-connect-held">
            <HeldMessage text={held} say="The browser did not copy them, so they are selected below." />
          </li>
        )}
        <Step n={2} done={opened} title={route.make.title} detail={route.make.detail}>
          <a
            className="sx-connect-action sx-pressable"
            href={route.openHref}
            target="_blank"
            rel="noreferrer"
            data-testid="create-open-ai"
            onClick={() => {
              rememberAi(ai)
              setOpened(true)
              logInfo('create', 'create.ai_opened', `Opened ${choice.label}.`, { ai })
            }}
          >
            Open
            <ExternalLink size={15} strokeWidth={2} aria-hidden="true" />
          </a>
        </Step>
        <Step n={3} title={route.paste.title} detail={route.paste.detail} />
        <Step
          n={4}
          title={route.ask.title}
          detail={topic ? `${route.ask.detail.replace(' and say what you want to learn.', ', and ask for:')} ${topic}` : route.ask.detail}
        />
        <Step n={5} title="Bring the course here" detail="Copy what it writes, then press Paste.">
          <PasteBack ai={ai} {...paste} />
        </Step>
      </ol>

      <p className="sx-connect-fallback">{route.fallback}</p>
    </div>
  )
}

function Step({
  n,
  title,
  detail,
  done = false,
  children,
}: {
  n: number
  title: string
  detail: string
  done?: boolean
  children?: ReactNode
}) {
  return (
    <li className="sx-connect-step" data-done={done || undefined}>
      <span className="sx-connect-num" aria-hidden="true">
        {done ? <Check size={14} strokeWidth={2.6} /> : n}
      </span>
      <span className="sx-connect-words">
        <span className="sx-connect-step-title">{title}</span>
        <span className="sx-connect-step-detail">{detail}</span>
      </span>
      {children}
    </li>
  )
}

/**
 * Takes a course the AI wrote: from the clipboard when the browser allows it, otherwise from a box
 * the learner pastes into (a phone asks for a long press). A paste anywhere on the page works too.
 */
function PasteBack({
  ai,
  topic,
  onPage,
  writer,
  store,
  onNavigate,
  onDone,
  quiet = false,
}: PasteProps & { ai: AiName; quiet?: boolean }) {
  const box = useRef<HTMLTextAreaElement>(null)
  const [showBox, setShowBox] = useState(false)
  const [busy, setBusy] = useState(false)
  const [say, setSay] = useState<string | null>(null)
  const [fix, setFix] = useState<string | null>(null)
  const acceptRef = useRef<(text: string) => void>(() => {})
  const label = aiChoice(ai).label

  function accept(text: string) {
    if (busy || !text.trim()) return
    setSay(null)
    setFix(null)
    if (isOwnMessage(text, writer.first(STANDING))) {
      logInfo('create', 'create.own_message_pasted', 'Pasted the instructions instead of a course.', { ai })
      setSay(`Those are Syntax's instructions. Paste them into ${label}, then copy the course it writes.`)
      return
    }
    setBusy(true)
    const answer = writer.read(text)
    if (!answer.ok) {
      logWarn('create', 'create.answer_refused', answer.say, { why: answer.why, ai })
      setSay(answer.say)
      setFix(answer.fixMessage)
      setBusy(false)
      return
    }
    const ask: Ask = { ...STANDING, words: topic.trim() }
    const draft = store.start(ask, ai)
    const saved = store.save({ ...draft, course: answer.course, changedAt: Date.now() })
    setBusy(false)
    if (!saved.ok) {
      logWarn('create', 'create.storage_full', saved.say, { ai })
      setSay(saved.say)
      return
    }
    rememberAi(ai)
    logInfo('create', 'create.answer_ok', `Opened ${answer.course.name}.`, {
      id: draft.id,
      ai,
      pages: answer.course.lessons.reduce((sum, lesson) => sum + lesson.pages.length, 0),
      mended: answer.mended.length,
    })
    onDone?.()
    onNavigate(`/create/course/${encodeURIComponent(draft.id)}`)
  }

  acceptRef.current = accept

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      if (onPage && isCreateOpen()) return
      const target = event.target
      // A field the learner types in keeps its own paste.
      if (
        target instanceof HTMLElement &&
        target !== box.current &&
        target.matches('input, textarea:not([readonly]), [contenteditable]')
      ) {
        return
      }
      const text = event.clipboardData?.getData('text/plain')
      if (!text) return
      event.preventDefault()
      acceptRef.current(text)
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [onPage])

  async function fromClipboard() {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
        const text = await navigator.clipboard.readText()
        if (text.trim()) {
          accept(text)
          return
        }
      }
    } catch (err) {
      logWarn('create', 'create.paste_unread', 'The page could not read the clipboard by itself.', {
        error: err instanceof Error ? err.message : String(err),
      })
    }
    setShowBox(true)
    window.requestAnimationFrame(() => box.current?.focus())
  }

  function copyFix() {
    if (!fix) return
    void copyText(fix, 'create').then(result => {
      if (result !== 'copied') return
      logInfo('create', 'create.fix_copied', 'Copied a fix for the AI.', { ai })
      setSay(`Copied. Paste it into the same chat in ${label}, then bring the new course here.`)
      setFix(null)
    })
  }

  return (
    <>
      <button
        type="button"
        className={quiet ? 'sx-connect-action sx-pressable' : 'sx-connect-action is-main sx-pressable'}
        data-testid="create-paste-button"
        disabled={busy}
        onClick={() => void fromClipboard()}
      >
        <ClipboardPaste size={16} strokeWidth={2} aria-hidden="true" />
        Paste
      </button>
      {(showBox || say || fix) && (
        <div className="sx-connect-paste">
          {showBox && (
            <textarea
              ref={box}
              className="sx-create-paste-box"
              data-testid="create-paste"
              aria-label="Paste the course here"
              placeholder="Press and hold here, then choose Paste."
              onChange={event => {
                // Some phone keyboards insert the clipboard without a paste event: take a whole course at once.
                const text = event.target.value
                if (text.trim().length < 40) return
                event.target.value = ''
                accept(text)
              }}
            />
          )}
          {say && (
            <p className="sx-connect-say" role="status">
              {say}
            </p>
          )}
          {fix && (
            <button type="button" className="sx-connect-action sx-pressable" data-testid="create-copy-fix" onClick={copyFix}>
              <Copy size={16} strokeWidth={2} aria-hidden="true" />
              Copy a Fix
            </button>
          )}
        </div>
      )}
    </>
  )
}
