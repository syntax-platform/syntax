// What a person is asked in the chat before a new course is planned: what they know, and how long it should be. Start
// always works: nobody has to choose anything.
import { useId, useRef, useState } from 'react'
import { answerSaid, asksTwice, EXPERIENCE, EXPERIENCES, LENGTH, QUESTIONS, USUAL_LENGTH, type Experience, type FirstQuestions as Asked, type Length } from '@syntax-platform/course/first-questions'
import { Key } from '../../../ui/key'
import { LengthSlider } from './LengthSlider'
import './firstQuestions.css'

/** Don't Show Again. A chat that keeps nothing asks again the next time. */
const SURE = 'syntax.long-course-sure.v1'
const wasSure = () => { try { return localStorage.getItem(SURE) !== null } catch { return false } }
const staySure = () => { try { localStorage.setItem(SURE, '1') } catch { /* it asks again */ } }

export interface Answer { experience?: Experience; length: Length; said: string }

export function FirstQuestions({ questions, answered, send }: {
  questions: Asked
  /** What was chosen when this chat was open before. */
  answered?: Pick<Answer, 'experience' | 'length'>
  /** Whether the chat took it. */
  send(answer: Answer): Promise<boolean>
}) {
  const { topic, asks } = questions
  const [experience, setExperience] = useState(answered?.experience ?? questions.experience)
  const [length, setLength] = useState<Length>(answered?.length ?? questions.length ?? USUAL_LENGTH)
  /** Start was pressed at a length where it is asked once more. */
  const [asking, setAsking] = useState(false)
  const [never, setNever] = useState(false)
  const [state, setState] = useState<'open' | 'sending' | 'sent' | 'not-sent'>(answered ? 'sent' : 'open')
  const card = useRef<HTMLElement>(null)
  const knowId = useId()
  const longId = useId()
  const sureId = useId()
  const closed = state !== 'open'
  const said = answerSaid({ topic, experience, length })

  const start = async () => {
    setAsking(false)
    setState('sending')
    setState(await send({ experience, length, said }) ? 'sent' : 'not-sent')
  }

  const goBack = () => {
    setAsking(false)
    requestAnimationFrame(() => card.current?.querySelector<HTMLElement>('[role=slider]')?.focus())
  }

  return (
    <article ref={card} className="fq" data-state={state}>
      <div className="fq-in" inert={asking}>
        {asks.includes('experience') ? (
          <section className="fq-card">
            <h2 id={knowId}>{QUESTIONS.experience(topic)}</h2>
            <div className="fq-know" role="group" aria-labelledby={knowId}>
              {EXPERIENCES.map(one => (
                <button key={one} type="button" className="sx-key-tile" data-look={experience === one ? 'picked' : undefined} aria-pressed={experience === one} aria-disabled={closed || undefined}
                  onClick={() => closed || setExperience(experience === one ? undefined : one)}>
                  {EXPERIENCE[one].name}
                </button>
              ))}
            </div>
          </section>
        ) : null}
        {asks.includes('length') ? (
          <LengthSlider value={length} labelledBy={longId} disabled={closed} onPass={setLength} onSettle={setLength}>
            <h2 id={longId}>{QUESTIONS.length}</h2>
            <p className="fq-length" aria-hidden="true">
              <span key={length}><b>{LENGTH[length].name}</b>{length === 'extreme' ? ` (${QUESTIONS.notAdvised})` : ''}</span>
              <em>{LENGTH[length].minutes} min</em>
            </p>
          </LengthSlider>
        ) : null}
        {state === 'sent' ? null : state === 'not-sent' ? (
          <p className="fq-card fq-write" role="status">Write this in the chat: <b>{said}</b></p>
        ) : (
          <Key width="full" disabled={state === 'sending'} onClick={() => (asksTwice(length) && asks.includes('length') && !wasSure() ? setAsking(true) : void start())}>Start</Key>
        )}
      </div>
      {/* On the card and not one of ui/: the chat's frame is only as large as the card, and this page is one small file. */}
      {asking ? (
        <div className="fq-over" onClick={event => { if (event.target === event.currentTarget) goBack() }} onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); goBack() } }}>
          <div className="fq-sure" role="alertdialog" aria-modal="true" aria-label={QUESTIONS.sure} aria-describedby={sureId}>
            <h2>{QUESTIONS.sure}</h2>
            <p id={sureId}>{QUESTIONS.experimental}</p>
            <label><input type="checkbox" checked={never} onChange={event => setNever(event.target.checked)} />Don't Show Again</label>
            <div>
              <Key tone="quiet" width="full" autoFocus onClick={goBack}>Go Back</Key>
              <Key width="full" onClick={() => { if (never) staySure(); void start() }}>I'm Sure</Key>
            </div>
          </div>
        </div>
      ) : null}
    </article>
  )
}
