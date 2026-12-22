// A lesson: the bar, the frame with the page in it, and the shelf at its foot with one button. What the
// learner has done lives in LessonEngine. This file only shows what it reads and sends what is pressed.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { DESIGNED_GRAPHS, LessonEngine, motionPage, type DesignedGraph, type LessonAction } from '@syntax-platform/course'
import { logInfo, logWarn } from '../../core/log'
import { useLab } from '../../core/labs'
import { MedalOverlay } from '../../library/player/MedalOverlay'
import { siteCourseKinds } from '../../course/kinds'
import { canDrawPage, pageContext, renderPage, taskLine } from '../../course/pages'
import { recordCourseProgressOpened, type SiteCourse } from '../../courses'
import { deviceProgress } from '../../courses/progress'
import { dipKey, Key } from '../../ui/key'
import { LessonBar } from './LessonBar'
import { LessonEnd } from './LessonEnd'
import { LessonMenu } from './LessonMenu'
import { Note, noteFor, type NoteWords } from './Note'
import { useFittedPage } from './fit'
import { pageLeaves, pageArrives, showAnswers, useHeldPlace, useKeyboardRoom } from './moves'
import { SiteToaster } from '../../notice/SiteToaster'
import { playLessonSound } from './sound'
import './lesson.css'

