import { useEffect, useId, useRef, useState, type CSSProperties } from 'react'
import { Menu as MenuIcon, RotateCcw, Volume2, VolumeX, X } from 'lucide-react'
import { canDrawPage, judgeFor, renderPage, taskFor } from '../../course/pages'
import { EMPTY_ANSWER, type PageAnswer, type PageDriver } from '../../course/pageTypes'
import { markCourseLessonFinished, recordCourseProgressOpened, type SiteCourse, type SiteCoursePage } from '../../courses'
import { logInfo, logWarn } from '../../core/log'
import { Rich } from '../parts/core/Rich'
import { Sema } from '../../sema/Sema'
import { MenuItem, MenuPanel, MenuSeparator } from '../../ui/menu'
import { StateBlock } from '../../ui/state'
import '../lessonShell.css'
import { changedPages, clearPlace, loadPlace, pageSignature, savePlace } from './persist'
import {
  buttonOf,
  elapsedMs,
  fillOf,
  formatSpent,
  isRepeat,
  pagePlace,
  progressOf,
  reduceLoop,
  restoreLoop,
  warmWord,
  type LoopAction,
  type LoopPage,
  type LoopPhase,
  type LoopState,
} from './reduce'
import { playLessonSound } from './sound'
import './loop.css'

export interface LessonLoopProps {
  course: SiteCourse
  lessonId: string
  lessonName: string
  soundOn?: boolean
  onSoundChange?: (next: boolean) => void
  onNavigate: (path: string) => void
  onClose: () => void
  /** Where Close leads: the course, or the page the lesson was opened from. */
  closePath?: string
  onNotice?: (message: string) => void
}

function pagesOf(lessonPages: readonly SiteCoursePage[] | undefined, lessonId: string): SiteCoursePage[] {
  if (lessonPages && lessonPages.length > 0) return [...lessonPages]
  return [{ id: `${lessonId}-explore`, kind: 'graph', input: { graph: lessonId } }]
}

function describe(pages: readonly SiteCoursePage[]): LoopPage[] {
  return pages.map(page => ({
    id: page.id,
    graded: judgeFor(page) !== null,
    drawable: canDrawPage(page.kind),
  }))
}

function paint(phase: LoopPhase, answer: PageAnswer): PageAnswer {
  if (phase === 'right') return { ...answer, evaluation: 'correct', canCheck: false }
  if (phase === 'reveal') return { ...answer, evaluation: 'revealed', canCheck: false }
  if (phase === 'hint') return { ...answer, evaluation: 'incorrect-retry', canCheck: false }
  if (phase === 'ask') return { ...answer, evaluation: 'unsubmitted' }
  return answer
}

