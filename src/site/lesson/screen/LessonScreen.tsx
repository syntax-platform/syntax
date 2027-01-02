// A lesson: the bar, the frame with the page in it, and the shelf at its foot with one button. What the
// learner has done lives in LessonEngine. This file only shows what it reads and sends what is pressed.
import { useEscape, usePageEscape } from '../../core/escape'
import { lazy, memo, startTransition, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { ArrowDown, Play, Square } from 'lucide-react'
import { DESIGNED_GRAPHS, LessonEngine, motionPage, sheetOf, type DesignedGraph, type LessonAction, type LessonReading, type PageDoc } from '@syntax-platform/course'
import { logInfo, logWarn } from '../../core/log'
import { MedalOverlay } from '../../library/medal/MedalOverlay'
import { siteLessonTypes } from '../../course/lessonTypes'
import { canDrawPage, fillsLesson, footLiesOver, pageContext, pressesButton, renderPage, useCodeButton, waitsForLab, winOf } from '../../course/pages'
import { courseColorVars } from '../../home/HomeDecor'
import { recordCourseProgressOpened, type SiteCourse } from '../../courses'
import { deviceProgress } from '../../courses/progress'
import { createPortal } from 'react-dom'
import { dipKey, Key } from '../../ui/key'
import { LessonBar } from './LessonBar'
import { LessonEnd } from './LessonEnd'
import { FootBar } from './FootBar'
import { ownsEnter, spaceGoesOn } from './ownEnter'
import { LessonMenu } from './LessonMenu'
import { FormulaCards, FormulaSheet } from './formulas/FormulaSheet'
import { useHandheld, usePhone } from '../../ui/useMedia'
import { longestReplies, Note, noteFor, type NoteWords } from './Note'
import { LessonStage } from './LessonStage'
import { goesDown, robotRides, shelfLeaves } from './moves'
import { fitAgain, type Sides } from './fit'
import type { FullPrefs, Pace, QuestionSide, Working } from '../../settings/settingsModel'
import { whenIdle } from '../../core/whenIdle'
import { fetchCode } from '../parts/code/ahead'
import { FullShown, useCanDraw, useFull } from '../parts/problem/full/useFull'
import { fetchSimulations } from '../parts/simulation/ahead'
import { MakeDefault, openedDigitally } from '../parts/solution/MakeDefault'
import { PenOnPhone } from '../parts/solution/PenOnPhone'
import { Solving, usePenPoor, wayOf } from '../parts/solution/solving'
import { readyPlanet } from '../parts/rover/DriveRover'
import type { PageContext, PageMarks, PageSide, PageTurn, PageWork } from '../../course/pageTypes'
import { useLookBack } from '../parts/passage/LookBack'
import { backFrom, TurnFoot } from '../parts/passage/TurnFoot'
import { useKeyboardRoom } from '../../ui/useKeyboardRoom'
import { SiteToaster } from '../../notice/SiteToaster'
import { playLessonSound } from './sound'
import { newLife, RobotPlace } from '../robot/RobotPlace'
import { useLab } from '../../core/labs'
import { fetchWin, playWin, winMakesSounds, type Playing } from '../wins'
import './lesson.css'

const PickPart = lazy(() => import('../parts/help/PickPart').then(({ PickPart }) => ({ default: PickPart })))

const Reference = lazy(() => import('../parts/problem/full/Reference'))

export interface LessonScreenProps {
  course: SiteCourse
  lessonId: string
  lessonName: string
  soundOn?: boolean
  onSoundChange?: (next: boolean) => void
  questionSide?: QuestionSide
  onQuestionSideChange?: (next: QuestionSide) => void
  fullPrefs?: FullPrefs
  onFullPrefsChange?: (patch: Partial<FullPrefs>) => void
  onNavigate: (path: string) => void
  onClose: () => void
  /** Where Close leads in a new tab. */
  closePath?: string
  onNotice?: (message: string) => void
}

/** The note has come in and the pieces at the top have settled. */
const READY_MS = 420
const keyOf = ({ page, phase, visit }: LessonReading) => `${page?.id ?? phase}-${visit}`

/** Where Enter belongs to the thing it is on, not to the main button. */
const OVER = '[role="menu"], [role="dialog"]'
const WRITES = 'input, textarea, [contenteditable="true"], .cm-editor, .sx-maths-line'
const APPLE = typeof navigator !== 'undefined' && /Mac|iP(?:hone|ad|od)/.test(navigator.platform)
const keysFor = (keys: 'Enter' | 'Shift Enter', what: string) => (APPLE ? `${what} (${keys === 'Enter' ? '\u2318' : '\u21e7\u2318'} Return)` : `${what} (Ctrl ${keys})`)
const NO_FULL_PREFS: FullPrefs = { drawMode: false, working: 'paper', showPlan: false, showHints: false, robot: 'talks', pace: '1' }
const VERDICTS: Record<string, string> = { right: 'right', hint: 'wrong', reveal: 'shown' }

type Host = Pick<PageContext, 'cue' | 'beforeCheck' | 'onTurn' | 'onOwn' | 'onSide' | 'onWord' | 'onFoot' | 'onMarks'> & { work: PageWork | null }

interface LessonPageProps {
  at: LessonReading
  /** The page being read, and not the one that waits under it. */
  live: boolean
  /** The way back to its passage. */
  link: ReactNode
  begun: readonly PageDoc[]
  host: Host
  send: RefObject<(from: string, action: LessonAction) => void>
  /** The lesson's own button, for a page that presses it itself. */
  press: (() => void) | undefined
  /** Only a problem makes room for it, and is drawn again. */
  hint: string | undefined
}

/** One page of a lesson. It is drawn again when what it shows has changed, and not for a menu, a reply or the page beside it. */
const LessonPage = memo(function LessonPage({ at, live, link, begun, host, send, press, hint }: LessonPageProps) {
  const page = at.page!
  const own = keyOf(at)
  const earlier = begun.slice(0, Math.max(0, begun.findIndex(item => item.id === page.id)))
  const context = pageContext(at, action => send.current(own, action), { ...host, earlier, hint, ...(press ? { press } : {}) })
  return (
    <>
      {at.repeat ? <p className="sx-sr" data-testid={live ? 'lesson-task' : undefined}>One more go at this</p> : null}
      {link}
      <div className="sx-lesson-page" data-testid={live ? 'lesson-page' : undefined} data-kind={page.kind}>{renderPage(page, context)}</div>
    </>
  )
})

export function LessonScreen({
  course, lessonId, lessonName, soundOn = true, onSoundChange, questionSide = 'top', onQuestionSideChange, fullPrefs = NO_FULL_PREFS, onFullPrefsChange, onNavigate, onClose, onNotice, closePath,
}: LessonScreenProps) {
  const [showMedal, setShowMedal] = useState(false)
  const sheet = useMemo(() => (canDrawPage('problem') ? sheetOf(course.lessons, lessonId) : null), [course.lessons, lessonId])
  const [formulas, setFormulas] = useState(false)
  const phone = usePhone()
  /** Held in a hand, the way back is in the bar at the top. */
  const handheld = useHandheld()
  const hasRobot = useLab('readAloud')
  const [robotLife] = useState(newLife)
  const robotAway = !hasRobot || fullPrefs.robot === 'away'
  /** It is put away when it has gone, and there at once when it is asked for. */
  const [robotGone, setRobotGone] = useState(robotAway)
  if (robotGone && !robotAway) setRobotGone(false)
  const [goneNow] = useState(() => () => { robotLife.met = false; setRobotGone(true) })
  /** What was worked on last, so that typing goes on there once the formulas are closed. */
  const atWork = useRef<HTMLElement | null>(null)
  const [openFormulas] = useState(() => () => {
    if (atWork.current?.isConnected) atWork.current.focus({ preventScroll: true })
    setFormulas(true)
  })
  const [closeFormulas] = useState(() => () => setFormulas(false))
  const menuFormulas = useMemo(() => (sheet ? { row: phone, onOpen: openFormulas } : null), [sheet, phone, openFormulas])
  const askSides = useRef<() => Sides>(() => 'none')
  const [ofMenu] = useState(() => ({ askSides: () => askSides.current(), startOver: () => startOver.current(), turnSolving: () => turnSolvingNow.current() }))
  const lesson = course.lessons.find(item => item.id === lessonId)
  const lessonIndex = course.lessons.findIndex(item => item.id === lessonId)
  const nextLesson = lessonIndex >= 0 ? course.lessons[lessonIndex + 1] ?? null : null
  const coursePath = `/course/${encodeURIComponent(course.id)}`

  const [player] = useState(() => {
    const pages = lesson?.pages?.length ? lesson.pages :
      [motionPage(lessonId + '-explore', Object.hasOwn(DESIGNED_GRAPHS, lessonId) ? lessonId as DesignedGraph : 'cm-1')]
    const progress = deviceProgress(course.id, lessonId, pages, course.lessons.length, onNotice)
    const saved = progress.get(course.id)[lessonId]?.save
    const engine = new LessonEngine(pages, siteLessonTypes, { drawable: canDrawPage, hasNext: !!nextLesson, saved })
    return { progress, engine, pages, last: JSON.stringify(saved) }
  })
  // The course may be brought up to date meanwhile. The lesson goes on with the pages it began with.
  const { engine, pages: begun, progress: store } = player
  const [hello] = useState(() => {
    const { pages } = lesson ?? {}
    if (pages?.length && engine.read().page?.id !== pages[0]!.id) return 'Welcome back.'
    return lessonIndex > 0 ? `Next up, ${lessonName}.` : `Welcome to ${course.name}.`
  })
  /** Where the learner is, and the earlier page they look at again meanwhile. */
  const [now, setNow] = useState(() => engine.read())
  const [look, setLook] = useState<{ id: string; height: number } | null>(null)
  const looked = useMemo(() => (look ? engine.look(look.id) : null), [engine, look])
  const reading = looked ?? now
  /** Which of the page's hints is open, or null. */
  const [hintAt, setHintAt] = useState<number | null>(null)
  const [lastHint, setLastHint] = useState(0)
  const [pressed, setPressed] = useState<{ of: string; tried: number[] }>({ of: '', tried: [] })
  const [retryFinish, setRetryFinish] = useState(false)
  const lessonRoot = useRef<HTMLElement>(null)
  useKeyboardRoom(lessonRoot, { alone: true })
  const key = useRef<HTMLElement>(null)

  const { page, phase, button } = reading
  const verdict = VERDICTS[phase] ?? ''
  const ended = phase === 'done'
  const empty = phase === 'empty'
  /** Code is run by the lesson's own button, and running it is how it is checked. */
  const runs = useCodeButton(page)
  const full = useFull(page)
  const floats = full || footLiesOver(page?.kind)
  /** The paper stays open from question to question until it is closed. */
  const [drawing, setDrawing] = useState(false)
  const canDraw = useCanDraw()
  const beside = useMemo(() => ({ paper: fullPrefs.drawMode && drawing ? `${course.id}/${lessonId}` : null, plan: fullPrefs.showPlan }), [fullPrefs.drawMode, fullPrefs.showPlan, drawing, course.id, lessonId])
  /** Drawn or typed: the way a question is solved, once the learner has turned to one in this lesson. */
  const [solvedBy, setSolvedBy] = useState<Working | null>(null)
  const [askDefault, setAskDefault] = useState(false)
  const penPoor = usePenPoor()
  const [askPen, setAskPen] = useState(false)
  const solving = useMemo(() => ({ opensOn: penPoor ? 'typed' as const : fullPrefs.working, turned: solvedBy, lesson: `${course.id}/${lessonId}` }), [penPoor, fullPrefs.working, solvedBy, course.id, lessonId])
  const way = page?.kind === 'solution' ? wayOf(page, reading.answer, solving) : null
  const turnSolving = () => {
    if (way === 'typed' && penPoor) return setAskPen(true)
    setSolvedBy(way === 'paper' ? 'typed' : 'paper')
    if (way === 'paper' && !penPoor && openedDigitally() && solving.opensOn === 'paper' && onFullPrefsChange) setAskDefault(true)
  }
  const turnSolvingNow = useRef(turnSolving)
  turnSolvingNow.current = turnSolving
  /** What questions open on from now on. The one that is open stays as it is. */
  const openOn = (working: Working) => {
    setSolvedBy(way)
    onFullPrefsChange?.({ working })
  }
  const pageKey = keyOf(reading)
  const win = winOf(page?.kind)
  const hintOpen = hintAt !== null
  const said = verdict || hintOpen || reading.note ? `${verdict}-${reading.misses}-${hintAt}-${reading.note}` : ''
  /** What the lesson last said, for a press that comes before the next drawing. */
  const latest = useRef(now)
  const turned = useRef<'left' | 'right' | null>(null)
  const restHeight = useRef(0)
  const [onRest] = useState(() => (height: number) => { restHeight.current = height })
  const body = useRef<ReactNode>(null)
  const [gone, setGone] = useState<{ key: string; height: number; said: string; beside: boolean; body: ReactNode } | null>(null)
  const [made, setReady] = useState<{ after: string; reading: LessonReading; height: number } | null>(null)
  /** What lies under the page that is read: the one after it, or the learner's own while they look back. */
  const ready = looked ? { reading: now, height: look!.height } : made?.after === `${pageKey} ${phase}` ? made : null
  const readyRuns = useCodeButton(ready?.reading.page)
  /** A long text is read in pages, and the button turns them. Each page says so for itself, seen or not. */
  const [turns, setTurns] = useState<Record<string, PageTurn | null>>({})
  const turn = turns[pageKey] ?? null
  const [sides, setSides] = useState<Record<string, PageSide | null>>({})
  const side = sides[pageKey] ?? null
  const [runWords, setRunWords] = useState<Record<string, 'Run' | 'Check' | null>>({})
  const [places, setPlaces] = useState<Record<string, HTMLElement | null>>({})
  const [tests, setTests] = useState<Record<string, { marks: PageMarks | null; running: boolean }>>({})
  /** What the picture says of a wrong answer, for as long as it shows it before the right one. */
  const [own, setOwn] = useState<{ key: string; reply: string } | null>(null)
  const ownReply = own?.key === pageKey && phase === 'reveal' ? own.reply : null
  const lookBack = useLookBack(lesson?.pages, page, pageKey, ready?.reading.page)
  const openHint = (at: number | null) => {
    setHintAt(at)
    setPressed({ of: '', tried: [] })
    if (at !== null) setLastHint(at)
  }
  const { showHints } = fullPrefs
  const robotSwitch = useMemo(() => (hasRobot && onFullPrefsChange ? { is: fullPrefs.robot, onChange: (robot: FullPrefs['robot']) => onFullPrefsChange({ robot }) } : null), [hasRobot, fullPrefs.robot, onFullPrefsChange])
  const paceSwitch = useMemo(() => (hasRobot && fullPrefs.robot !== 'away' && onFullPrefsChange ? { is: fullPrefs.pace, onChange: (pace: Pace) => onFullPrefsChange({ pace }) } : null), [hasRobot, fullPrefs.robot, fullPrefs.pace, onFullPrefsChange])
  const hintSwitch = useMemo(() => (onFullPrefsChange ? { on: showHints, onToggle: () => { setHintAt(null); onFullPrefsChange({ showHints: !showHints }) } } : null), [showHints, onFullPrefsChange])

  const save = (finished = false) => {
    const saved = store.set(course.id, lessonId, { save: engine.save(), pageId: latest.current.page?.id, finished })
    if (finished) setRetryFinish(!saved)
    if (!saved) return
    player.last = JSON.stringify(store.get(course.id)[lessonId]?.save)
  }

  /** The page on screen stays as it is while it fades. */
  const leavePage = () => {
    const old = lessonRoot.current?.querySelector<HTMLElement>('.sx-lesson-stage[data-stand=here]')
    if (old && typeof old.animate === 'function') setGone({ key: pageKey, height: old.offsetHeight, said, beside: !!lookBack.here.beside, body: body.current })
  }

  const send = (action: LessonAction) => {
    const next = engine.send(action)
    if (action.type === 'continue') leavePage()
    if (keyOf(next) !== pageKey) turned.current = 'right'
    latest.current = next
    setNow(next)
    setLook(null)
    // Work that goes on, as writing code does, goes on under an open hint. A pick closes it.
    if (action.type !== 'answer' || !siteLessonTypes.get(next.page?.kind ?? '')?.question?.patient) setHintAt(null)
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
    if (latest.current.phase === 'empty') {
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
      if (latest.current.phase === 'done') return
      if (JSON.stringify(store.get(course.id)[lessonId]?.save) === player.last) save()
    }
    window.addEventListener('pagehide', onLeave)
    return () => {
      window.removeEventListener('pagehide', onLeave)
      onLeave()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine])

  // The rest of this lesson, and the one after it.
  useEffect(() => whenIdle(() => fetchCode({ open: lesson?.pages, later: nextLesson?.pages })), [lesson, nextLesson])

  useEffect(() => {
    let stop = () => {}
    const wait = whenIdle(() => { stop = fetchSimulations(lesson?.pages ?? []) })
    return () => { wait(); stop() }
  }, [lesson])

  // The robot's row is the page's again when it is put away, and is taken from it when it comes.
  const roomFor = useRef(robotGone)
  useLayoutEffect(() => {
    if (roomFor.current === robotGone) return
    roomFor.current = robotGone
    fitAgain(lessonRoot.current?.querySelector('.sx-lesson-stage[data-stand=here] > .sx-lesson-column') ?? null)
  }, [robotGone])

  // It plays over a page that is at Correct already, and is gone the moment that page is left.
  useEffect(() => { void fetchWin(win) }, [win])
  const justWon = useRef(false)
  const playing = useRef<Playing | null>(null)
  const frame = useRef<HTMLDivElement>(null)
  const shelf = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (phase !== 'right' || !justWon.current || !frame.current) return
    justWon.current = false
    const now = playing.current = playWin(win, frame.current, soundOn)
    return () => {
      now?.stop()
      playing.current = null
    }
    // Only becoming right plays it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageKey, phase])

  // A planet that was never seen takes a phone seconds, so it is made ready on the page before, until that page itself
  // is drawn ahead and makes its own.
  const planetNext = begun[begun.findIndex(item => item.id === page?.id) + 1]?.kind === 'drive-rover' && !ready
  useEffect(() => {
    if (!planetNext) return
    let stop = () => {}
    const wait = whenIdle(() => { stop = readyPlanet() })
    return () => { wait(); stop() }
  }, [planetNext])

  // The page after this one is made while the note is read, once the note has come in. It is drawn again from the
  // lesson itself on Continue: only what was measured and laid out is kept.
  const over = phase === 'right' || (phase === 'reveal' && !reading.partway) || (phase === 'read' && !turn?.next)
  useEffect(() => {
    if (!over || looked) return
    let left = false
    const make = () => {
      const height = restHeight.current
      if (!height) return
      const next = engine.ahead()
      startTransition(() => setReady({ after: `${pageKey} ${phase}`, reading: next, height }))
    }
    // Making it is work, and a win that is playing keeps the computer to itself.
    const timer = window.setTimeout(() => void (playing.current?.done ?? Promise.resolve()).then(() => { if (!left) make() }), READY_MS)
    return () => {
      left = true
      window.clearTimeout(timer)
    }
    // The page and where it stands are all that decide what comes after it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageKey, phase, over, !looked])

  // A page that is not the one being read changes nothing.
  const sendFrom = useRef<(from: string, action: LessonAction) => void>(() => {})
  sendFrom.current = (from, action) => { if (keyOf(latest.current) === from) send(action) }

  const goNext = () => {
    if (!nextLesson) return onClose()
    recordCourseProgressOpened(course.id, nextLesson.id)
    onNavigate(`${coursePath}/lesson/${encodeURIComponent(nextLesson.id)}`)
  }

  // Some pages do their own work before they are judged: written code is run. The press waits for it.
  const [hosts] = useState(() => new Map<string, Host>())
  const hostOf = (key: string): Host => {
    const host: Host = hosts.get(key) ?? {
      cue: name => playCue.current(name),
      beforeCheck: work => { host.work = work },
      onTurn: turn => setTurns(now => ({ ...now, [key]: turn })),
      onSide: side => setSides(now => ({ ...now, [key]: side })),
      onWord: word => setRunWords(now => ({ ...now, [key]: word })),
      onFoot: place => setPlaces(now => ({ ...now, [key]: place })),
      onMarks: (marks, running) => setTests(now => ({ ...now, [key]: { marks, running } })),
      onOwn: reply => setOwn(now => (reply !== null ? { key, reply } : now?.key === key ? null : now)),
      work: null,
    }
    hosts.set(key, host)
    return host
  }
  const pressNow = useRef(() => {})
  const [pressKey] = useState(() => () => {
    dipKey(key.current)
    pressNow.current()
  })
  const playCue = useRef<NonNullable<PageContext['cue']>>(() => {})
  playCue.current = name => playLessonSound(name, soundOn)
  const [working, setWorking] = useState(false)
  /** In a hand: the page goes on under what is seen. */
  const [more, setMore] = useState(false)

  /** Steps through the pages that are done, and on to the one the learner is at. Nothing is answered again. */
  const lookTo = (by: -1 | 1) => {
    if (working) return
    const { done } = engine
    const to = (look ? done.indexOf(look.id) : done.length) + by
    if (to < 0) return
    turned.current = by < 0 ? 'left' : 'right'
    openHint(null)
    leavePage()
    setLook(to < done.length ? { id: done[to]!, height: look?.height ?? restHeight.current } : null)
    playLessonSound('press', soundOn)
  }
  const canLook = !ended && !empty && (handheld || !working) && (look ? engine.done.indexOf(look.id) > 0 : engine.done.length > 0)
  const earlier = canLook ? () => lookTo(-1) : null

  const press = () => {
    if (working) return
    shelfLeaves(shelf.current)
    if (looked && !turn?.next) return lookTo(1)
    if (retryFinish) {
      save(true)
      return
    }
    const asked = latest.current
    const work = asked.button === 'Check' || (runs && asked.button === 'Try Again') ? hostOf(pageKey).work?.() : null
    if (!work) return act()
    setWorking(true)
    void work.catch(error => logWarn('lesson', 'lesson.work_failed', String(error), { lessonId, pageId: asked.page?.id })).then(judge => {
      setWorking(false)
      const now = latest.current
      if (judge !== false && now.page?.id === asked.page?.id && now.visit === asked.visit && now.button === 'Check') act()
    })
  }

  pressNow.current = press

  const act = () => {
    const now = latest.current
    if (now.button === 'Check') {
      const next = send({ type: 'check' })
      if (next.phase === 'right') {
        justWon.current = true
        if (!winMakesSounds(win)) {
          playLessonSound('correct', soundOn)
          window.setTimeout(() => playLessonSound('progress', soundOn), 180)
        }
      } else if (next.phase === 'hint') playLessonSound('wrong', soundOn)
      else if (next.phase === 'ask' && now.canCheck && !next.note) playLessonSound('progress', soundOn)
      else if (next.phase === 'ask') {
        playLessonSound('press', soundOn)
        if (now.canCheck) logWarn('lesson', 'lesson.not_counted', next.note, { lessonId, pageId: now.page?.id })
      }
      return
    }
    if (turn?.next && now.button === 'Continue') {
      playLessonSound('press', soundOn)
      return turn.next()
    }
    if (now.button === 'Try Again' || now.button === 'Continue') {
      const next = send({ type: now.button === 'Try Again' ? 'try-again' : 'continue' })
      playLessonSound(next.phase === 'done' ? 'finish' : 'press', soundOn)
      return
    }
    playLessonSound('press', soundOn)
    if (now.button === 'Next Lesson') goNext()
    else if (allFinished) setShowMedal(true)
    else onClose()
  }

  useEscape(Boolean(hintOpen), () => {
    openHint(null)
    requestAnimationFrame(() => {
      document.querySelector<HTMLElement>('[data-testid="lesson-hint"]')?.focus({ preventScroll: true })
    })
  })
  usePageEscape(onClose)

  /** F opens the formulas and closes them again, but for where it is a letter somebody types. */
  const isFormulasKey = (event: KeyboardEvent) => {
    if (!sheet || !/^f$/i.test(event.key) || event.repeat || event.altKey || event.ctrlKey || event.metaKey || (event.target instanceof Element && event.target.closest(WRITES))) return false
    const letters = (page?.input as { worked?: { letters?: unknown } } | undefined)?.worked?.letters
    return formulas || (!document.querySelector(OVER) && !(Array.isArray(letters) && letters.includes('f')))
  }
  const onKey = (event: KeyboardEvent) => {
    if (isFormulasKey(event)) {
      event.preventDefault()
      event.stopPropagation()
      if (formulas) closeFormulas()
      else openFormulas()
      return
    }
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || document.querySelector(OVER)) return
    const target = event.target instanceof Element ? event.target : null
    if (/^[1-9]$/.test(event.key) && !target?.closest('input, textarea, [contenteditable="true"]')) {
      const parts = lessonRoot.current?.querySelectorAll<HTMLButtonElement>('[data-stand=here] .sx-help-tag')
      const choice = (parts?.length ? parts : lessonRoot.current?.querySelectorAll<HTMLButtonElement>('[data-stand=here] .sx-page-choice'))?.[Number(event.key) - 1]
      if (!choice || choice.disabled || choice.getAttribute('aria-disabled') === 'true') return
      event.preventDefault()
      // A part of a drawing has no click of its own.
      choice.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
      // The passage's card had the keyboard back from its sheet. Enter is now for the answer.
      target?.closest<HTMLElement>('.sx-passage-link')?.blur()
      return
    }
    const space = event.key === ' ' && turn?.place === null && spaceGoesOn(target)
    if (event.repeat || !(space || (event.key === 'Enter' && !ownsEnter(target)))) return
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

  const startOver = useRef(() => {})
  startOver.current = () => {
    setRetryFinish(false)
    send({ type: 'restart' })
    logInfo('navigation', 'course.lesson_restarted', `Started "${lessonName}" over.`, { courseId: course.id, lessonId })
  }

  const fresh = reading.steps.every(step => step.outcome === 'none') && !reading.misses && !reading.note && !reading.canCheck
  const { help: helps } = reading
  const help = hintAt === null ? undefined : helps[hintAt], pick = help?.pick
  /** The parts pressed so far to answer what the help asks. */
  const tried = pressed.of === `${pageKey}-${hintAt}` ? pressed.tried : []
  const lastTried = pick?.[tried.at(-1) ?? -1]
  const replied = useMemo(() => noteFor(reading), [reading])
  const words: NoteWords | null = lastTried
    ? lastTried.say ? { tone: 'quiet', icon: 'turn', title: 'Not That One', body: lastTried.say } : { tone: 'quiet', icon: 'tick', title: 'Yes, That One', body: 'Now answer the question.' }
    : help ? { tone: 'quiet', icon: 'lamp', title: helps.length > 1 ? `Hint ${hintAt! + 1} of ${helps.length}` : 'Hint', body: help.ask }
    : ownReply ? { tone: 'wrong', icon: 'turn', title: 'Not Quite', body: ownReply } : replied
  const saying = words ? `${words.icon}-${pageKey}-${reading.misses}-${hintAt ?? ''}-${tried.length}` : ''
  // On a phone it stands on what the lesson says, and goes up and down with it.
  useLayoutEffect(() => (handheld && !robotGone && !floats ? robotRides(shelf.current) : undefined), [handheld, robotGone, floats, ended])
  const finished = course.lessons.filter(item =>
    course.progress.completedLessonIds.includes(item.id) || (item.id === lessonId && !retryFinish),
  ).length
  const allFinished = finished >= course.lessons.length
  const backLabel = 'Done'
  const label = retryFinish ? 'Try Saving Again'
    : empty || (button === 'Finish Course' && !allFinished) ? backLabel
    : button === 'Finish Course' ? 'See Your Card'
    : turn?.next && turn.word && button === 'Continue' ? turn.word
    : turn?.next && turn.place !== null && button === 'Continue' ? 'Next Page'
    : runs && (button === 'Check' || button === 'Try Again') ? runWords[pageKey] ?? runs : button
  const waiting = button === 'Check' && !reading.canCheck && runs !== 'Run'
  const canHint = fullPrefs.showHints && helps.length > 0 && (phase === 'ask' || phase === 'hint')

  const robot = robotGone ? null : (
    <RobotPlace lesson={lessonRoot} life={robotLife} courseId={course.id} page={turn || ended ? undefined : page} next={begun[begun.findIndex(item => item.id === page?.id) + 1]} turn={pageKey} words={words} saying={saying} verdict={verdict} misses={reading.misses} last={reading.steps.every(step => step.outcome !== 'none')} missed={reading.steps.filter(({ outcome }) => outcome === 'miss' || outcome === 'shown').length}
      working={working} ended={ended} talks={soundOn && fullPrefs.robot === 'talks'} pace={fullPrefs.pace} hello={hello} sounds={soundOn} away={robotAway} onGone={goneNow} helping={!!help} onHelp={() => openHint(0)}
      onTalks={talks => { if (talks && !soundOn) onSoundChange?.(true); onFullPrefsChange?.({ robot: talks ? 'talks' : 'quiet' }) }} />
  )

  const draw = (at: LessonReading, live: boolean): ReactNode => {
    const waits = at.phase === 'empty' ? lesson?.pages?.map(page => waitsForLab(page.kind)).find(Boolean) : null
    if (at.phase === 'empty') return (
      <div className="sx-lesson-end" data-testid="lesson-empty">
        <h1>Nothing to Show Here Yet</h1>
        <p>{waits ? `This lesson uses ${waits}. Turn it on in Settings, under Labs.` : 'This lesson needs a newer Syntax.'}</p>
      </div>
    )
    if (at.phase === 'done') return (
      <LessonEnd reading={at} name={lessonName} pages={lesson?.pages} live={live} finishedLessons={finished} lessons={course.lessons.length} course={course} more={at.button === 'Next Lesson'} />
    )
    if (!at.page) return null
    return (
      <LessonPage at={at} live={live} link={lookBack[live ? 'here' : 'ready'].link} begun={begun} host={hostOf(keyOf(at))} send={sendFrom}
        press={(live ? runs : readyRuns) || pressesButton(at.page.kind) ? pressKey : undefined} hint={live && at.page.kind === 'problem' ? help?.ask : undefined} />
    )
  }
  body.current = draw(reading, true)
  const colors = useMemo(() => courseColorVars(course.cover.hue), [course.cover.hue])
  const shared = { arrives: 'right' as const, onMore: handheld && !ended ? setMore : undefined, side: questionSide, onSides: (ask: () => Sides) => { askSides.current = ask }, onRest, onGone: () => setGone(null) }
  const stages = [
    ...(gone && gone.key !== pageKey ? [{ ...shared, key: gone.key, stand: 'gone' as const, height: gone.height, said: gone.said, beside: gone.beside, children: gone.body }] : []),
    { ...shared, key: pageKey, stand: 'here' as const, arrives: turned.current, said, replies: longestReplies(page), beside: !!lookBack.here.beside, end: ended ? colors : undefined, children: body.current },
    ...(ready ? [{ ...shared, key: keyOf(ready.reading), stand: 'ready' as const, height: ready.height, said: '', replies: longestReplies(ready.reading.page), beside: !!lookBack.ready.beside, end: ready.reading.phase === 'done' ? colors : undefined, children: draw(ready.reading, false) }] : []),
  ]

  const link = help
              ? hintAt! + 1 < helps.length ? { label: 'Next Hint', press: () => openHint(hintAt! + 1) } : null
              : words?.tone === 'wrong' && reading.canShowAnswer ? { label: 'Show Answer', press: () => {
                send({ type: 'show-answer' })
                key.current?.focus({ preventScroll: true })
              } } : null
  const keys = (
    <>
          {floats ? robot : null}
          {side ? <Key tone="quiet" className="sx-lesson-side-key" data-testid="lesson-side" aria-keyshortcuts="Meta+Enter Control+Enter" title={keysFor('Enter', side.label === 'Run' ? 'Run' : 'Stop')} onClick={side.press}>{side.label !== 'Run' ? <Square className="sx-lesson-side-play" aria-hidden="true" /> : <Play className="sx-lesson-side-play" aria-hidden="true" />}{side.label}</Key> : null}
          <Key
            ref={key as React.Ref<HTMLButtonElement>}
            tone={ended ? 'white' : phase === 'right' ? 'right' : 'ink'}
            waiting={waiting}
            aria-busy={working || undefined}
            data-testid={button === 'Finish Course' ? 'lesson-finish' : 'lesson-action'}
            data-label={label}
            title={side && label === 'Check' ? keysFor('Shift Enter', label) : undefined}
            onClick={press}
          >
            {places[pageKey] ? <span className="sx-foot-bar-word">{label}</span> : label}
          </Key>
    </>
  )

  return (
    <section
      ref={lessonRoot}
      className="sx-lesson"
      data-testid="page-lesson-remake"
      data-phase={phase}
      data-verdict={verdict}
      data-robot={robotGone ? undefined : ''}
      aria-label={lessonName}
      onFocus={event => { if (event.target.closest('.sx-lesson-page')) atWork.current = event.target }}
      onClick={event => {
        const choice = (event.target as HTMLElement).closest('.sx-page-choice')
        if (choice && !choice.matches('[disabled], [aria-disabled="true"]')) playLessonSound('select', soundOn)
      }}
    >
      <LessonBar
        reading={now}
        seen={look?.id}
        closeHref={closePath ?? coursePath}
        onClose={onClose}
        back={backFrom(turn, earlier)}
        hint={canHint ? { open: hintOpen, onToggle: () => openHint(hintOpen ? null : lastHint) } : null}
        formulas={sheet && !phone ? { open: formulas, onOpen: openFormulas } : null}
        draw={full && fullPrefs.drawMode ? { open: drawing, onToggle: () => setDrawing(!drawing) } : null}
        solve={way && !phone ? { way, onTurn: turnSolving } : null}
        menu={<LessonMenu hints={hintSwitch} solve={way && phone ? { way, onTurn: ofMenu.turnSolving } : null} working={way && !penPoor && onFullPrefsChange ? { way, always: fullPrefs.working === way, onChange: always => openOn(always === (way === 'paper') ? 'paper' : 'typed') } : null} robot={robotSwitch} pace={paceSwitch} full={canDraw && onFullPrefsChange ? { prefs: fullPrefs, onChange: onFullPrefsChange } : null} formulas={menuFormulas} soundOn={soundOn} onSoundChange={onSoundChange} questionSide={questionSide} askSides={ofMenu.askSides} onQuestionSideChange={onQuestionSideChange} fresh={fresh} onStartOver={ofMenu.startOver} />}
      />
      {sheet && full ? formulas ? <Suspense fallback={null}><Reference title="Formulas" onClose={closeFormulas}><FormulaCards sheet={sheet} /></Reference></Suspense> : null
        : sheet ? <FormulaSheet sheet={sheet} open={formulas} onClose={closeFormulas} /> : null}
      {page && pick ? <Suspense fallback={null}><PickPart lesson={lessonRoot} page={page} pick={pick} tried={tried} answer={reading.answer} onPress={at => {
        playLessonSound('select', soundOn)
        setPressed({ of: `${pageKey}-${hintAt}`, tried: [...tried, at] })
      }} /></Suspense> : null}
      <SiteToaster lesson />
      <PenOnPhone open={askPen} onAnswer={yes => { setAskPen(false); if (yes) setSolvedBy('paper') }} />
      <MakeDefault open={askDefault} onAnswer={yes => { setAskDefault(false); if (yes) openOn('typed') }} />
      <div ref={frame} className={ended ? 'sx-lesson-frame sx-course-colors' : 'sx-lesson-frame'} style={ended ? colors : undefined}
        data-holds={floats ? 'windows' : page?.kind === 'passage' ? 'passage' : page?.kind === 'write-code' ? 'code' : undefined} data-book={lookBack.here.beside ? '' : undefined}>
        {(ended || ready?.reading.phase === 'done') && <div className="sx-lesson-ground" hidden={!ended} />}
        {lookBack.here.beside}
        <div className="sx-lesson-stages">
          <FullShown value={beside}><Solving value={solving}>{stages.map(({ key: page, ...stage }) => <LessonStage key={page} {...stage} />)}</Solving></FullShown>
        </div>
        {floats ? places[pageKey] && createPortal(
          <FootBar words={words} saying={saying} link={link} marks={tests[pageKey]?.marks ?? null} running={!!tests[pageKey]?.running}>{keys}</FootBar>, places[pageKey]) : (
        <div className="sx-lesson-shelf" ref={shelf} data-tone={words?.tone} data-ends={handheld && !more ? '' : undefined}>
          {/* A new element for each thing said, so the rise plays again. */}
          {words ? <div className="sx-lesson-band" key={saying} /> : null}
          {ended && label !== backLabel ? (
            <div className="sx-lesson-note">
              <button type="button" className="sx-lesson-quiet" data-testid="lesson-back-course" onClick={() => onClose()}>
                {backLabel}
              </button>
            </div>
          ) : (
            <Note words={words} saying={saying} link={link} />
          )}
          <TurnFoot turn={turn} bare />
          {more && !words ? (
            <button type="button" className="sx-lesson-down" aria-label="Go Down" data-testid="lesson-down" onClick={() => {
              const page = frame.current?.querySelector('.sx-lesson-stage[data-stand=here]')
              goesDown(page, (page?.clientHeight ?? 0) * 0.75)
            }}><span><ArrowDown strokeWidth={2.4} aria-hidden="true" /></span></button>
          ) : null}
          {robot}
          {keys}
        </div>
        )}
      </div>
      {showMedal ? <MedalOverlay
        course={course}
        open
        soundOn={soundOn}
        celebrating
        actionLabel="Done"
        onClose={() => {
          setShowMedal(false)
          onClose()
        }}
      /> : null}
    </section>
  )
}
