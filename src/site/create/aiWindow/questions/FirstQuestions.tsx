// What a person is asked in the chat before a new course is planned: what they know, and how long it should be. Start
// always works: nobody has to choose anything.
import { useId, useRef, useState } from 'react'
import { answerSaid, EXPERIENCE, EXPERIENCES, LENGTH, QUESTIONS, USUAL_LENGTH, type Experience, type FirstQuestions as Asked, type Length } from '@syntax-platform/course/first-questions'
import { Key } from '../../../ui/key'
import { LengthSlider } from './LengthSlider'
import './firstQuestions.css'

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
  /** Where they were before they went all the way. */
  const [shorter, setShorter] = useState<Length>(length === 'extreme' ? 'very-long' : length)
  const [sure, setSure] = useState(!asks.includes('length'))
  const [state, setState] = useState<'open' | 'sending' | 'sent' | 'not-sent'>(answered ? 'sent' : 'open')
  const card = useRef<HTMLElement>(null)
  const knowId = useId()
  const longId = useId()
  const closed = state !== 'open'
  const said = answerSaid({ topic, experience, length })

  const settle = (next: Length) => {
    setLength(next)
    if (next !== 'extreme') { setShorter(next); setSure(false) }
  }
  const start = async () => {
    setState('sending')
    setState(await send({ experience, length, said }) ? 'sent' : 'not-sent')
  }

  const goBack = () => {
    settle(shorter)
    card.current?.querySelector<HTMLElement>('[role=slider]')?.focus()
  }

  return (
    <article ref={card} className="fq" data-state={state}>
      <div className="fq-in">
        {asks.includes('experience') ? (
          <section>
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
          <section>
            <h2 id={longId}>{QUESTIONS.length}</h2>
            <p className="fq-length" aria-hidden="true">
              <strong key={length}>{LENGTH[length].name}</strong>
              <span key={LENGTH[length].minutes}>{LENGTH[length].minutes} min</span>
            </p>
            <LengthSlider value={length} labelledBy={longId} disabled={closed} onPass={setLength} onSettle={settle} />
          </section>
        ) : null}
        {state === 'sent' ? null : state === 'not-sent' ? (
          <p className="fq-write" role="status">Write this in the chat: <b>{said}</b></p>
        ) : length === 'extreme' && !sure ? (
          <div className="fq-sure" role="group" aria-label={QUESTIONS.sure}>
            <p role="status"><b>{QUESTIONS.sure}</b> {QUESTIONS.notAdvised}</p>
            <Key tone="quiet" width="full" onClick={goBack}>Go Back</Key>
            <Key width="full" className="fq-start" onClick={() => setSure(true)}>I'm Sure</Key>
          </div>
        ) : <Key width="full" className="fq-start" autoFocus={sure && length === 'extreme' && !questions.length} disabled={state === 'sending'} onClick={() => void start()}>Start</Key>}
      </div>
    </article>
  )
}