export function LessonLoop({
  course,
  lessonId,
  lessonName,
  soundOn = true,
  onSoundChange,
  onNavigate,
  onClose,
  onNotice,
  closePath,
}: LessonLoopProps) {
  const lesson = course.lessons.find(item => item.id === lessonId)
  const docs = pagesOf(lesson?.pages, lessonId)
  const described = describe(docs)
  const [signatures] = useState(() => Object.fromEntries(docs.map(page => [page.id, pageSignature(page)])) as Record<string, string>)
  const lessonIndex = course.lessons.findIndex(item => item.id === lessonId)
  const nextLesson = lessonIndex >= 0 ? course.lessons[lessonIndex + 1] ?? null : null
  const alreadyFinished = course.progress.completedLessonIds.includes(lessonId)
  const coursePath = `/course/${encodeURIComponent(course.id)}`

  const [opening] = useState(() => {
    const saved = loadPlace(course.id, lessonId)
    const now = Date.now()
    const changed = changedPages(saved?.signatures, signatures)
    const restored = restoreLoop(described, saved?.state ?? null, now, changed)
    // After an edit, answers are kept only for pages that are still there and unchanged:
    // an old answer could lock a new page.
    const kept = saved !== null && restored.startedAt !== now
    const answers = kept
      ? Object.fromEntries(Object.entries(saved.answers).filter(([id]) => signatures[id] !== undefined && !changed.has(id)))
      : {}
    if (saved !== null && (changed.size > 0 || !kept)) {
      logInfo('lesson', 'lesson.place_carried', kept ? 'This lesson changed. Kept what still holds.' : 'This lesson changed. Starting it again.', {
        courseId: course.id,
        lessonId,
        changed: changed.size,
      })
    }
    return { state: restored, answers }
  })
  const [state, setState] = useState<LoopState>(opening.state)
  const [answers, setAnswers] = useState<Record<string, PageAnswer>>(opening.answers)
  const [menuOpen, setMenuOpen] = useState(false)
  const stateRef = useRef(state)
  const answersRef = useRef(answers)
  const soundRef = useRef(soundOn)
  const driverRef = useRef<PageDriver | null>(null)
  const menuRef = useRef<HTMLButtonElement>(null)
  const menuId = useId()
  stateRef.current = state
  answersRef.current = answers
  soundRef.current = soundOn

  const dispatch = (action: LoopAction): LoopState => {
    const next = reduceLoop(stateRef.current, action)
    if (next === stateRef.current) return next
    stateRef.current = next
    setState(next)
    savePlace(course.id, lessonId, { state: next, answers: answersRef.current, signatures })
    return next
  }

  const writeAnswer = (pageId: string, next: PageAnswer) => {
    const saved = { ...answersRef.current, [pageId]: next }
    answersRef.current = saved
    setAnswers(saved)
    savePlace(course.id, lessonId, { state: stateRef.current, answers: saved, signatures })
  }

  useEffect(() => {
    const initial = stateRef.current
    for (const id of initial.skipped) {
      const page = docs.find(item => item.id === id)
      logWarn('lesson', 'lesson.page_skipped', 'Skipped a page this version cannot show.', {
        courseId: course.id,
        lessonId,
        pageId: id,
        ...(page ? { kind: page.kind } : {}),
      })
    }
    if (initial.phase === 'empty') {
      logWarn('lesson', 'lesson.none_to_show', `No page in "${lessonName}" can be shown.`, {
        courseId: course.id,
        lessonId,
      })
      onNotice?.('This lesson cannot be shown yet. Go back and try another.')
    } else if (initial.skipped.length === 1) {
      onNotice?.('One page could not be shown. The lesson continues.')
    } else if (initial.skipped.length > 1) {
      onNotice?.('Some pages could not be shown. The lesson continues.')
    }
    // Logged once for this lesson. A later render must not repeat the notice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [course.id, lessonId])

  useEffect(() => {
    const onLeave = () => savePlace(course.id, lessonId, { state: stateRef.current, answers: answersRef.current })
    window.addEventListener('pagehide', onLeave)
    return () => window.removeEventListener('pagehide', onLeave)
  }, [course.id, lessonId])

  const page = docs.find(item => item.id === state.order[state.index]) ?? null
  const answer = page ? answers[page.id] ?? EMPTY_ANSWER : EMPTY_ANSWER
  const judge = page ? judgeFor(page) : null

  useEffect(() => {
    if (!page || !judge || state.phase !== 'ask') return
    dispatch({ type: 'can-check', value: judge.canCheck(page, answer) })
    // dispatch reads the latest state from a ref. Each kind keeps its answer in its own field, so the whole answer is watched.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page?.id, JSON.stringify(answer), state.phase])

  const finishLesson = () => {
    markCourseLessonFinished(course.id, lessonId, course.lessons.length)
    logInfo('navigation', 'course.lesson_finished', `Finished lesson "${lessonName}".`, {
      courseId: course.id,
      lessonId,
    })
    playLessonSound('finish', soundRef.current)
  }

  const press = () => {
    const now = stateRef.current
    const current = docs.find(item => item.id === now.order[now.index]) ?? null
    const currentAnswer = current ? answersRef.current[current.id] ?? EMPTY_ANSWER : EMPTY_ANSWER
    const button = buttonOf(now, Boolean(nextLesson))
    if (button === 'Check') {
      if (!current || !now.canCheck) return
      const currentJudge = judgeFor(current)
      if (!currentJudge) return
      if (currentJudge.isRight) {
        const right = currentJudge.isRight(current, currentAnswer)
        const before = now.mastered.length
        const next = dispatch({ type: 'check', outcome: right ? 'right' : 'wrong', now: Date.now() })
        writeAnswer(current.id, paint(next.phase, currentAnswer))
        playLessonSound(right ? 'correct' : 'wrong', soundRef.current)
        if (right && next.mastered.length > before) playLessonSound('progress', soundRef.current)
        return
      }
      const driver = driverRef.current
      driver?.check()
      const reading = driver?.read()
      const standing = reading?.standing
      const outcome = standing === 'right' ? 'right' : standing === 'wrong-retry' || standing === 'wrong-final' ? 'wrong' : 'undecided'
      const note = reading?.note ?? null
      const before = now.mastered.length
      const next = dispatch({ type: 'check', outcome, now: Date.now(), note })
      if (next.phase === 'reveal') driver?.showAnswer()
      writeAnswer(current.id, paint(next.phase, { ...currentAnswer, note }))
      if (outcome === 'right' || outcome === 'wrong') {
        playLessonSound(outcome === 'right' ? 'correct' : 'wrong', soundRef.current)
        if (outcome === 'right' && next.mastered.length > before) playLessonSound('progress', soundRef.current)
      }
      return
    }
    if (button === 'Try Again') {
      driverRef.current?.retry()
      dispatch({ type: 'try-again' })
      if (current) {
        const kept = judgeFor(current)?.retry?.(current, currentAnswer) ?? currentAnswer
        writeAnswer(current.id, { ...kept, evaluation: 'unsubmitted' })
      }
      playLessonSound('press', soundRef.current)
      return
    }
    if (button === 'Continue') {
      const next = dispatch({ type: 'continue', now: Date.now() })
      if (next.phase === 'done') finishLesson()
      else playLessonSound('press', soundRef.current)
      return
    }
    if (button === 'Next Lesson' && nextLesson) {
      recordCourseProgressOpened(course.id, nextLesson.id)
      onNavigate(`/course/${encodeURIComponent(course.id)}/lesson/${encodeURIComponent(nextLesson.id)}`)
      return
    }
    if (button === 'Finish Course' || button === 'Back') onNavigate(coursePath)
  }

  const pressRef = useRef(press)
  pressRef.current = press
  const docsRef = useRef(docs)
  docsRef.current = docs

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (menuOpen) return
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, [contenteditable="true"]')) return
      const now = stateRef.current
      const current = docsRef.current.find(item => item.id === now.order[now.index]) ?? null
      if (/^[1-9]$/.test(event.key) && current?.kind === 'choose-one' && now.phase === 'ask') {
        const choices = (current.input as { choices?: { id: string }[] }).choices ?? []
        const choice = choices[Number(event.key) - 1]
        if (!choice) return
        event.preventDefault()
        event.stopPropagation()
        writeAnswer(current.id, { selected: choice.id, evaluation: 'unsubmitted' })
        playLessonSound('select', soundRef.current)
        return
      }
      if (event.key !== 'Enter' || event.repeat) return
      // A keypad key keeps Enter, so a keyboard can type. Everywhere else Enter is the main button.
      if (target?.closest('.sx-part button')) return
      event.preventDefault()
      event.stopPropagation()
      pressRef.current()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [menuOpen, lessonId])

  const button = buttonOf(state, Boolean(nextLesson))
  const progress = progressOf(state)
  const place = pagePlace(state)
  const repeat = isRepeat(state)
  const fraction = fillOf(state)
  const bar = barCopy(state.phase, page, answer, state.aside)
  const showBar = bar !== null

  const restart = () => {
    setMenuOpen(false)
    answersRef.current = {}
    setAnswers({})
    clearPlace(course.id, lessonId)
    dispatch({ type: 'restart', pages: described, now: Date.now() })
    logInfo('navigation', 'course.lesson_restarted', `Started "${lessonName}" over.`, {
      courseId: course.id,
      lessonId,
    })
  }

  const fresh =
    state.index === 0 &&
    state.misses === 0 &&
    state.mastered.length === 0 &&
    !state.aside &&
    (state.phase === 'ask' || state.phase === 'read' || state.phase === 'empty')

  return (
    <section
      className="sx-lesson-shell sx-loop"
      data-testid="page-lesson-remake"
      data-phase={state.phase}
      data-mark={state.phase === 'right' ? 'right' : state.phase === 'hint' || state.phase === 'reveal' ? 'wrong' : undefined}
      aria-label={lessonName}
      onClick={event => {
        const choice = (event.target as HTMLElement).closest('.sx-page-choice')
        if (choice && !choice.hasAttribute('disabled')) playLessonSound('select', soundOn)
      }}
    >
      <header className="sx-lesson-navigation">
        <a
          href={`#${closePath ?? coursePath}`}
          className="sx-lesson-close"
          aria-label="Close"
          title="Close"
          data-testid="remake-back-course"
          onClick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            event.preventDefault()
            onClose()
          }}
        >
          <X size={18} strokeWidth={2} aria-hidden="true" />
        </a>
        <div
          className="sx-loop-track"
          role="progressbar"
          aria-label="Lesson progress"
          aria-valuemin={0}
          aria-valuemax={progress.max}
          aria-valuenow={progress.now}
          aria-valuetext={state.phase === 'done' ? 'Lesson complete' : `Page ${place.index + 1} of ${place.count}`}
          data-testid="lesson-page-bar"
          style={{ '--sx-loop-p': fraction } as CSSProperties}
        >
          <div className="sx-loop-fill" />
        </div>
        <div className="sx-lesson-nav-actions">
          <span className="sx-lesson-sema" aria-hidden="true">
            <Sema size={26} state="idle" interactive={false} decorative={true} />
          </span>
          <div className="sx-lesson-menu-wrap">
            <button
              ref={menuRef}
              type="button"
              className="sx-lesson-menu-btn"
              aria-label="Lesson menu"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-controls={menuOpen ? menuId : undefined}
              data-testid="lesson-menu"
              onClick={() => setMenuOpen(open => !open)}
            >
              <MenuIcon size={20} strokeWidth={2} aria-hidden="true" />
            </button>
            <MenuPanel
              open={menuOpen}
              onClose={restoreFocus => {
                setMenuOpen(false)
                if (restoreFocus) requestAnimationFrame(() => menuRef.current?.focus())
              }}
              id={menuId}
              ariaLabel="Lesson menu"
              align="end"
              anchorRef={menuRef}
              testId="lesson-menu-panel"
            >
              <MenuItem
                icon={soundOn ? <Volume2 size={16} strokeWidth={2} /> : <VolumeX size={16} strokeWidth={2} />}
                hint={soundOn ? 'On' : 'Off'}
                onSelect={() => onSoundChange?.(!soundOn)}
                testId="lesson-menu-sounds"
              >
                Sounds
              </MenuItem>
              <MenuItem icon={<RotateCcw size={16} strokeWidth={2} />} disabled={fresh} onSelect={restart} testId="lesson-menu-restart">
                Start Over
              </MenuItem>
              <MenuSeparator />
              <MenuItem
                icon={<X size={16} strokeWidth={2} />}
                onSelect={() => {
                  setMenuOpen(false)
                  onClose()
                }}
                testId="lesson-menu-close"
              >
                Close Lesson
              </MenuItem>
            </MenuPanel>
          </div>
        </div>
      </header>

      <div className="sx-loop-stage">
        <div className="sx-loop-column">
          {state.phase === 'empty' ? (
            <StateBlock
              art="not-found"
              title="This lesson cannot be shown."
              description="This version of Syntax cannot show its pages yet. Go back and try another lesson."
              primaryAction={{ label: 'Go Back', onClick: onClose, testId: 'lesson-back-course' }}
            />
          ) : state.phase === 'done' ? (
            <div className="sx-loop-end" data-testid="lesson-end">
              <Sema size={112} state="celebrate" interactive={false} decorative={false} />
              <h1>
                {state.graded.length === 0
                  ? 'You finished this lesson.'
                  : `${state.firstRight.length} of ${state.graded.length} right the first time`}
              </h1>
              <p>{formatSpent(elapsedMs(state, Date.now()))}</p>
              <p>{nextLesson ? `Next: ${nextLesson.name}` : 'You finished this course.'}</p>
            </div>
          ) : page ? (
            <>
              <p className="sx-loop-task" data-testid="lesson-task">
                {repeat ? "Let's Try That One Again" : taskFor(page)}
              </p>
              <div className="sx-loop-page" key={`${page.id}-${state.index}`} data-testid="lesson-page" data-kind={page.kind}>
                {renderPage(page, {
                  answer,
                  setAnswer: next => writeAnswer(page.id, next),
                  driver: driverRef,
                })}
              </div>
            </>
          ) : null}
        </div>
      </div>

      {state.phase === 'empty' ? null : (
        <div className="sx-loop-dock">
          <div className={showBar ? 'sx-loop-bar is-up' : 'sx-loop-bar'} data-tone={bar?.tone} aria-hidden={showBar ? undefined : true}>
            {bar ? (
              <div className="sx-loop-bar-copy" role="status">
                <p className="sx-loop-cheer"><Rich text={bar.title} /></p>
                {bar.body ? (
                  <p className="sx-loop-why" data-testid={bar.tone === 'hint' ? 'page-hint' : 'page-why'}>
                    <Rich text={bar.body} />
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
          <button
            type="button"
            className="sx-loop-go"
            data-testid={button === 'Finish Course' ? 'lesson-finish' : 'lesson-action'}
            data-label={button}
            disabled={button === 'Check' && !state.canCheck}
            onClick={press}
          >
            <span>{button}</span>
          </button>
        </div>
      )}
    </section>
  )
}

function barCopy(
  phase: LoopPhase,
  page: SiteCoursePage | null,
  answer: PageAnswer,
  aside: string | null,
): { title: string; body: string; tone: 'right' | 'hint' | 'reveal' | 'quiet' } | null {
  if (phase === 'ask' && aside) return { title: 'Not counted', body: aside, tone: 'quiet' }
  if (!page) return null
  const judge = judgeFor(page)
  if (phase === 'right') return { title: warmWord(page.id), body: judge?.why(page, answer) ?? '', tone: 'right' }
  if (phase === 'hint') return { title: 'Not quite', body: judge?.hint(page, answer) || 'Have another look, then try again.', tone: 'hint' }
  if (phase === 'reveal') {
    const words = judge?.rightWords(page, answer) ?? ''
    const why = judge?.why(page, answer) ?? ''
    return { title: words ? `The answer: ${words}` : 'Here is the answer', body: why, tone: 'reveal' }
  }
  return null
}
