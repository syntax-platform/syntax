// What the lesson says back, in the shelf under the page. The spoken region is there from the start, so a
// screen reader hears the title and then the reason.
import { memo, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Eye, Info, Lightbulb, RotateCw, Check } from 'lucide-react'
import { repliesOf, type LessonReading, type PageDoc } from '@syntax-platform/course'
import { logWarn } from '../../core/log'
import { Rich } from '../parts/core/Rich'
import { siteLessonTypes } from '../../course/lessonTypes'
import { plain } from '@syntax-platform/course/parts/core/text'

type NoteTone = 'right' | 'wrong' | 'shown' | 'quiet'
export interface NoteWords { tone: NoteTone; title: string; body: string; /** What the board already shows, for who cannot see it. */ heard?: string; icon: 'tick' | 'turn' | 'eye' | 'lamp' | 'info' }

const NO_HINT = "That's not it. Read the question once more."
const COMES_BACK = "You'll see this one again at the end."
const SHORT = 24
/** A few words with a capital of their own read wrong inside a title: "The Answer Is A fast shake". */
const PHRASE = /^\p{Lu}\S*\s/u

/** The words for where the page stands, or null when there is nothing to say. */
export function noteFor(reading: Pick<LessonReading, 'phase' | 'note' | 'rightWords' | 'canCheck' | 'hint' | 'page' | 'why'>): NoteWords | null {
  const { phase, note, rightWords, canCheck, hint, page } = reading
  if (!page) return null
  const asks = siteLessonTypes.get(page.kind)?.question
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

/** Longer words are nearly always taller, and maths or a break can change that for one or two. */
const MEASURED = 3
const replies = new WeakMap<PageDoc, NoteWords[]>()

/** The replies of a page that can be its tallest: the answer with its reason, and the longest things it says before that. */
export function longestReplies(page: PageDoc | undefined): NoteWords[] {
  if (!page) return []
  let notes = replies.get(page)
  if (notes) return notes
  notes = []
  const question = siteLessonTypes.get(page.kind)?.question
  try {
    if (question && (question.graded?.(page.input) ?? true)) {
      const before = { page, phase: 'hint' as const, note: '', rightWords: '', canCheck: false, hint: null, why: '' }
      const said = repliesOf(question, page).slice(0, MEASURED)
      notes = [
        { ...before, phase: 'reveal' as const, rightWords: question.rightWords(page.input), why: question.why(page.input) },
        ...(said.length ? said.map(note => ({ ...before, note })) : [before]),
      ].flatMap(at => noteFor(at) ?? [])
    }
  } catch (error) {
    logWarn('lesson', 'lesson.replies_unknown', String(error), { pageId: page.id, kind: page.kind })
  }
  replies.set(page, notes)
  return notes
}

const ICONS = { tick: Check, turn: RotateCw, eye: Eye, lamp: Lightbulb, info: Info }

export const Words = memo(function Words({ words, seen, marks }: { words: NoteWords; seen: boolean; marks?: ReactNode }) {
  const Icon = ICONS[words.icon]
  const later = words.body.endsWith(COMES_BACK)
  return (
    <>
      <p className="sx-lesson-said-title">
        <span className="sx-lesson-sign" aria-hidden="true"><Icon strokeWidth={3} /></span>
        <Rich text={words.title} />
        {marks}
      </p>
      {seen && words.heard ? <p className="sx-page-said">{words.heard}.</p> : null}
      {words.body ? (
        <p className="sx-lesson-said-body" data-testid={!seen ? undefined : words.tone === 'wrong' ? 'page-hint' : 'page-why'}>
          <Rich text={later ? words.body.slice(0, -COMES_BACK.length) : words.body} />
          {later ? <span className="sx-lesson-later">{COMES_BACK}</span> : null}
        </p>
      ) : null}
    </>
  )
})

/** The page's tallest replies at the width they will have, never seen: fit.ts keeps their place free. The first is silence. */
export const ReplyRuler = memo(function ReplyRuler({ notes }: { notes: readonly NoteWords[] }) {
  if (!notes.length) return null
  return (
    <div className="sx-lesson-ruler" aria-hidden="true">
      <div className="sx-lesson-note" data-empty="" />
      {notes.map((words, i) => (
        <div className="sx-lesson-note" key={i} data-tone={words.tone}><div className="sx-lesson-say"><div className="sx-lesson-said"><Words words={words} seen={false} /></div></div></div>
      ))}
    </div>
  )
})

export interface NoteProps {
  words: NoteWords | null
  /** Changes with each thing said, so the words arrive again. The spoken region itself stays. */
  saying: string
  /** One thing to press beside the title: Show Answer, or Next Hint. */
  link: { label: string; press: () => void } | null
}

export const Note = memo(function Note({ words, saying, link }: NoteProps) {
  const said = useRef<HTMLDivElement>(null)
  const [cut, setCut] = useState(false)
  /** What was opened: the next thing said is short again. */
  const [opened, setOpened] = useState('')
  const open = opened === saying
  useLayoutEffect(() => {
    const body = said.current?.querySelector<HTMLElement>('.sx-lesson-said-body')
    if (!body || open) return setCut(was => open && was)
    const over = () => body.scrollHeight > body.clientHeight + 2
    // Evenly broken lines can take one more than they need: only what is still too long with full lines is cut.
    body.style.removeProperty('text-wrap')
    if (over()) body.style.setProperty('text-wrap', 'wrap')
    setCut(over())
  }, [saying, words?.body, open])
  return (
    <div className="sx-lesson-note" data-empty={words ? undefined : ''}>
      <div className="sx-lesson-say" data-open={open || undefined} data-cut={(cut && !open) || undefined}>
        <div ref={said} className="sx-lesson-said" role="status" data-testid="lesson-note" data-link={link ? '' : undefined} tabIndex={open ? 0 : undefined}>
          {words ? <Words key={saying} words={words} seen /> : null}
        </div>
        {words && (cut || open) ? (
          <button type="button" className="sx-lesson-more-words" data-testid="lesson-expand" aria-expanded={open} onClick={() => setOpened(open ? '' : saying)}>{open ? 'Show Less' : 'Expand'}</button>
        ) : null}
        {link ? (
          <button type="button" className="sx-lesson-link" data-testid={link.label === 'Show Answer' ? 'lesson-show-answer' : 'lesson-next-hint'} onClick={link.press}>{link.label}</button>
        ) : null}
      </div>
    </div>
  )
})