export interface LessonScreenProps {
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

/** Where Enter belongs to the thing it is on, not to the main button. */
const OWN_ENTER = 'a[href], .sx-key-tool, .sx-lesson-link, .sx-lesson-quiet, .sx-part button, input, textarea, [contenteditable="true"]'
const OVER = '[role="menu"], [role="dialog"]'
const VERDICTS: Record<string, string> = { right: 'right', hint: 'wrong', reveal: 'shown' }

export function LessonScreen({
  course, lessonId, lessonName, soundOn = true, onSoundChange, onNavigate, onClose, onNotice, closePath,
}: LessonScreenProps) {
  const newLibrary = useLab('newLibrary')
  const [showMedal, setShowMedal] = useState(false)
  const lesson = course.lessons.find(item => item.id === lessonId)
  const lessonIndex = course.lessons.findIndex(item => item.id === lessonId)
  const nextLesson = lessonIndex >= 0 ? course.lessons[lessonIndex + 1] ?? null : null
  const coursePath = `/course/${encodeURIComponent(course.id)}`
  const exitPath = newLibrary ? `/library?course=${encodeURIComponent(course.id)}&lesson=${encodeURIComponent(lessonId)}` : coursePath

  const [player] = useState(() => {
    const pages = lesson?.pages?.length ? lesson.pages :
      [motionPage(lessonId + '-explore', Object.hasOwn(DESIGNED_GRAPHS, lessonId) ? lessonId as DesignedGraph : 'cm-1')]
    const progress = deviceProgress(course.id, lessonId, pages, course.lessons.length, onNotice)
    const saved = progress.get(course.id)[lessonId]?.save
    const engine = new LessonEngine(pages, siteCourseKinds, { drawable: canDrawPage, hasNext: !!nextLesson, saved })
    return { progress, engine, last: JSON.stringify(saved) }
  })
  const { engine, progress: store } = player
  const [reading, setReading] = useState(() => engine.read())
  /** Which of the page's hints is open, or null. */
  const [hintAt, setHintAt] = useState<number | null>(null)
  const [lastHint, setLastHint] = useState(0)
  const [retryFinish, setRetryFinish] = useState(false)
  const lessonRoot = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  useKeyboardRoom(lessonRoot)
  const column = useRef<HTMLDivElement>(null)
  const key = useRef<HTMLElement>(null)

  const { page, phase, button } = reading
  const verdict = VERDICTS[phase] ?? ''
  const ended = phase === 'done'
  const empty = phase === 'empty'
  const pageKey = `${page?.id ?? phase}-${reading.visit}`
  const hintOpen = hintAt !== null
  const openHint = (at: number | null) => {
    setHintAt(at)
    if (at !== null) setLastHint(at)
  }

  const save = (finished = false) => {
    const saved = store.set(course.id, lessonId, { save: engine.save(), pageId: engine.read().page?.id, finished })
    if (finished) setRetryFinish(!saved)
    if (!saved) return
    player.last = JSON.stringify(store.get(course.id)[lessonId]?.save)
  }

  const send = (action: LessonAction) => {
    if (action.type === 'continue') pageLeaves(stage.current, column.current)
    const next = engine.send(action)
    setReading(next)
    // Writing code goes on under an open hint. A pick closes it.
    if (action.type !== 'answer' || next.page?.kind !== 'write-code') setHintAt(null)
    if (action.type === 'continue' || action.type === 'restart') setLastHint(0)
    save(next.phase === 'done' && action.type === 'continue')
    return next
  }

  useEffect(() => {
    for (const message of engine.notices) {
      logWarn('lesson', 'lesson.place_carried', message, { courseId: course.id, lessonId })
    }
    if (engine.notices.length) onNotice?.('This lesson changed. We kept the answers that still fit.')
    for (const id of engine.skipped) {
      const kind = lesson?.pages?.find(item => item.id === id)?.kind
      logWarn('lesson', 'lesson.page_skipped', 'Skipped a page this version cannot show.', {
        courseId: course.id, lessonId, pageId: id, ...(kind ? { kind } : {}),
      })
    }
    if (engine.read().phase === 'empty') {
      logWarn('lesson', 'lesson.none_to_show', `No page in "${lessonName}" can be shown.`, { courseId: course.id, lessonId })
    } else if (engine.skipped.length) {
      onNotice?.(engine.skipped.length === 1
        ? 'One page was left out. The rest of the lesson works.'
        : 'Some pages were left out. The rest of the lesson works.')
    }
    // Said once for this lesson. A later render must not repeat the notice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [course.id, lessonId])

  useEffect(() => {
    // Leaving only adds the time spent. Another tab, or clearing this device, may have changed the
    // save since, and that newer work wins.
    const onLeave = () => {
      // A failed finish must leave the last answer available on reload.
      if (engine.read().phase === 'done') return
      if (JSON.stringify(store.get(course.id)[lessonId]?.save) === player.last) save()
    }
    window.addEventListener('pagehide', onLeave)
    return () => {
      window.removeEventListener('pagehide', onLeave)
      onLeave()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine])

  useFittedPage(stage, column, pageKey)

  // A new page starts at its top, comes in from the right and takes the focus from the button.
  const shown = useRef<string | null>(null)
  useLayoutEffect(() => {
    if (shown.current === pageKey) return
    const changing = shown.current !== null
    shown.current = pageKey
    if (changing) {
      if (stage.current) stage.current.scrollTop = 0
      pageArrives(column.current)
    }
    const keypadSlot = column.current?.querySelector<HTMLElement>('.sx-keypad-slot:not([aria-readonly="true"])')
    const target = keypadSlot
      ?? column.current?.querySelector<HTMLElement>('.sx-page-prompt, .sx-prompt, .sx-page-title, .sx-page-text, h1')
      ?? column.current
    if (target && !target.hasAttribute('tabindex')) target.tabIndex = -1
    target?.focus({ preventScroll: true })
  }, [pageKey])

  useHeldPlace(column, !verdict && !hintOpen && !reading.note, pageKey)
  useLayoutEffect(() => {
    if (verdict || hintOpen) return showAnswers(stage.current, column.current)
  }, [verdict, reading.misses, hintOpen])

  const goNext = () => {
    if (!nextLesson) return onNavigate(exitPath)
    recordCourseProgressOpened(course.id, nextLesson.id)
    onNavigate(`${coursePath}/lesson/${encodeURIComponent(nextLesson.id)}`)
  }

  // Some pages do their own work before they are judged: written code is run. The press waits for it.
  const beforeCheck = useRef<(() => Promise<void> | null) | null>(null)
  const [host] = useState(() => ({
    cue: () => playCue.current(),
    beforeCheck: (work: (() => Promise<void> | null) | null) => { beforeCheck.current = work },
  }))
  const playCue = useRef(() => {})
  playCue.current = () => playLessonSound('select', soundOn)
  const [working, setWorking] = useState(false)

  const press = () => {
    if (working) return
    if (retryFinish) {
      save(true)
      return
    }
    const work = engine.read().button === 'Check' ? beforeCheck.current?.() : null
    if (!work) return act()
    const asked = engine.read()
    setWorking(true)
    void work.catch(error => logWarn('lesson', 'lesson.work_failed', String(error), { lessonId, pageId: asked.page?.id })).then(() => {
      setWorking(false)
      const now = engine.read()
      if (now.page?.id === asked.page?.id && now.visit === asked.visit && now.button === 'Check') act()
    })
  }

  const act = () => {
    const now = engine.read()
    if (now.button === 'Check') {
      const next = send({ type: 'check' })
      if (next.phase === 'right') {
        playLessonSound('correct', soundOn)
        window.setTimeout(() => playLessonSound('progress', soundOn), 180)
      } else if (next.phase === 'hint') playLessonSound('wrong', soundOn)
      else if (next.phase === 'ask') {
        playLessonSound('press', soundOn)
        if (now.canCheck) logWarn('lesson', 'lesson.not_counted', next.note, { lessonId, pageId: now.page?.id })
      }
      return
    }
    if (now.button === 'Try Again' || now.button === 'Continue') {
      const next = send({ type: now.button === 'Try Again' ? 'try-again' : 'continue' })
      playLessonSound(next.phase === 'done' ? 'finish' : 'press', soundOn)
      return
    }
    playLessonSound('press', soundOn)
    if (now.button === 'Next Lesson') goNext()
    else if (newLibrary && allFinished) setShowMedal(true)
    else onNavigate(exitPath)
  }

  const onKey = (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || document.querySelector(OVER)) return
    const target = event.target instanceof Element ? event.target : null
    if (event.key === 'Escape' && hintOpen) {
      event.preventDefault()
      event.stopPropagation()
      openHint(null)
      requestAnimationFrame(() => {
        document.querySelector<HTMLElement>('[data-testid="lesson-hint"]')?.focus({ preventScroll: true })
      })
      return
    }
    if (/^[1-9]$/.test(event.key) && !target?.closest('input, textarea, [contenteditable="true"]')) {
      const choice = column.current?.querySelectorAll<HTMLButtonElement>('.sx-page-choice')[Number(event.key) - 1]
      if (!choice || choice.disabled || choice.getAttribute('aria-disabled') === 'true') return
      event.preventDefault()
      choice.click()
      return
    }
    if (event.key !== 'Enter' || event.repeat || target?.closest(OWN_ENTER)) return
    event.preventDefault()
    event.stopPropagation()
    dipKey(key.current)
    press()
  }
  const onKeyNow = useRef(onKey)
  onKeyNow.current = onKey
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKeyNow.current(event)
    window.addEventListener('keydown', listen, true)
    return () => window.removeEventListener('keydown', listen, true)
  }, [])

  const startOver = () => {
    setRetryFinish(false)
    send({ type: 'restart' })
    logInfo('navigation', 'course.lesson_restarted', `Started "${lessonName}" over.`, { courseId: course.id, lessonId })
  }

  const fresh = reading.steps.every(step => step.outcome === 'none') && !reading.misses && !reading.note && !reading.canCheck
  const { hints } = reading
  const hint = hintAt === null ? undefined : hints[hintAt]
  const words: NoteWords | null = hint
    ? { tone: 'quiet', icon: 'lamp', title: hints.length > 1 ? `Hint ${hintAt! + 1} of ${hints.length}` : 'Hint', body: hint }
    : noteFor(reading)
  const saying = words ? `${words.icon}-${pageKey}-${reading.misses}-${hintAt ?? ''}` : ''
  const finished = ended ? course.lessons.filter(item =>
    course.progress.completedLessonIds.includes(item.id) || (item.id === lessonId && !retryFinish),
  ).length : 0
  const allFinished = finished >= course.lessons.length
  const backLabel = newLibrary ? 'Back to Library' : 'Back to Course'
  const label = retryFinish ? 'Try Saving Again'
    : empty || (button === 'Finish Course' && !allFinished) ? backLabel : button
  const waiting = button === 'Check' && !reading.canCheck
  const canHint = hints.length > 0 && (phase === 'ask' || phase === 'hint')

  return (
    <section
      ref={lessonRoot}
      className="sx-lesson"
      data-testid="page-lesson-remake"
      data-phase={phase}
      data-verdict={verdict}
      aria-label={lessonName}
      onClick={event => {
        const choice = (event.target as HTMLElement).closest('.sx-page-choice')
        if (choice && !choice.matches('[disabled], [aria-disabled="true"]')) playLessonSound('select', soundOn)
      }}
    >
      <LessonBar
        reading={reading}
        closeHref={closePath ?? coursePath}
        onClose={onClose}
        hint={canHint ? { open: hintOpen, onToggle: () => openHint(hintOpen ? null : lastHint) } : null}
        menu={<LessonMenu soundOn={soundOn} onSoundChange={onSoundChange} fresh={fresh} onStartOver={startOver} />}
      />
      <SiteToaster lesson />
      <div className="sx-lesson-frame">
        <div className="sx-lesson-stage" ref={stage}>
          <div className="sx-lesson-column" ref={column}>
            {empty ? (
              <div className="sx-lesson-end" data-testid="lesson-empty">
                <h1>Nothing to Show Here Yet</h1>
                <p>This lesson needs a newer Syntax.</p>
              </div>
            ) : ended ? (
              <LessonEnd reading={reading} finishedLessons={finished} lessons={course.lessons.length} />
            ) : page ? (
              <>
                {reading.repeat || taskLine(page) ? (
                  <p className="sx-lesson-task" data-testid="lesson-task">{reading.repeat ? 'One more go at this' : taskLine(page)}</p>
                ) : null}
                <div className="sx-lesson-page" key={pageKey} data-testid="lesson-page" data-kind={page.kind}>
                  {renderPage(page, pageContext(reading, send, host))}
                </div>
              </>
            ) : null}
          </div>
        </div>
        <div className="sx-lesson-shelf" data-tone={words?.tone}>
          {/* A new element for each thing said, so the rise plays again. */}
          {words ? <div className="sx-lesson-band" key={saying} /> : null}
          {ended && label !== backLabel ? (
            <div className="sx-lesson-note">
              <button type="button" className="sx-lesson-quiet" data-testid="lesson-back-course" onClick={() => onNavigate(exitPath)}>
                {backLabel}
              </button>
            </div>
          ) : (
            <Note words={words} saying={saying} link={hint
              ? hintAt! + 1 < hints.length ? { label: 'Next Hint', press: () => openHint(hintAt! + 1) } : null
              : words?.tone === 'wrong' && reading.canShowAnswer ? { label: 'Show Answer', press: () => {
                send({ type: 'show-answer' })
                key.current?.focus({ preventScroll: true })
              } } : null} />
          )}
          <Key
            ref={key as React.Ref<HTMLButtonElement>}
            tone={phase === 'right' ? 'right' : 'ink'}
            waiting={waiting}
            aria-busy={working || undefined}
            data-testid={button === 'Finish Course' ? 'lesson-finish' : 'lesson-action'}
            data-label={label}
            onClick={press}
          >
            {label}
          </Key>
        </div>
      </div>
      {newLibrary && (
        <MedalOverlay
          course={course}
          open={showMedal}
          soundOn={soundOn}
          celebrating
          actionLabel="Back to Library"
          onClose={() => {
            setShowMedal(false)
            onNavigate(`/library?course=${encodeURIComponent(course.id)}`)
          }}
        />
      )}
    </section>
  )
}
