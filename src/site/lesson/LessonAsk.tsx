import { useRef, useState, type KeyboardEvent } from 'react'
import { Button } from '../ui/action'

/**
 * The first question a lesson asks. One choice, then Check.
 * The check stays put. A wrong try shows a hint and keeps the answer hidden.
 * A second wrong try says why. Nothing is judged until Check is pressed.
 */

interface Ask {
  prompt: string
  choices: ReadonlyArray<{ id: string; label: string }>
  answer: string
  hint: string
  why: string
}

const CHOICE = (id: string, label: string) => ({ id, label })

const ASKS: Record<string, Ask> = {
  'cm-1': {
    prompt: 'You travel 4, then 6 more. How far have you gone?',
    choices: [CHOICE('10', '10'), CHOICE('4', '4'), CHOICE('2', '2')],
    answer: '10',
    hint: 'Add the two parts of the trip. Neither part is the whole distance.',
    why: '4 and 6 are parts of one trip, so the distance is 10.',
  },
  'cm-2': {
    prompt: 'A trip of 10 takes 2 units of time. What is the average speed?',
    choices: [CHOICE('5', '5'), CHOICE('12', '12'), CHOICE('20', '20')],
    answer: '5',
    hint: 'Average speed is distance divided by time, not added and not multiplied.',
    why: '10 divided by 2 is 5.',
  },
  'cm-3': {
    prompt: 'Which curve is steeper?',
    choices: [
      CHOICE('rise', 'The one that rises more for the same step across'),
      CHOICE('long', 'The one that is drawn longer'),
      CHOICE('high', 'The one that starts higher'),
    ],
    answer: 'rise',
    hint: 'Steepness is how much it rises for one step across, not how long or how high it starts.',
    why: 'The steeper curve rises more for the same step across.',
  },
  'cm-4': {
    prompt: 'Which of these is a turning point?',
    choices: [CHOICE('peak', 'A peak'), CHOICE('flat', 'A flat stretch'), CHOICE('climb', 'A straight climb')],
    answer: 'peak',
    hint: 'A turning point is where the curve changes direction.',
    why: 'A peak is where the curve stops rising and starts falling.',
  },
  'cm-5': {
    prompt: 'The area under a speed graph is a measure of what?',
    choices: [CHOICE('distance', 'Distance'), CHOICE('speed', 'Speed'), CHOICE('time', 'Time')],
    answer: 'distance',
    hint: 'Speed times time is distance. The area is that product.',
    why: 'The area under a speed graph is the distance travelled.',
  },
  'cm-6': {
    prompt: 'The speed is increasing. What is that called?',
    choices: [
      CHOICE('accel', 'Acceleration'),
      CHOICE('turn', 'A turning point'),
      CHOICE('still', 'Standing still'),
    ],
    answer: 'accel',
    hint: 'A change in speed has its own name. Standing still is a speed of zero.',
    why: 'An increasing speed is acceleration.',
  },
  'cm-7': {
    prompt: 'A path that bends is which of these?',
    choices: [CHOICE('curve', 'A curve'), CHOICE('point', 'A single point'), CHOICE('flat', 'A flat line')],
    answer: 'curve',
    hint: 'A bend is not a single point, and a flat line does not bend.',
    why: 'A path that bends is a curve.',
  },
  'cm-8': {
    prompt: 'Distance, speed, and acceleration belong where?',
    choices: [
      CHOICE('one', 'In one picture of the same trip'),
      CHOICE('apart', 'In three subjects that never meet'),
      CHOICE('straight', 'Only on a road that never bends'),
    ],
    answer: 'one',
    hint: 'They are three ways of looking at one trip, bends included.',
    why: 'Distance, speed, and acceleration describe the same trip.',
  },
}

function fallbackAsk(lessonName: string): Ask {
  return {
    prompt: `You opened “${lessonName}”. The lesson waits until you try. What do you press when you want it checked?`,
    choices: [
      CHOICE('check', 'Check'),
      CHOICE('skip', 'Skip the question'),
      CHOICE('reveal', 'Show the answer first'),
    ],
    answer: 'check',
    hint: 'You answer first. The check comes after, and the answer stays hidden until then.',
    why: 'Check is the one press. Nothing is judged before you ask.',
  }
}

export function askForLesson(lessonId: string | null, lessonName: string): Ask {
  if (lessonId && ASKS[lessonId]) return ASKS[lessonId]
  return fallbackAsk(lessonName)
}

export function LessonAsk({
  lessonId,
  lessonName,
  onContinue,
  onPassed,
}: {
  lessonId: string | null
  lessonName: string
  /** A right answer: the same button moves on. A miss does not. */
  onContinue?: () => void
  /** The page is done. The lesson's bar fills. Moving on is still Continue. */
  onPassed?: () => void
}) {
  const ask = askForLesson(lessonId, lessonName)
  const [picked, setPicked] = useState<string | null>(null)
  const [tries, setTries] = useState(0)
  const [note, setNote] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [passed, setPassed] = useState(false)
  const choicesRef = useRef<HTMLDivElement>(null)

  function moveChoice(key: string) {
    const ids = ask.choices.map(choice => choice.id)
    if (ids.length === 0) return
    const current = picked == null ? -1 : ids.indexOf(picked)
    let next = current
    if (key === 'ArrowDown' || key === 'ArrowRight') next = current < 0 ? 0 : (current + 1) % ids.length
    else if (key === 'ArrowUp' || key === 'ArrowLeft') next = current < 0 ? ids.length - 1 : (current - 1 + ids.length) % ids.length
    else if (key === 'Home') next = 0
    else if (key === 'End') next = ids.length - 1
    else return
    const id = ids[next]
    if (!id) return
    setPicked(id)
    choicesRef.current?.querySelector<HTMLButtonElement>(`[data-choice="${id}"]`)?.focus()
  }

  function onChoiceKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (done) return
    if (!['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    moveChoice(event.key)
  }

  function check() {
    if (!picked || done) return
    if (picked === ask.answer) {
      setPassed(true)
      setDone(true)
      setNote(ask.why)
      onPassed?.()
      return
    }
    const next = tries + 1
    setTries(next)
    setNote(next >= 2 ? ask.why : ask.hint)
    if (next >= 2) setDone(true)
  }

  return (
    <div className="sx-lesson-ask" data-testid="lesson-ask">
      <p className="sx-remake-notice">{ask.prompt}</p>
      <div
        ref={choicesRef}
        className="sx-lesson-choices"
        role="radiogroup"
        aria-label={ask.prompt}
        onKeyDown={onChoiceKeyDown}
      >
        {ask.choices.map(choice => {
          const tabbable = (picked ?? ask.choices[0]?.id) === choice.id
          return (
            <button
              key={choice.id}
              type="button"
              role="radio"
              aria-checked={picked === choice.id}
              className="sx-lesson-choice"
              data-choice={choice.id}
              data-testid={`lesson-choice-${choice.id}`}
              tabIndex={done || !tabbable ? -1 : 0}
              disabled={done}
              onClick={() => setPicked(choice.id)}
            >
              {choice.label}
            </button>
          )
        })}
      </div>
      <p className="sx-lesson-verdict" role="status" data-testid="lesson-verdict">
        {note ?? ''}
      </p>
      <div className="sx-lesson-check">
        <Button
          variant="primary"
          data-testid="lesson-check"
          disabled={passed ? false : !picked || done}
          onClick={passed ? () => onContinue?.() : check}
        >
          {passed ? 'Continue' : done ? 'Checked' : 'Check'}
        </Button>
      </div>
    </div>
  )
}
