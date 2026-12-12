import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import { copyText } from '../core/copyText'
import { logInfo, logWarn } from '../core/log'
import { AI_CHOICES, rememberAi, rememberedAi } from './ai'
import type { AiName, Ask, DraftStore, MessageWriter } from './contract'
import { HeldMessage } from './HeldMessage'
import { writeHandoff } from './handoff'
import { usePrefersReducedMotion } from './useMedia'

const PLACEHOLDERS = [
  'Photosynthesis, for my test on Friday',
  'Beat my friend at chess',
  'How loans really work',
  'Why the sky is blue',
  'The French Revolution, for class tomorrow',
]

// Pressing one writes it into the box, so a first-timer sees what a good ask looks like.
const EXAMPLES = ['Photosynthesis, for my test on Friday', 'Beat my friend at chess', 'How loans really work']

const WHO: { id: Ask['who']; label: string }[] = [
  { id: 'me', label: 'Me' },
  { id: 'friend', label: 'A Friend' },
  { id: 'class', label: 'My Class' },
]

const LENGTH: { id: Ask['length']; label: string }[] = [
  { id: 'ten-minutes', label: '10 Minutes' },
  { id: 'half-hour', label: 'Half an Hour' },
  { id: 'unit', label: 'A Whole Unit' },
]

