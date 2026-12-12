import { useEffect, useId, useRef, useState, type CSSProperties } from 'react'
import { Menu as MenuIcon, RotateCcw, Volume2, VolumeX, X } from 'lucide-react'
import { canDrawPage, pageContext, renderPage, taskFor } from '../../course/pages'
import { LessonEngine, motionPage, DESIGNED_GRAPHS, type DesignedGraph, type LessonAction, type LessonReading } from '@syntax-platform/course'
import { siteCourseKinds } from '../../course/kinds'
import { recordCourseProgressOpened, type SiteCourse } from '../../courses'
import { logInfo, logWarn } from '../../core/log'
import { Rich } from '../parts/core/Rich'
import { Sema } from '../../sema/Sema'
import { MenuItem, MenuPanel, MenuSeparator } from '../../ui/menu'
import { StateBlock } from '../../ui/state'
import '../lessonShell.css'
import { deviceProgress } from '../../courses/progress'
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
  const lessonIndex = course.lessons.findIndex(item => item.id === lessonId)
  const nextLesson = lessonIndex >= 0 ? course.lessons[lessonIndex + 1] ?? null : null
  const coursePath = `/course/${encodeURIComponent(course.id)}`

  const [player] = useState(() => {
    const pages = lesson?.pages?.length ? lesson.pages :
      [motionPage(lessonId + '-explore', Object.hasOwn(DESIGNED_GRAPHS, lessonId) ? lessonId as DesignedGraph : 'cm-1')]
    const progress = deviceProgress(course.id, lessonId, pages, course.lessons.length, onNotice)
    const saved = progress.get(course.id)[lessonId]?.save
    const engine = new LessonEngine(pages, siteCourseKinds, { drawable: canDrawPage, hasNext: !!nextLesson, saved })
    return { progress, engine, last: JSON.stringify(saved) }
  })
  const { engine, progress: store } = player
  const [state, setState] = useState(() => engine.read())
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLButtonElement>(null)
  const menuId = useId()

  const save = (finished = false) => {
    store.set(course.id, lessonId, { save: engine.save(), pageId: engine.read().page?.id, finished })
    player.last = JSON.stringify(store.get(course.id)[lessonId]?.save)
  }

  const send = (action: LessonAction) => {
    const next = engine.send(action)
    setState(next)
    save(next.phase === 'done' && action.type === 'continue')
    return next
  }

  useEffect(() => {
    for (const message of engine.notices) {
      logWarn('lesson', 'lesson.place_carried', message, { courseId: course.id, lessonId })
      onNotice?.(message)
    }
    const initial = engine
    const docs = lesson?.pages ?? []
    for (const id of initial.skipped) {
      const page = docs.find(item => item.id === id)
      logWarn('lesson', 'lesson.page_skipped', 'Skipped a page this version cannot show.', {
        courseId: course.id,
        lessonId,
        pageId: id,
        ...(page ? { kind: page.kind } : {}),
      })
    }
    if (engine.read().phase === 'empty') {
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
    // Leaving only adds the time spent. Another tab, or clearing this device, may have changed the
    // save since, and that newer work wins.
    const onLeave = () => {
      if (JSON.stringify(store.get(course.id)[lessonId]?.save) === player.last) save()
    }
    window.addEventListener('pagehide', onLeave)
    return () => {
      window.removeEventListener('pagehide', onLeave)
      onLeave()
    }
  }, [engine])

  const { page, button, repeat, fill: fraction } = state
  const press = () => {
    const now = engine.read()
    if (now.button === 'Check') {
      if (!now.canCheck) return
      const next = send({ type: 'check' })
      if (next.phase === 'right') {
        playLessonSound('correct', soundOn)
        playLessonSound('progress', soundOn)
      } else if (next.phase === 'ask') {
        logWarn('lesson', 'lesson.not_counted', next.note, { lessonId, pageId: now.page?.id })
      } else playLessonSound('wrong', soundOn)
      return
    }
    if (now.button === 'Try Again' || now.button === 'Continue') {
      const next = send({ type: now.button === 'Try Again' ? 'try-again' : 'continue' })
      playLessonSound(next.phase === 'done' ? 'finish' : 'press', soundOn)
      return
    }
    if (now.button === 'Next Lesson' && nextLesson) {
      recordCourseProgressOpened(course.id, nextLesson.id)
      onNavigate(`/course/${encodeURIComponent(course.id)}/lesson/${encodeURIComponent(nextLesson.id)}`)
    } else onNavigate(coursePath)
  }

  const pressRef = useRef(press)
  pressRef.current = press

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (menuOpen) return
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, [contenteditable="true"]')) return
      if (/^[1-9]$/.test(event.key)) {
        const choice = document.querySelectorAll<HTMLButtonElement>('.sx-loop .sx-page-choice')[Number(event.key) - 1]
        if (choice && !choice.disabled) {
          event.preventDefault()
          choice.click()
        }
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

  const max = Math.max(1, state.graded.length)
  const progress = { max, now: state.phase === 'done' ? max : state.mastered.length }
  const bar = barCopy(state)
  const showBar = bar !== null

  const restart = () => {
    setMenuOpen(false)
    send({ type: 'restart' })
    logInfo('navigation', 'course.lesson_restarted', `Started "${lessonName}" over.`, {
      courseId: course.id,
      lessonId,
    })
  }

  const fresh =
    state.index === 0 &&
    state.misses === 0 &&
    state.mastered.length === 0 &&
    !state.note && !state.canCheck &&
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
          aria-valuetext={state.phase === 'done' ? 'Lesson complete' : `Page ${state.index + 1} of ${state.count}`}
          data-testid="lesson-page-bar"
          style={{ '--sx-loop-p': fraction } as CSSProperties}
        >
          {state.steps.map((sign, i) => (
            <span key={i} className="sx-loop-step" data-sign={state.phase === 'done' && sign === 'now' ? 'first' : sign} title={`Page ${i + 1}`}>
              {sign === 'now' ? i + 1 : sign === 'todo' ? null : sign === 'shown' ? '\u21BB' : '\u2713'}
            </span>
          ))}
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
              <h1>Lesson Finished</h1>
              <div className="sx-loop-facts">
                {state.graded.length === 0 ? null : (
                  <div><strong>{state.firstRight.length} of {state.graded.length}</strong>right first time</div>
                )}
                <div><strong>{formatSpent(state.spent)}</strong>in this lesson</div>
                <div><strong>{lessonIndex + 1} of {course.lessons.length}</strong>lessons reached</div>
              </div>
              <p>{nextLesson ? `Next: ${nextLesson.name}` : 'You finished this course.'}</p>
            </div>
          ) : page ? (
            <>
              <p className="sx-loop-task" data-testid="lesson-task">
                {repeat ? "Let's Try That One Again" : taskFor(page)}
              </p>
              <div className="sx-loop-page" key={`${page.id}-${state.visit}`} data-testid="lesson-page" data-kind={page.kind}>
                {renderPage(page, pageContext(state, send))}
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
          {state.phase === 'hint' ? (
            <button type="button" className="sx-loop-show" data-testid="lesson-show-answer" onClick={() => send({ type: 'show-answer' })}>
              Show Answer
            </button>
          ) : null}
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

function formatSpent(ms: number): string {
  if (ms < 45_000) return 'Less than a minute'
  const minutes = Math.max(1, Math.round(ms / 60_000))
  return minutes === 1 ? '1 minute' : `${minutes} minutes`
}

const WARM = ['Good job', 'Nice', 'Yes', 'Sharp', 'Exactly', 'Lovely', 'Well done', "That's it"] as const

/** Stable for a page, and different from the page beside it. */
function warmWord(pageId: string): string {
  let n = 0
  for (let i = 0; i < pageId.length; i += 1) n = (n + pageId.charCodeAt(i) * (i + 3)) % 997
  return WARM[n % WARM.length]!
}


function barCopy({ phase, page, note, why, rightWords }: LessonReading) {
  if (phase === 'ask' && note) return { title: 'Not counted', body: note, tone: 'quiet' }
  if (!page) return null
  if (phase === 'right') return { title: warmWord(page.id), body: note || why, tone: 'right' }
  if (phase === 'hint') return { title: 'Not quite', body: note || 'Have another look, then try again.', tone: 'hint' }
  if (phase === 'reveal') return { title: rightWords ? `The answer: ${rightWords}` : 'Here is the answer', body: why, tone: 'reveal' }
  return null
}
