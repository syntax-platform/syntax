// "Try one": a real Syntax question, played by the same player the lessons use, with Sema beside it
// reacting to how it goes. The planets in the hero pick which subject is shown.
import { useCallback, useEffect, useState, type CSSProperties } from 'react'
import { buildFromTilesPart } from '../../site/lesson/parts/build-from-tiles'
import { keypadPart } from '../../site/lesson/parts/keypad'
import { Player } from '../../site/lesson/parts/player/Player'
import type { ProblemReading } from '../../site/lesson/parts/core/problem'
import { dark, light } from '../../site/lesson/parts/core/tokens'
import { useColorMode } from '../../site/core/theme/colorMode'
import { Planet } from '../../site/ui/planet'
import { PixelSema, type PixelSemaState } from '../../site/sema/pixel/PixelSema'
import type { SemaExpressionName } from '../../site/sema/bloub'
import { Reveal } from '../shared/Reveal'
import { SemaBoundary } from '../shared/SemaBoundary'
import { useOnScreen } from '../shared/useMotion'
import { BandSky } from './HeroSky'
import { SUBJECTS, type Subject } from './subjects'
import { WORKED_QUESTIONS } from './workedQuestions'
import '../../site/lesson/parts/core/base.css'
import '../../site/lesson/parts/player/player.css'
import '../../site/lesson/parts/build-from-tiles/tiles.css'
import '../../site/lesson/parts/keypad/keypad.css'
import 'katex/dist/katex.min.css'

export interface TryOneProps {
  subject: Subject
  onSubject: (subject: Subject) => void
  /** Where Start Learning goes for this visitor (links.ts, startLearningUrl). */
  startUrl: string
}

type Mood = 'waiting' | 'right' | 'wrong' | 'shown'

const SEMA_FOR: Record<Mood, { state: PixelSemaState; expression: SemaExpressionName; line: string }> = {
  waiting: { state: 'idle', expression: 'attentive', line: "No rush. Answer when you're ready." },
  right: { state: 'celebrate', expression: 'excited', line: "That's right! Every lesson is questions like this one." },
  wrong: { state: 'nudge', expression: 'curious', line: 'Close. Check the hint and try once more.' },
  shown: { state: 'nodding', expression: 'neutral', line: "Now you've seen how it works out." },
}

export function moodOf(reading: ProblemReading): Mood {
  if (reading.standing === 'right') return 'right'
  if (reading.standing === 'wrong-retry' || reading.standing === 'wrong-final') return 'wrong'
  if (reading.standing === 'shown') return 'shown'
  return 'waiting'
}

function themeVars(mode: 'light' | 'dark'): CSSProperties {
  const tokens = mode === 'dark' ? dark : light
  return Object.fromEntries(Object.entries(tokens).map(([name, value]) => [`--${name}`, value])) as CSSProperties
}

export function TryOne({ subject, onSubject, startUrl }: TryOneProps) {
  const { resolved } = useColorMode()
  const [mood, setMood] = useState<Mood>('waiting')
  const [round, setRound] = useState(0)
  const [bandRef, bandOn] = useOnScreen<HTMLElement>()

  useEffect(() => {
    setMood('waiting')
  }, [subject.question])

  const onChange = useCallback((reading: ProblemReading) => setMood(moodOf(reading)), [])
  const sema = SEMA_FOR[mood]
  const input = WORKED_QUESTIONS[subject.question] as never

  return (
    <section
      className="lp-section lp-try lp-blue"
      id="try"
      aria-labelledby="try-title"
      ref={bandRef}
      data-live={bandOn || undefined}
    >
      <BandSky />
      <div className="lp-section-inner lp-try-grid">
        <div className="lp-try-copy">
          <Reveal className="lp-head">
            <h2 id="try-title" className="lp-h2">
              Try a question from a real lesson
            </h2>
            <p className="lp-sub">
              Pick a subject and answer it here. It runs on the same player as the lessons, and nothing is saved.
            </p>
          </Reveal>
          <div className="lp-chips" role="tablist" aria-label="Pick a subject">
            {SUBJECTS.map(s => (
              <button
                key={s.category}
                type="button"
                role="tab"
                aria-selected={s.category === subject.category}
                className="lp-chip"
                onClick={() => onSubject(s)}
              >
                <Planet category={s.category} size={20} initials="none" paused={true} ariaLabel="" />
                {s.name}
              </button>
            ))}
          </div>
          <div className="lp-try-sema" aria-live="polite">
            <span className="lp-try-sema-art" aria-hidden="true">
              <SemaBoundary>
                <PixelSema size={88} state={sema.state} expression={sema.expression} decorative={true} followCursor={true} />
              </SemaBoundary>
            </span>
            <p className="lp-bubble" data-mood={mood}>
              {sema.line}
            </p>
          </div>
          {mood === 'right' && (
            <p className="lp-try-next">
              <a className="lp-btn lp-btn-primary" href={startUrl}>
                <span className="lp-btn-face">Start Learning</span>
              </a>
              <button type="button" className="lp-text-btn" onClick={() => setRound(r => r + 1)}>
                Try It Again
              </button>
            </p>
          )}
        </div>
        <Reveal className="lp-try-window" delay={120}>
          <div data-kind={subject.kind}>
            <div className="lp-try-window-bar" aria-hidden="true">
              <Planet category={subject.category} size={22} initials="none" paused={true} ariaLabel="" />
              <span>{subject.name}</span>
              <span className="lp-try-window-ask">{subject.ask}</span>
            </div>
            <div className="sx lp-try-player" style={themeVars(resolved)}>
              {subject.kind === 'keypad' ? (
                <Player
                  key={`${subject.question}-${round}`}
                  part={keypadPart}
                  input={input}
                  id={subject.question}
                  onChange={onChange}
                />
              ) : (
                <Player
                  key={`${subject.question}-${round}`}
                  part={buildFromTilesPart}
                  input={input}
                  id={subject.question}
                  onChange={onChange}
                />
              )}
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
