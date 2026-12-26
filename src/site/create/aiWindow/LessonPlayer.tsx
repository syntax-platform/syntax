// One lesson, playable, at the height it needs: the chat card's body, and a course's own page in Create. It is the
// lesson screen without the screen: the same pages, pieces, verdicts and key, with nothing fixed to a window.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import type { LessonAction, PageDoc } from '@syntax-platform/course'
import { logWarn } from '../../core/log'
import { AnswerTile } from '../../lesson/parts/core/AnswerTile'
import { Rich } from '../../lesson/parts/core/Rich'
import { PassageCard } from '../../lesson/parts/passage/LookBack'
import { TurnFoot } from '../../lesson/parts/passage/TurnFoot'
import { LessonEnd } from '../../lesson/screen/LessonEnd'
import { ownsEnter, spaceGoesOn } from '../../lesson/screen/ownEnter'
import { pageArrives } from '../../lesson/screen/moves'
import { Note, noteFor, type NoteWords } from '../../lesson/screen/Note'
import { Steps } from '../../lesson/screen/Steps'
import { pageContext, renderPage, useCodeButton } from '../../course/pages'
import type { PageTurn, PageWork } from '../../course/pageTypes'
import { dipKey, Key } from '../../ui/key'
import type { Writing } from './cardState'
import { markChanges } from './changes'
import { LessonPlay } from './play'
import { Drawn, WhenBroken } from './WhenBroken'
import '../../lesson/screen/lesson.css'
import './lessonPlayer.css'

export interface LessonPlayerProps {
  /** Changes when another lesson is opened. */
  lessonId: string
  lessonName: string
  pages: readonly PageDoc[]
  /** The page to open. A new number opens that page. */
  at?: number
  /** The AI is still writing this lesson: its newest page is shown and nothing can be answered yet. */
  writing?: Writing | null
  arriving?: boolean
  /** Pages an AI has just changed, as they were, and what to say about it. */
  was?: Readonly<Record<string, PageDoc>>
  changedBy?: string
  /** Where this lesson is in its course. */
  lessonNumber: number
  lessons: number
  onNextLesson?: () => void
  /** What to press when the last lesson is over. */
  end?: { label: string; press: () => void }
  /** What to press on a page of code, where code cannot run. */
  noCode?: { label: string; press: () => void }
  /** Said at the end of a lesson. */
  endNote?: ReactNode
}

const VERDICTS: Record<string, string> = { right: 'right', hint: 'wrong', reveal: 'shown' }
/** The lesson never gets shorter than its tallest page so far, up to this, so a chat does not jump about. */
const HELD = 400