export function StartScreen({
  topic,
  title = 'What Do You Want to Learn?',
  lead = 'Say it like you would to a friend.',
  writer,
  store,
  onNavigate,
  onTyping,
}: {
  topic: string
  title?: string
  lead?: string
  writer: MessageWriter
  store: DraftStore
  onNavigate: (path: string) => void
  onTyping: (active: boolean, words: string) => void
}) {
  const reduced = usePrefersReducedMotion()
  const box = useRef<HTMLTextAreaElement>(null)
  const [words, setWords] = useState(topic)
  const [who, setWho] = useState<Ask['who']>('me')
  const [length, setLength] = useState<Ask['length']>('half-hour')
  const [hint, setHint] = useState(0)
  const [hintOn, setHintOn] = useState(true)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [held, setHeld] = useState<string | null>(null)
  const [picked, setPicked] = useState<AiName>(() => rememberedAi() ?? 'chatgpt')
  const hasWords = words.trim().length > 0
  const ready = hasWords && !busy
  const pickedLabel = (AI_CHOICES.find(item => item.id === picked) ?? AI_CHOICES[0]).label

  useEffect(() => {
    if (topic && topic !== words) setWords(topic)
    // Fill the box when a door brings words in. Typing after that is kept.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topic])

  useEffect(() => {
    const el = box.current
    if (!el) return
    el.focus()
    const end = el.value.length
    el.setSelectionRange(end, end)
    fit(el)
  }, [])

  useEffect(() => {
    // The changing hint runs only while the box is empty; it is never seen otherwise.
    if (reduced || hasWords) return
    const timer = window.setInterval(() => {
      setHintOn(false)
      window.setTimeout(() => {
        setHint(value => (value + 1) % PLACEHOLDERS.length)
        setHintOn(true)
      }, 280)
    }, 4800)
    return () => window.clearInterval(timer)
  }, [reduced, hasWords])

  function onWords(next: string) {
    setWords(next)
    onTyping(true, next)
  }

  // Enter does what pressing the chosen AI does. Shift Enter still makes a new line.
  function onAskKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
    event.preventDefault()
    if (ready) choose(picked)
  }

  function fillExample(example: string) {
    onWords(example)
    logInfo('create', 'create.example_used', 'Used an example.', { example })
    const el = box.current
    if (!el) return
    window.requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(example.length, example.length)
      fit(el)
    })
  }

  function choose(ai: AiName) {
    const trimmed = words.trim()
    if (!trimmed || busy) return
    setBusy(true)
    setProblem(null)
    setHeld(null)
    setPicked(ai)
    const ask: Ask = { words: trimmed, who, length }
    const message = writer.first(ask)
    const choice = AI_CHOICES.find(item => item.id === ai) ?? AI_CHOICES[0]
    const popup = window.open(choice.href, '_blank')
    if (popup) popup.opener = null
    const blocked = popup === null
    void copyText(message, 'create').then(copied => {
      rememberAi(ai)
      const draft = store.start(ask, ai)
      const saved = store.save({ ...draft, ask, ai })
      setBusy(false)
      if (!saved.ok) {
        logWarn('create', 'create.storage_full', saved.say, { ai })
        setProblem(saved.say)
        setHeld(message)
        return
      }
      const didCopy = copied === 'copied'
      if (!didCopy) {
        logWarn('create', 'create.copy_refused', 'The browser did not copy the message.', { ai, length: message.length })
      } else {
        logInfo('create', 'create.message_copied', 'Copied the message for the learner.', { ai, length: message.length })
      }
      if (blocked) logWarn('create', 'create.tab_blocked', 'The new tab was blocked.', { ai })
      if (!didCopy || blocked) writeHandoff({ draftId: draft.id, copied: didCopy, blocked, message })
      logInfo('create', 'create.draft_started', 'Started a course.', { id: draft.id, ai })
      onTyping(false, trimmed)
      onNavigate(`/create/waiting/${encodeURIComponent(draft.id)}`)
    })
  }

  const reveal = reduced
    ? { initial: false as const, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0 } }
    : {
        initial: { opacity: 0, y: 12 },
        animate: { opacity: 1, y: 0 },
        exit: { opacity: 0, y: 8, transition: { duration: 0.14 } },
        transition: { duration: 0.32, ease: [0.22, 1, 0.36, 1] as const },
      }

  return (
    <div className="sx-create-screen sx-create-start" data-testid="create-start">
      <header className="sx-create-head">
        <h1 className="sx-create-title">{title}</h1>
        {lead && <p className="sx-create-lead">{lead}</p>}
      </header>

      <m.div layout className={hintOn ? 'sx-create-ask' : 'sx-create-ask is-hint-off'} layoutId="create-ask" data-testid="create-ask">
        <textarea
          ref={box}
          className="sx-create-ask-input"
          aria-label="What do you want to learn"
          placeholder={PLACEHOLDERS[hint]}
          value={words}
          rows={2}
          enterKeyHint="go"
          maxLength={600}
          onChange={event => {
            onWords(event.target.value)
            fit(event.target)
          }}
          onKeyDown={onAskKey}
        />
      </m.div>

      <AnimatePresence mode="wait" initial={false}>
        {!hasWords ? (
          <m.div key="examples" className="sx-create-examples" {...reveal}>
            <span className="sx-create-examples-label" id="create-examples-label">Or try one</span>
            <div className="sx-create-chips" role="group" aria-labelledby="create-examples-label">
              {EXAMPLES.map(example => (
                <button
                  key={example}
                  type="button"
                  className="sx-create-chip sx-create-example sx-pressable"
                  data-testid="create-example"
                  onClick={() => fillExample(example)}
                >
                  {example}
                </button>
              ))}
            </div>
          </m.div>
        ) : (
          <m.div key="choices" className="sx-create-choices" {...reveal}>
            <p className="sx-create-enter" aria-live="polite">
              Press Enter to make it with {pickedLabel}, or choose below.
            </p>

            <div className="sx-create-choice">
              <span className="sx-create-choice-label" id="create-for-label">It's For</span>
              <div className="sx-create-chips" role="group" aria-labelledby="create-for-label">
                {WHO.map(option => (
                  <button
                    key={option.id}
                    type="button"
                    className="sx-create-chip sx-pressable"
                    aria-pressed={who === option.id}
                    onClick={() => setWho(option.id)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="sx-create-choice">
              <span className="sx-create-choice-label" id="create-length-label">Length</span>
              <div className="sx-create-chips" role="group" aria-labelledby="create-length-label">
                {LENGTH.map(option => (
                  <button
                    key={option.id}
                    type="button"
                    className="sx-create-chip sx-pressable"
                    aria-pressed={length === option.id}
                    onClick={() => setLength(option.id)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            <h2 className="sx-create-section" id="create-make-label">Make It With</h2>
            <div className="sx-create-ais" id="create-make" role="group" aria-labelledby="create-make-label">
              {AI_CHOICES.map(choice => (
                <button
                  key={choice.id}
                  type="button"
                  className="sx-create-key sx-create-ai"
                  data-testid={`create-ai-${choice.id}`}
                  data-last={picked === choice.id || undefined}
                  aria-pressed={picked === choice.id}
                  disabled={!ready}
                  onClick={() => choose(choice.id)}
                >
                  <img src={choice.mark} alt="" width={24} height={24} />
                  {choice.label}
                </button>
              ))}
            </div>
            <p className="sx-create-note">Syntax writes a message for it. You paste it there, then bring the answer back.</p>
          </m.div>
        )}
      </AnimatePresence>

      {problem && <p className="sx-create-say" role="alert">{problem}</p>}
      {held && <HeldMessage text={held} say="The message is selected below, so you can copy it by hand." />}
    </div>
  )
}

function fit(el: HTMLTextAreaElement) {
  el.style.height = '0px'
  el.style.height = `${Math.max(104, Math.min(el.scrollHeight, 320))}px`
}
