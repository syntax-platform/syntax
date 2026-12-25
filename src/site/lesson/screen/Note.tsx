// What the lesson says back, in the shelf under the page. The spoken region is there from the start, so a
// screen reader hears the title and then the reason.
import { Fragment } from 'react'
import { Eye, Info, Lightbulb, RotateCw, Check } from 'lucide-react'
import type { LessonReading } from '@syntax-platform/course'
import { Rich } from '../parts/core/Rich'
import { siteCourseKinds } from '../../course/kinds'
import { plain } from '@syntax-platform/course/parts/core/text'

type NoteTone = 'right' | 'wrong' | 'shown' | 'quiet'
export interface NoteWords { tone: NoteTone; title: string; body: string; /** What the board already shows, for who cannot see it. */ heard?: string; icon: 'tick' | 'turn' | 'eye' | 'lamp' | 'info' }

const NO_HINT = "That's not it. Read the question once more."
const COMES_BACK = "You'll see this one again at the end."
const SHORT = 24
/** A few words with a capital of their own read wrong inside a title: "The Answer Is A fast shake". */
const PHRASE = /^\p{Lu}\S*\s/u

/** The words for where the page stands, or null when there is nothing to say. */
export function noteFor(reading: LessonReading): NoteWords | null {
  const { phase, note, rightWords, canCheck, hint, page } = reading
  if (!page) return null
  const asks = siteCourseKinds.get(page.kind)?.question
  const why = asks?.after?.(reading.why) ?? reading.why
  const words = rightWords ? plain(rightWords) : ''
  const answer = rightWords && words.length <= SHORT && !PHRASE.test(words) && !(asks?.inParts && /, | and /.test(words)) ? rightWords : ''
  if (phase === 'right') return { tone: 'right', icon: 'tick', title: 'Correct', body: why || note }
  if (phase === 'hint') return { tone: 'wrong', icon: 'turn', title: 'Not Yet', body: note || hint || NO_HINT }
  if (phase === 'reveal') {
    const next = asks?.after || why?.includes('\n') ? '\n' : ' '
    return { tone: 'shown', icon: 'eye', title: answer ? `The Answer Is ${answer}` : "Here's the Answer", body: `${why}${next}${COMES_BACK}`.trim(), heard: answer ? undefined : words }
  }
  if (phase !== 'ask' || !note) return null
  return canCheck
    ? { tone: 'quiet', icon: 'info', title: "That Isn't Counted", body: note }
    : { tone: 'quiet', icon: 'info', title: asks?.first ?? 'Answer First', body: '' }
}

const ICONS = { tick: Check, turn: RotateCw, eye: Eye, lamp: Lightbulb, info: Info }

export interface NoteProps {
  words: NoteWords | null
  /** Changes with each thing said, so the words arrive again. The spoken region itself stays. */
  saying: string
  /** One thing to press beside the title: Show Answer, or Next Hint. */
  link: { label: string; press: () => void } | null
}

export function Note({ words, saying, link }: NoteProps) {
  const Icon = words ? ICONS[words.icon] : null
  return (
    <div className="sx-lesson-note" data-empty={words ? undefined : ''}>
      <div className="sx-lesson-say">
        <div className="sx-lesson-said" role="status" data-testid="lesson-note" data-link={link ? '' : undefined}>
          {words ? (
            <Fragment key={saying}>
              <p className="sx-lesson-said-title">
                {Icon ? <span className="sx-lesson-sign" aria-hidden="true"><Icon strokeWidth={3} /></span> : null}
                <Rich text={words.title} />
              </p>
              {words.heard ? <p className="sx-page-said">{words.heard}.</p> : null}
              {words.body ? (
                <p className="sx-lesson-said-body" data-testid={words.tone === 'wrong' ? 'page-hint' : 'page-why'}><Rich text={words.body} /></p>
              ) : null}
            </Fragment>
          ) : null}
        </div>
        {link ? (
          <button type="button" className="sx-lesson-link" data-testid={link.label === 'Show Answer' ? 'lesson-show-answer' : 'lesson-next-hint'} onClick={link.press}>{link.label}</button>
        ) : null}
      </div>
    </div>
  )
}
