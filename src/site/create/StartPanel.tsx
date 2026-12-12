import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Plus, X } from 'lucide-react'
import { copyText } from '../core/copyText'
import { logInfo, logWarn } from '../core/log'
import { AI_CHOICES, rememberAi, rememberedAi } from './ai'
import type { AiName, Ask, DraftStore, MessageWriter } from './contract'
import { HeldMessage } from './HeldMessage'
import { writeHandoff } from './handoff'

/**
 * How to make a course with the AI a learner already has: pick it, and Syntax copies a message for it.
 * Typing what it is about is optional, because the AI asks them in the chat when they did not.
 * The same panel is the Create pop-up and the top of the Create page.
 */
export function StartPanel({
  topic,
  heading,
  writer,
  store,
  onNavigate,
  onStarted,
}: {
  topic: string
  /** The page's own large title. The pop-up has its title in its header instead. */
  heading?: string
  writer: MessageWriter
  store: DraftStore
  onNavigate: (path: string) => void
  onStarted?: () => void
}) {
  const field = useRef<HTMLInputElement>(null)
  const [words, setWords] = useState(topic)
  const [writing, setWriting] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [held, setHeld] = useState<string | null>(null)
  const [picked, setPicked] = useState<AiName>(() => rememberedAi() ?? 'chatgpt')
  const trimmed = words.trim()

  useEffect(() => {
    setWords(topic)
  }, [topic])

  useEffect(() => {
    if (writing) field.current?.focus()
  }, [writing])

  function onFieldKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
    event.preventDefault()
    choose(picked)
  }

  function choose(ai: AiName) {
    if (busy) return
    setBusy(true)
    setProblem(null)
    setHeld(null)
    setPicked(ai)
    const ask: Ask = { words: trimmed, who: 'me', length: 'half-hour' }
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
      if (didCopy) {
        logInfo('create', 'create.message_copied', 'Copied the message for the learner.', { ai, length: message.length })
      } else {
        logWarn('create', 'create.copy_refused', 'The browser did not copy the message.', { ai, length: message.length })
      }
      if (blocked) logWarn('create', 'create.tab_blocked', 'The new tab was blocked.', { ai })
      if (!didCopy || blocked) writeHandoff({ draftId: draft.id, copied: didCopy, blocked, message })
      logInfo('create', 'create.draft_started', 'Started a course.', { id: draft.id, ai, words: trimmed.length })
      onStarted?.()
      onNavigate(`/create/waiting/${encodeURIComponent(draft.id)}`)
    })
  }

  return (
    <div className="sx-create-panel" data-testid="create-start">
      {heading && (
        <header className="sx-create-head">
          <h1 className="sx-create-title">{heading}</h1>
          <p className="sx-create-lead">With the AI you already use. No sign in, nothing to install.</p>
        </header>
      )}

      <ol className="sx-create-how">
        <li>
          <span className="sx-create-how-num" aria-hidden="true">1</span>
          <div className="sx-create-how-body">
            <h2 id="create-pick-label">Choose your AI</h2>
            <div className="sx-create-ais" role="group" aria-labelledby="create-pick-label">
              {AI_CHOICES.map(choice => (
                <button
                  key={choice.id}
                  type="button"
                  className="sx-create-key sx-create-ai"
                  data-testid={`create-ai-${choice.id}`}
                  data-last={picked === choice.id || undefined}
                  disabled={busy}
                  onClick={() => choose(choice.id)}
                >
                  <img src={choice.mark} alt="" width={28} height={28} />
                  <span>{choice.label}</span>
                </button>
              ))}
            </div>
            <p className="sx-create-note">Syntax copies a message for it and opens it in a new tab.</p>

            {trimmed && !writing ? (
              <p className="sx-create-about" data-testid="create-about">
                <span className="sx-create-about-label">About</span>
                <span className="sx-create-about-words">{trimmed}</span>
                <button type="button" className="sx-create-about-edit sx-pressable" onClick={() => setWriting(true)}>
                  Change
                </button>
                <button
                  type="button"
                  className="sx-create-about-clear sx-pressable"
                  aria-label="Clear what it is about"
                  onClick={() => setWords('')}
                >
                  <X size={16} strokeWidth={2} aria-hidden="true" />
                </button>
              </p>
            ) : writing ? (
              <input
                ref={field}
                className="sx-create-topic"
                data-testid="create-topic"
                type="text"
                enterKeyHint="go"
                autoComplete="off"
                maxLength={300}
                aria-label="What do you want to learn"
                placeholder="What do you want to learn?"
                value={words}
                onChange={event => setWords(event.target.value)}
                onKeyDown={onFieldKey}
                onBlur={() => setWriting(false)}
              />
            ) : (
              <button
                type="button"
                className="sx-create-topic-open sx-pressable"
                data-testid="create-topic-open"
                onClick={() => setWriting(true)}
              >
                <Plus size={16} strokeWidth={2} aria-hidden="true" />
                Add what it is about (optional)
              </button>
            )}
          </div>
        </li>
        <li>
          <span className="sx-create-how-num" aria-hidden="true">2</span>
          <div className="sx-create-how-body">
            <h2>Paste it there and send it</h2>
            <p>{trimmed ? 'Your AI writes the course.' : 'Your AI asks what you want to learn, then writes the course.'}</p>
          </div>
        </li>
        <li>
          <span className="sx-create-how-num" aria-hidden="true">3</span>
          <div className="sx-create-how-body">
            <h2>Bring the answer back</h2>
            <p>Copy what it made and paste it here. Your course builds itself.</p>
          </div>
        </li>
      </ol>

      {problem && <p className="sx-create-say" role="alert">{problem}</p>}
      {held && <HeldMessage text={held} say="The message is selected below, so you can copy it by hand." />}
    </div>
  )
}