export function LessonPlayer({
  lessonId, lessonName, pages, at = 0, writing = null, arriving = false, was, changedBy, lessonNumber, lessons, onNextLesson, end, noCode, endNote,
}: LessonPlayerProps) {
  const [, redraw] = useState(0)
  const play = useMemo(() => new LessonPlay(pages, at), [lessonId]) // eslint-disable-line react-hooks/exhaustive-deps
  const known = useRef({ pages, at, play, arriving })
  if (known.current.play !== play) known.current = { pages, at, play, arriving }
  if (known.current.pages !== pages) play.setPages(pages)
  if (known.current.at !== at || (known.current.pages !== pages && arriving) || known.current.arriving !== arriving) play.go(at)
  known.current = { pages, at, play, arriving }

  const stage = useRef<HTMLDivElement>(null)
  const column = useRef<HTMLDivElement>(null)
  const key = useRef<HTMLButtonElement>(null)
  const root = useRef<HTMLElement>(null)
  const beforeCheck = useRef<PageWork | null>(null)
  const [turn, setTurn] = useState<PageTurn | null>(null)
  const [host] = useState(() => ({ cue: () => {}, beforeCheck: (work: PageWork | null) => { beforeCheck.current = work }, onTurn: setTurn }))
  const [working, setWorking] = useState(false)
  const [hintAt, setHintAt] = useState<number | null>(null)
  const [showWas, setShowWas] = useState(false)

  const reading = play.read(!!onNextLesson)
  const { page, phase, button, hints } = reading
  const pageKey = `${lessonId}-${page?.id ?? phase}-${reading.visit}${play.standsIn ? '-words' : ''}`
  const old = page && was?.[`${lessonId}/${page.id}`]
  const ended = phase === 'done'

  const send = (action: LessonAction) => {
    play.send(action)
    setHintAt(null)
    redraw(n => n + 1)
    return play.read(!!onNextLesson)
  }
  const open = (index: number) => {
    play.go(index)
    setHintAt(null)
    redraw(n => n + 1)
  }

  const cannotDraw = (error: unknown) => {
    logWarn('lesson', 'lesson.page_not_drawn', String(error), { lessonId, pageId: page?.id })
    if (showWas) return setShowWas(false)
    play.giveUp()
    redraw(n => n + 1)
  }

  const shown = useRef(pageKey)
  useLayoutEffect(() => {
    setShowWas(false)
    if (shown.current === pageKey) return
    shown.current = pageKey
    pageArrives(column.current)
    // Only a person already in the lesson is moved with it: a chat's own typing is never interrupted.
    if (!root.current?.contains(document.activeElement)) return
    const target = column.current?.querySelector<HTMLElement>('.sx-question, .sx-page-prompt, .sx-page-title, .sx-page-text, .sx-leaf[data-open], h1') ?? column.current
    if (target && !target.hasAttribute('tabindex')) target.tabIndex = -1
    target?.focus({ preventScroll: true })
  }, [pageKey])

  // The stage keeps the height of its tallest page.
  useEffect(() => {
    const [box, words] = [stage.current, column.current]
    if (!box || !words || typeof ResizeObserver === 'undefined') return
    let [width, tallest] = [0, 0]
    const watch = new ResizeObserver(([entry]) => {
      const size = entry!.contentRect
      if (size.width !== width) [width, tallest] = [size.width, 0]
      tallest = Math.min(HELD, Math.max(tallest, size.height))
      box.style.setProperty('--held', `${tallest}px`)
    })
    watch.observe(words)
    return () => watch.disconnect()
  }, [lessonId, arriving])

  useEffect(() => (old && !showWas ? markChanges(column.current, old) : undefined), [old, showWas, pageKey])

  /** Code is run by the lesson's own button, and running it is how it is checked. */
  const codeButton = useCodeButton(page)
  const runs = noCode && codeButton === 'Run' ? null : codeButton
  const asks = button === 'Check' || (runs && button === 'Try Again')

  const act = () => {
    const now = play.read(!!onNextLesson)
    if (now.phase === 'done') return onNextLesson ? onNextLesson() : end?.press()
    if (now.button === 'Check') send({ type: 'check' })
    else send({ type: now.button === 'Try Again' ? 'try-again' : 'continue' })
  }
  const press = () => {
    if (working || arriving) return
    if (turn?.next && button === 'Continue') return turn.next()
    // Written code is run before it is judged.
    const work = asks ? beforeCheck.current?.() : null
    if (!work) return act()
    const asked = pageKey
    setWorking(true)
    void work.catch(error => logWarn('lesson', 'lesson.work_failed', String(error), { lessonId, pageId: page?.id })).then(judge => {
      setWorking(false)
      if (judge !== false && shown.current === asked) act()
    })
  }

  const pressKey = () => {
    dipKey(key.current)
    press()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
    const target = event.target as Element
    if (/^[1-9]$/.test(event.key) && !target.closest('input, textarea, [contenteditable="true"]')) {
      const choice = column.current?.querySelectorAll<HTMLButtonElement>('.sx-page-choice')[Number(event.key) - 1]
      if (!choice || choice.disabled || choice.getAttribute('aria-disabled') === 'true') return
      event.preventDefault()
      // A part of a drawing has no click of its own.
      choice.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    } else if (!event.repeat && target !== key.current && ((event.key === 'Enter' && !ownsEnter(target)) || (event.key === ' ' && turn?.place === null && spaceGoesOn(target)))) {
      event.preventDefault()
      dipKey(key.current)
      press()
    }
  }

  const hint = hintAt === null ? undefined : hints[hintAt]
  const words: NoteWords | null = arriving ? null : hint
    ? { tone: 'quiet', icon: 'lamp', title: hints.length > 1 ? `Hint ${hintAt! + 1} of ${hints.length}` : 'Hint', body: hint }
    : noteFor(reading)
  const saying = words ? `${words.icon}-${pageKey}-${reading.misses}-${hintAt ?? ''}` : ''
  const link = hint
    ? hintAt! + 1 < hints.length ? { label: 'Next Hint', press: () => setHintAt(hintAt! + 1) } : null
    : words?.tone === 'wrong' && reading.canShowAnswer ? { label: 'Show Answer', press: () => {
      send({ type: 'show-answer' })
      key.current?.focus({ preventScroll: true })
    } } : null
  const label = arriving ? 'Check' : ended && !onNextLesson ? end?.label : turn?.next && turn.place !== null && button === 'Continue' ? 'Next Page' : runs && asks ? runs : button

  return (
    <section
      ref={root} className="sx-lesson sx-player" data-phase={phase} data-verdict={VERDICTS[phase] ?? ''} data-arriving={arriving || undefined}
      aria-label={lessonName} aria-busy={arriving || undefined} data-testid="lesson-player" onKeyDown={onKeyDown}
    >
      <div className="sx-player-steps">
        <Steps reading={arriving ? asArriving(reading, writing?.at) : reading} />
        {!arriving && (
          <div className="sx-player-jumps">
            {reading.steps.map((step, i) => (
              <button key={step.id} type="button" aria-label={`Go to page ${i + 1}`} aria-current={step.state === 'now' ? 'step' : undefined} onClick={() => open(i)} />
            ))}
          </div>
        )}
      </div>
      <div className="sx-lesson-frame">
        <div className="sx-lesson-stage" ref={stage}>
          <div className="sx-lesson-column" ref={column} inert={arriving}>
            {writing ? <Arriving writing={writing} /> : ended ? (
              <>
                <LessonEnd reading={reading} name={lessonName} pages={pages} finishedLessons={lessonNumber} lessons={lessons} />
                {endNote ? <p className="sx-player-end-note">{endNote}</p> : null}
              </>
            ) : page ? (
              <>
                {old ? (
                  <p className="sx-player-changed" data-testid="page-changed">
                    <span>{changedBy} changed this page</span>
                    <button type="button" className="sx-lesson-quiet" aria-pressed={showWas} onClick={() => setShowWas(is => !is)}>
                      {showWas ? 'See It Now' : 'See Before'}
                    </button>
                  </p>
                ) : null}
                {noCode && page.kind === 'write-code' && codeButton !== 'Check' ? (
                  <p className="sx-player-changed" data-testid="no-code">
                    <span>This chat does not let code run</span>
                    <button type="button" className="sx-lesson-quiet" onClick={noCode.press}>{noCode.label}</button>
                  </p>
                ) : null}
                {play.standsIn ? (
                  <p className="sx-player-changed" data-testid="page-in-words">
                    <span>This page cannot be played here</span>
                    {end ? <button type="button" className="sx-lesson-quiet" onClick={end.press}>{end.label}</button> : null}
                  </p>
                ) : null}
                {reading.repeat ? <p className="sx-sr">One more go at this</p> : null}
                <WhenBroken key={`${pageKey}${showWas ? '-was' : ''}`} then={cannotDraw}>
                <PassageCard pages={pages} page={page} onOpen={open} />
                {old && showWas ? (
                  <div className="sx-lesson-page" key={`${pageKey}-was`} inert data-testid="page-before">
                    <Drawn draw={() => renderPage(old, pageContext(new LessonPlay([old]).read(), () => {}))} />
                  </div>
                ) : (
                  <div className="sx-lesson-page" key={pageKey} data-testid="lesson-page" data-kind={page.kind}>
                    <Drawn draw={() => renderPage(page, pageContext(reading, send, { ...host, earlier: pages.slice(0, Math.max(0, pages.findIndex(item => item.id === page.id))), ...(runs ? { press: pressKey } : {}) }))} />
                  </div>
                )}
                </WhenBroken>
              </>
            ) : arriving ? null : <p className="sx-lesson-end">This lesson has no pages yet.</p>}
          </div>
        </div>
        <div className="sx-lesson-shelf" data-tone={words?.tone}>
          {words ? <div className="sx-lesson-band" key={saying} /> : null}
          <Note words={words} saying={saying} link={link} />
          <TurnFoot turn={turn} />
          {label ? (
            <Key ref={key} tone={phase === 'right' ? 'right' : 'ink'} waiting={arriving || (button === 'Check' && !reading.canCheck && runs !== 'Run')} aria-busy={working || undefined} data-testid="lesson-action" onClick={press}>
              {label}
            </Key>
          ) : null}
          {hints.length > 0 && phase === 'ask' && !words && !arriving ? (
            <button type="button" className="sx-lesson-quiet" data-testid="lesson-hint" onClick={() => setHintAt(0)}>Hint</button>
          ) : null}
          {ended && !onNextLesson ? <button type="button" className="sx-lesson-quiet" onClick={() => send({ type: 'restart' })}>Play Again</button> : null}
        </div>
      </div>
    </section>
  )
}

/** While a lesson arrives, its piece is the page being written. */
function asArriving(reading: ReturnType<LessonPlay['read']>, at = reading.index): ReturnType<LessonPlay['read']> {
  const count = Math.max(reading.count, at + 1)
  return {
    ...reading, count, index: at,
    steps: Array.from({ length: count }, (_, i) => ({ id: reading.steps[i]?.id ?? 'arriving', outcome: 'none', state: i === at ? 'now' : 'todo' })),
  }
}

/** A page whose words are still coming, set as the page will be set. */
function Arriving({ writing }: { writing: Writing }) {
  return (
    <div className="sx-lesson-page" data-testid="page-arriving">
      <div className={writing.kind === 'text' ? 'sx-page-text' : 'sx-page-prompt'}>
        {writing.words.map((words, i) => <p key={i}><Rich text={words} /></p>)}
      </div>
      {writing.choices.length ? (
        <div className="sx-one"><div className="sx-page-choices" data-in={1}>
          {writing.choices.map((label, i) => <AnswerTile key={i} role="radio" look={undefined} testId={`arriving-choice-${i}`} checked={false} onPress={() => {}} label={label} />)}
        </div></div>
      ) : null}
    </div>
  )
}
