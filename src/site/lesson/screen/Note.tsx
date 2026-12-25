// What the lesson says back, in the shelf under the page. The spoken region is there from the start, so a
// screen reader hears the title and then the reason.
import { Fragment } from 'react'
import { Eye, Info, Lightbulb, RotateCw, Check } from 'lucide-react'
import type { LessonReading } from '@syntax-platform/course'
import { Rich } from '../parts/core/Rich'
import { plain } from '@syntax-platform/course/parts/core/text'

type NoteTone = 'right' | 'wrong' | 'shown' | 'quiet'
export interface NoteWords { tone: NoteTone; title: string; body: string; /** What the board already shows, for who cannot see it. */ heard?: string; icon: 'tick' | 'turn' | 'eye' | 'lamp' | 'info' }

const FIRST: Record<string, string> = {
  'choose-one': 'Pick an Answer First',
  'choose-many': 'Pick an Answer First',
  'match-pairs': 'Match Every Pair First',
  'fill-gaps': 'Fill Every Gap First',
  'put-in-order': 'Finish the Order First',
  'build-from-tiles': 'Fill the Space First',
  keypad: 'Type an Answer First',
  plot: 'Move It First',
  'change-and-see': 'Change Something First',
  'solve-clues': 'Fill Every Place First',
  'write-code': 'Write Some Code First',
}
const NO_HINT = "That's not it. Read the question once more."
const COMES_BACK = "You'll see this one again at the end."
const SHORT = 24
/** A few words with a capital of their own read wrong inside a title: "Yes, A fast shake". */
const PHRASE = /^\p{Lu}\S*\s/u
/** Kinds whose answer has several parts. A list of them reads wrong inside a title: "Yes, 9, 20, 45%". */
const PARTS = new Set(['fill-gaps', 'choose-many', 'put-in-order', 'match-pairs', 'solve-clues'])

/** The first step of a puzzle. One that rests on many clues says what it finds and which clue to start with, no more. */
function wayIn(why: string): string {
  const step = why.split('\n')[0]!
  const clues = step.match(/“[^”]+”/g) ?? []
  const found = /^[^:]*:[^.“]*\.(?:\*\*)?/.exec(step)?.[0]
  return `The way in: ${clues.length > 2 && found ? `${found} Start with ${clues[0]}.` : step}`
}

/** The words for where the page stands, or null when there is nothing to say. */
export function noteFor(reading: LessonReading): NoteWords | null {
  const { phase, note, why, rightWords, canCheck, hint, page } = reading
  if (!page) return null
  const words = rightWords ? plain(rightWords) : ''
  const answer = rightWords && words.length <= SHORT && !PHRASE.test(words) && !(PARTS.has(page.kind) && /, | and /.test(words)) ? rightWords : ''
  // Somebody who worked a puzzle out needs the first step of it, not all of them over their board.
  if (phase === 'right' && page.kind === 'solve-clues') return { tone: 'right', icon: 'tick', title: 'Yes', body: wayIn(why) }
  if (phase === 'right') return { tone: 'right', icon: 'tick', title: answer && !/^(yes|no|true|false)$/i.test(words) ? `Yes, ${answer}` : 'Yes', body: why || note }
  if (phase === 'hint') return { tone: 'wrong', icon: 'turn', title: 'Not Yet', body: note || hint || NO_HINT }
  if (phase === 'reveal') {
    if (page.kind === 'solve-clues') return { tone: 'shown', icon: 'eye', title: "Here's the Answer", body: `${wayIn(why)}\n${COMES_BACK}` }
    const next = why?.includes('\n') ? '\n' : ' '
    return { tone: 'shown', icon: 'eye', title: answer ? `The Answer Is ${answer}` : "Here's the Answer", body: `${why}${next}${COMES_BACK}`.trim(), heard: answer ? undefined : words }
  }
  if (phase !== 'ask' || !note) return null
  return canCheck
    ? { tone: 'quiet', icon: 'info', title: "That Isn't Counted", body: note }
    : { tone: 'quiet', icon: 'info', title: FIRST[page.kind] ?? 'Answer First', body: '' }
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
                <p className="sx-lesson-said-body" data-long={words.body.length > 130 || undefined} data-testid={words.tone === 'wrong' ? 'page-hint' : 'page-why'}><Rich text={words.body} /></p>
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
