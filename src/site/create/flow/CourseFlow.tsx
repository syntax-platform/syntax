// Every page of a course, in order, on one scrolling page. A card is the real page, drawn by the
// site's player and scaled down. Cards far from the screen are a line of words so a long course
// still scrolls. Opening a card grows it back to a page you can play.
import {
  useEffect,
  useLayoutEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react'
import { LayoutGroup, motion, useReducedMotion } from 'framer-motion'
import type { CourseDoc, OpCall, PageDoc } from '@syntax-platform/course'
import { logInfo, logWarn } from '../../core/log'
import { EMPTY_ANSWER, canDrawPage, judgeFor, renderPage, type PageAnswer, type PageDriver } from '../../course/pages'
import type { PageContext } from '../../course/pageTypes'
import { Button } from '../../ui/action'
import type { Draft, Mark, MarkKind } from '../contract'
import {
  MARK_KINDS,
  MARK_LABEL,
  askLabel,
  changedPageIds,
  dropLesson,
  dropPage,
  duplicateCall,
  editCourse,
  freshLine,
  inputWithWords,
  markedLine,
  nudgeLesson,
  nudgePage,
  pageCaption,
  pageCountLine,
  wordsKey,
  wordsLimit,
  type WordsKey,
} from './edits'
import './flow.css'

export interface CourseFlowProps {
  draft: Draft
  onChange: (draft: Draft) => void
  onAddToLibrary: () => void
  onAskForChanges: () => void
  /** Copies the message that asks for the pages that could not be used. */
  onAskForLeft?: () => void
}

type UndoStep =
  | { kind: 'op'; undo: OpCall; say: string }
  | { kind: 'marks'; marks: Draft['marks']; say: string }
  | { kind: 'doc'; course: CourseDoc; say: string }

type Notice = { say: string; canUndo: boolean }

type Panel = { pageId: string; which: 'mark' | 'more' }

type DragSession =
  | { kind: 'page'; pageId: string; lessonId: string; x: number; y: number }
  | { kind: 'lesson'; lessonId: string; x: number; y: number }

type Hint = { kind: 'page'; lessonId: string; hover: number | 'end' } | { kind: 'lesson'; index: number }

const PREVIEW: PageContext = {
  answer: EMPTY_ANSWER,
  setAnswer() {},
  driver: { current: null },
}

function libraryKey(id: string): string {
  return `syntax-flow-added:${id}`
}

function readLibraryCopy(id: string): string | null {
  try {
    return localStorage.getItem(libraryKey(id))
  } catch {
    return null
  }
}

function writeLibraryCopy(id: string, json: string): boolean {
  try {
    localStorage.setItem(libraryKey(id), json)
    return true
  } catch {
    return false
  }
}

function cardWords(page: PageDoc): string {
  if (!canDrawPage(page.kind)) {
    return `This page is a "${page.kind}" page, which this version of Syntax cannot show yet. Continue to the next page.`
  }
  return pageCaption(page)
}

const LIVE_WIDTH = 640

/** A page drawn at full lesson width, shrunk to fit its card. Measured, so every browser agrees. */
function LiveCard({ pageId, children }: { pageId: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0.3)
  useLayoutEffect(() => {
    const frame = ref.current?.parentElement
    if (!frame) return
    const fit = () => {
      const width = frame.clientWidth
      if (width > 0) setScale(width / LIVE_WIDTH)
    }
    fit()
    if (typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver(fit)
    watch.observe(frame)
    return () => watch.disconnect()
  }, [])
  return (
    <div
      ref={ref}
      className="sx-flow-card-live"
      data-testid={`flow-live-${pageId}`}
      aria-hidden="true"
      style={{ width: LIVE_WIDTH, transform: `scale(${scale})` }}
    >
      {children}
    </div>
  )
}

function firstPageIds(course: CourseDoc | undefined, count: number): Set<string> {
  const ids = new Set<string>()
  if (!course) return ids
  for (const lesson of course.lessons) {
    for (const page of lesson.pages) {
      ids.add(page.id)
      if (ids.size >= count) return ids
    }
  }
  return ids
}

function locate(course: CourseDoc, pageId: string): { lessonId: string; page: PageDoc } | null {
  for (const lesson of course.lessons) {
    const page = lesson.pages.find(item => item.id === pageId)
    if (page) return { lessonId: lesson.id, page }
  }
  return null
}

function hintAt(session: DragSession, x: number, y: number): Hint | null {
  const el = document.elementFromPoint(x, y)
  if (!el) return null
  if (session.kind === 'lesson') {
    const sections = [...document.querySelectorAll<HTMLElement>('[data-flow-section]')]
    if (!sections.length) return null
    for (let index = 0; index < sections.length; index += 1) {
      const rect = sections[index]!.getBoundingClientRect()
      if (y < rect.top + rect.height / 2) return { kind: 'lesson', index }
    }
    return { kind: 'lesson', index: sections.length - 1 }
  }
  const card = el.closest<HTMLElement>('[data-flow-card]')
  if (card?.dataset.flowLesson && card.dataset.flowCard) {
    const section = card.closest<HTMLElement>('[data-flow-section]')
    const cards = section ? [...section.querySelectorAll<HTMLElement>('[data-flow-card]')] : []
    const hover = cards.findIndex(item => item.dataset.flowCard === card.dataset.flowCard)
    if (hover >= 0) return { kind: 'page', lessonId: card.dataset.flowLesson, hover }
  }
  const section = el.closest<HTMLElement>('[data-flow-section]')
  if (section?.dataset.flowSection) return { kind: 'page', lessonId: section.dataset.flowSection, hover: 'end' }
  return null
}

export function CourseFlow({ draft, onChange, onAddToLibrary, onAskForChanges, onAskForLeft }: CourseFlowProps) {
  const course = draft.course
  const reduce = useReducedMotion()
  const titleId = useId()
  const draftRef = useRef(draft)
  draftRef.current = draft
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const onAddRef = useRef(onAddToLibrary)
  onAddRef.current = onAddToLibrary
  const onAskRef = useRef(onAskForChanges)
  onAskRef.current = onAskForChanges

  const [stack, setStack] = useState<UndoStep[]>([])
  const stackRef = useRef(stack)
  stackRef.current = stack
  const [notice, setNotice] = useState<Notice | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [present, setPresent] = useState(false)
  const [presentAt, setPresentAt] = useState(0)
  const [panel, setPanel] = useState<Panel | null>(null)
  const [near, setNear] = useState<Set<string>>(() => firstPageIds(course, 8))
  const [fresh, setFresh] = useState<Set<string>>(() => new Set())
  const [restoreCourse, setRestoreCourse] = useState<CourseDoc | null>(null)
  const [libraryCopy, setLibraryCopy] = useState<string | null>(() => readLibraryCopy(draft.id))
  const [drag, setDrag] = useState<DragSession | null>(null)
  const [dropOn, setDropOn] = useState<string | null>(null)
  const dragRef = useRef<DragSession | null>(null)
  const hintRef = useRef<Hint | null>(null)
  const suppressClick = useRef(false)
  const own = useRef(false)
  const seen = useRef(course)
  const skipIdReset = useRef(true)
  const pushed = useRef(false)
  const warned = useRef(false)

  const spots = useMemo(() => {
    if (!course) return []
    const list: { lessonId: string; lessonName: string; page: PageDoc }[] = []
    for (const lesson of course.lessons) {
      for (const page of lesson.pages) list.push({ lessonId: lesson.id, lessonName: lesson.name, page })
    }
    return list
  }, [course])

  const pageKey = spots.map(spot => spot.page.id).join('|')

  function commit(call: OpCall, say: string) {
    const current = draftRef.current
    if (!current.course) return
    const result = editCourse(current.course, call)
    if (!result.ok) {
      logWarn('create', 'flow.edit_refused', result.say, { draftId: current.id, fix: result.fix })
      setNotice({ say: result.say, canUndo: false })
      return
    }
    own.current = true
    setStack(steps => [...steps, { kind: 'op', undo: result.undo, say }])
    setNotice({ say, canUndo: true })
    logInfo('create', 'flow.edited', say, { draftId: current.id })
    onChangeRef.current({
      ...current,
      course: result.course,
      past: [...current.past, current.course],
      changedAt: Date.now(),
    })
  }

  function undo() {
    const current = draftRef.current
    const step = stackRef.current[stackRef.current.length - 1]
    if (!step || !current.course) return
    setStack(steps => steps.slice(0, -1))
    if (step.kind === 'marks') {
      onChangeRef.current({ ...current, marks: step.marks, changedAt: Date.now() })
      setNotice({ say: 'Undone.', canUndo: stackRef.current.length > 1 })
      logInfo('create', 'flow.undone', 'Undid a change to the marks.', { draftId: current.id })
      return
    }
    if (step.kind === 'doc') {
      own.current = true
      onChangeRef.current({ ...current, course: step.course, changedAt: Date.now() })
      setNotice({ say: 'Undone.', canUndo: stackRef.current.length > 1 })
      logInfo('create', 'flow.undone', 'Undid putting the old version back.', { draftId: current.id })
      return
    }
    const result = editCourse(current.course, step.undo)
    if (!result.ok) {
      logWarn('create', 'flow.undo_refused', result.say, { draftId: current.id, fix: result.fix })
      setNotice({ say: result.say, canUndo: false })
      return
    }
    own.current = true
    onChangeRef.current({
      ...current,
      course: result.course,
      past: current.past.slice(0, -1),
      changedAt: Date.now(),
    })
    setNotice({ say: 'Undone.', canUndo: stackRef.current.length > 1 })
    logInfo('create', 'flow.undone', `Undid ${step.say}`, { draftId: current.id })
  }

  function openPage(id: string) {
    setOpenId(id)
    setPanel(null)
    const index = spots.findIndex(spot => spot.page.id === id)
    if (index >= 0) setPresentAt(index)
    if (!pushed.current) {
      window.history.pushState({ syntaxFlow: id }, '')
      pushed.current = true
    }
    logInfo('create', 'flow.opened', 'Opened a page at full size.', { draftId: draft.id, pageId: id })
  }

  function closePage(fromPop = false) {
    setOpenId(null)
    if (fromPop) {
      pushed.current = false
      return
    }
    if (pushed.current) {
      pushed.current = false
      window.history.back()
    }
  }

  function step(delta: number) {
    if (!spots.length) return
    const current = openId ? spots.findIndex(spot => spot.page.id === openId) : presentAt
    const start = current < 0 ? 0 : current
    const next = Math.max(0, Math.min(spots.length - 1, start + delta))
    setPresentAt(next)
    const id = spots[next]!.page.id
    if (openId) setOpenId(id)
    else document.querySelector(`[data-flow-card="${id}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }

  function beginDrag(event: ReactPointerEvent, start: () => DragSession) {
    if (event.button !== 0) return
    event.stopPropagation()
    const pointerId = event.pointerId
    const pointerType = event.pointerType
    const startX = event.clientX
    const startY = event.clientY
    let dragging = false
    let timer = 0
    const go = () => {
      if (dragging) return
      dragging = true
      const session = { ...start(), x: startX, y: startY }
      dragRef.current = session
      setDrag(session)
    }
    if (pointerType === 'touch') timer = window.setTimeout(go, 420)
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return
      const dist = Math.hypot(ev.clientX - startX, ev.clientY - startY)
      if (!dragging) {
        if (pointerType === 'touch') {
          if (dist > 12) window.clearTimeout(timer)
          return
        }
        if (dist < 6) return
        go()
      }
      if (!dragRef.current) return
      ev.preventDefault()
      const session = { ...dragRef.current, x: ev.clientX, y: ev.clientY }
      dragRef.current = session
      const hint = hintAt(session, ev.clientX, ev.clientY)
      hintRef.current = hint
      setDrag(session)
      setDropOn(hint && hint.kind === 'page' && typeof hint.hover === 'number' ? `${hint.lessonId}:${hint.hover}` : null)
    }
    const up = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return
      window.clearTimeout(timer)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      const session = dragRef.current
      const hint = hintRef.current
      if (dragging && session && hint) {
        suppressClick.current = true
        const current = draftRef.current
        if (current.course && session.kind === 'page' && hint.kind === 'page') {
          const call = dropPage(current.course, session.lessonId, session.pageId, hint.lessonId, hint.hover)
          if (call) commit(call, 'Moved the page.')
        } else if (current.course && session.kind === 'lesson' && hint.kind === 'lesson') {
          const call = dropLesson(current.course, session.lessonId, hint.index)
          if (call) commit(call, 'Moved the lesson.')
        }
      }
      dragRef.current = null
      hintRef.current = null
      setDrag(null)
      setDropOn(null)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }

  useEffect(() => {
    if (!course && !warned.current) {
      warned.current = true
      logWarn('create', 'flow.no_course', 'Opened the course page before a course was ready.', {
        draftId: draft.id,
        next: 'Go back and paste the answer from your AI.',
      })
    }
  }, [course, draft.id])

  useEffect(() => {
    if (skipIdReset.current) {
      skipIdReset.current = false
      return
    }
    setStack([])
    setNotice(null)
    setOpenId(null)
    setPresent(false)
    setPanel(null)
    setFresh(new Set())
    setRestoreCourse(null)
    setNear(firstPageIds(draft.course, 8))
    setLibraryCopy(readLibraryCopy(draft.id))
    seen.current = draft.course
    own.current = false
  }, [draft.id])

  useEffect(() => {
    if (!course) return
    if (own.current) {
      own.current = false
      seen.current = course
      return
    }
    const before = seen.current
    seen.current = course
    if (!before || before === course) return
    const ids = changedPageIds(before, course)
    if (!ids.length) return
    setFresh(new Set(ids))
    setRestoreCourse(before)
    setStack([])
    logInfo('create', 'flow.arrived', 'A change arrived. New pages are marked, and the old version can be put back.', {
      draftId: draft.id,
      pages: ids.length,
    })
  }, [course, draft.id])

  useEffect(() => {
    if (!draft.libraryId || !course) return
    if (readLibraryCopy(draft.id) === null) {
      const json = JSON.stringify(course)
      if (!writeLibraryCopy(draft.id, json)) {
        logWarn('create', 'flow.library_copy', 'Could not remember which version is in the library. Update will stay available after the next change.', {
          draftId: draft.id,
          next: 'Free some space on this device, then press Update.',
        })
      }
      setLibraryCopy(json)
    }
  }, [draft.libraryId, draft.id, course])

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    let queued = false
    const pending = new Map<string, boolean>()
    const flush = () => {
      queued = false
      setNear(prev => {
        const next = new Set(prev)
        let changed = false
        for (const [id, on] of pending) {
          if (on && !next.has(id)) {
            next.add(id)
            changed = true
          } else if (!on && next.has(id)) {
            next.delete(id)
            changed = true
          }
        }
        pending.clear()
        return changed ? next : prev
      })
    }
    const observer = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          const id = (entry.target as HTMLElement).dataset.flowCard
          if (id) pending.set(id, entry.isIntersecting)
        }
        if (!queued) {
          queued = true
          queueMicrotask(flush)
        }
      },
      { rootMargin: '700px 0px' },
    )
    for (const node of document.querySelectorAll<HTMLElement>('[data-flow-card]')) observer.observe(node)
    return () => observer.disconnect()
  }, [pageKey, spots])

  useEffect(() => {
    const onPop = (event: PopStateEvent) => {
      const id = (event.state as { syntaxFlow?: string } | null)?.syntaxFlow
      if (typeof id === 'string') {
        pushed.current = true
        setOpenId(id)
        return
      }
      if (pushed.current) {
        pushed.current = false
        setOpenId(null)
      }
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z' && !event.shiftKey && !typing) {
        event.preventDefault()
        undo()
        return
      }
      if (event.key === 'Escape' && dragRef.current) {
        dragRef.current = null
        hintRef.current = null
        setDrag(null)
        setDropOn(null)
        return
      }
      if (event.key === 'Escape' && panel && !openId) {
        event.preventDefault()
        setPanel(null)
        return
      }
      if (event.key === 'Escape' && openId && !typing) {
        event.preventDefault()
        closePage(false)
        return
      }
      if (!typing && openId && !event.altKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
        event.preventDefault()
        step(event.key === 'ArrowRight' ? 1 : -1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  useEffect(() => {
    if (!panel) return
    const onDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null
      if (!target) return
      if (target.closest('[data-flow-panel], [data-flow-panel-anchor]')) return
      setPanel(null)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [panel])

  useEffect(() => {
    if (!openId) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [openId])

  if (!course) {
    return (
      <section className="sx-flow sx-flow-missing" data-testid="flow-root">
        <h1>No course yet</h1>
        <p>Go back and paste the answer from your AI. This page will be here when you return.</p>
      </section>
    )
  }

  const courseJson = JSON.stringify(course)
  const inLibrary = Boolean(draft.libraryId)
  const dirty = inLibrary && libraryCopy !== null && libraryCopy !== courseJson
  const markCount = Object.keys(draft.marks).length
  const openSpot = openId ? spots.find(spot => spot.page.id === openId) ?? null : null
  const openIndex = openSpot ? spots.findIndex(spot => spot.page.id === openSpot.page.id) : -1

  function saveName(call: OpCall, say: string) {
    commit(call, say)
  }

  function setMark(pageId: string, kind: MarkKind, note?: string) {
    const current = draftRef.current
    const mark: Mark = note && note.trim() ? { kind, note: note.trim() } : { kind }
    setStack(steps => [...steps, { kind: 'marks', marks: current.marks, say: 'Marked a page.' }])
    setNotice({ say: `Marked as ${MARK_LABEL[kind]}.`, canUndo: true })
    logInfo('create', 'flow.marked', `Marked a page as ${MARK_LABEL[kind]}.`, { draftId: current.id, pageId })
    onChangeRef.current({ ...current, marks: { ...current.marks, [pageId]: mark }, changedAt: Date.now() })
  }

  function clearPage(pageId: string) {
    const current = draftRef.current
    if (!current.marks[pageId]) return
    setStack(steps => [...steps, { kind: 'marks', marks: current.marks, say: 'Cleared a mark.' }])
    const marks = { ...current.marks }
    delete marks[pageId]
    onChangeRef.current({ ...current, marks, changedAt: Date.now() })
    setPanel(null)
    setNotice({ say: 'Cleared the mark.', canUndo: true })
    logInfo('create', 'flow.mark_cleared', 'Cleared a mark. Undo puts it back.', { draftId: current.id, pageId })
  }

  function clearMarks() {
    const current = draftRef.current
    if (!Object.keys(current.marks).length) return
    setStack(steps => [...steps, { kind: 'marks', marks: current.marks, say: 'Cleared the marks.' }])
    setNotice({ say: 'Cleared the marks.', canUndo: true })
    logInfo('create', 'flow.marks_cleared', 'Cleared every mark. Undo puts them back.', { draftId: current.id })
    onChangeRef.current({ ...current, marks: {}, changedAt: Date.now() })
  }

  function restore() {
    const previous = restoreCourse
    const current = draftRef.current
    if (!previous || !current.course) return
    setStack(steps => [...steps, { kind: 'doc', course: current.course!, say: 'Put the old version back.' }])
    own.current = true
    const last = current.past[current.past.length - 1]
    const past = last && JSON.stringify(last) === JSON.stringify(previous) ? current.past.slice(0, -1) : current.past
    onChangeRef.current({ ...current, course: previous, past, changedAt: Date.now() })
    setFresh(new Set())
    setRestoreCourse(null)
    setNotice({ say: 'Put the old version back.', canUndo: true })
    logInfo('create', 'flow.restored', 'Put the old version back.', { draftId: current.id })
  }

  function onLibrary() {
    const current = draftRef.current
    if (current.libraryId && current.course) {
      const json = JSON.stringify(current.course)
      if (!writeLibraryCopy(current.id, json)) {
        logWarn('create', 'flow.library_copy', 'Could not remember the updated version. The library button may ask to update again.', {
          draftId: current.id,
          next: 'Free some space on this device, then press Update.',
        })
        setNotice({
          say: 'There is not enough room on this device to remember the update. Free some space, then press Update.',
          canUndo: false,
        })
      }
      setLibraryCopy(json)
      logInfo('create', 'flow.library', 'Asked to update the course in the library.', { draftId: current.id })
    } else {
      logInfo('create', 'flow.library', 'Asked to add the course to the library.', { draftId: current.id })
    }
    onAddRef.current()
  }

  const motionTransition = reduce ? { duration: 0 } : { type: 'spring' as const, bounce: 0.16, duration: 0.42 }

  return (
    <LayoutGroup>
      <section className="sx-flow" data-testid="flow-root" data-present={present ? 'true' : 'false'} data-open={openId ? 'true' : 'false'} aria-labelledby={titleId}>
        <header className="sx-flow-head">
          <h1 className="sx-flow-title" id={titleId}>
            <NameControl
              value={course.name}
              label="Course name"
              className="sx-flow-title-btn"
              inputClass="sx-flow-title-input"
              testId="flow-course-name"
              onSave={name => saveName({ op: 'course.rename', args: { name } }, 'Renamed the course.')}
              onRefuse={() => {
                logWarn('create', 'flow.name_empty', 'A name was left empty. The old name stays.', {
                  draftId: draft.id,
                  next: 'Type a name, then leave the box.',
                })
                setNotice({ say: 'A name cannot be empty. Type a name, then leave the box.', canUndo: false })
              }}
            />
          </h1>
          <div className="sx-flow-actions">
            <Button
              variant={present ? 'primary' : 'outline'}
              data-testid="flow-present"
              aria-pressed={present}
              onClick={() => {
                setPresent(on => !on)
                logInfo('create', 'flow.present', present ? 'Left Present.' : 'Turned Present on. Cards are larger.', { draftId: draft.id })
              }}
            >
              Present
            </Button>
            <Button variant="outline" data-testid="flow-undo" disabled={stack.length === 0} onClick={undo}>
              Undo
            </Button>
            {inLibrary && !dirty ? (
              <a className="sx-action-btn is-outline sx-pressable" href={`#/course/${encodeURIComponent(draft.libraryId ?? '')}`} data-testid="flow-library">
                Open in Your Library
              </a>
            ) : (
              <Button variant="primary" data-testid="flow-library" onClick={onLibrary}>
                {inLibrary ? 'Update' : 'Add to My Library'}
              </Button>
            )}
          </div>
        </header>

        {markCount > 0 ? (
          <div className="sx-flow-marks" data-testid="flow-marks" role="status">
            <p>{markedLine(markCount)}</p>
            <Button
              variant="primary"
              data-testid="flow-ask"
              onClick={() => {
                logInfo('create', 'flow.ask', 'Asked for changes to the marked pages.', { draftId: draft.id, pages: markCount })
                onAskRef.current()
              }}
            >
              {askLabel(draft.ai)}
            </Button>
            <Button variant="quiet" data-testid="flow-clear" onClick={clearMarks}>
              Clear
            </Button>
          </div>
        ) : null}

        {draft.left?.length && draft.fixMessage && onAskForLeft ? (
          <div className="sx-flow-left" data-testid="flow-left" role="status">
            <div className="sx-flow-left-words">
              <p>
                {draft.left.length === 1
                  ? 'One page could not be used, so it was left out.'
                  : `${draft.left.length} pages could not be used, so they were left out.`}
              </p>
              <ul>
                {draft.left.map((item, index) => (
                  <li key={index}>{item.what}</li>
                ))}
              </ul>
            </div>
            <Button
              variant="outline"
              data-testid="flow-ask-left"
              onClick={() => {
                logInfo('create', 'flow.ask_left', 'Asked again for the pages that could not be used.', { draftId: draft.id, pages: draft.left?.length ?? 0 })
                onAskForLeft()
              }}
            >
              {draft.left.length === 1 ? 'Ask for It Again' : 'Ask for Them Again'}
            </Button>
          </div>
        ) : null}

        {fresh.size > 0 && restoreCourse ? (
          <div className="sx-flow-fresh" data-testid="flow-fresh" role="status">
            <p>{freshLine(fresh.size)}</p>
            <Button variant="outline" data-testid="flow-restore" onClick={restore}>
              Put the Old Version Back
            </Button>
          </div>
        ) : null}

        {present ? (
          <div className="sx-flow-step">
            <Button variant="outline" data-testid="flow-present-prev" disabled={presentAt <= 0} onClick={() => step(-1)}>
              Previous
            </Button>
            <Button variant="outline" data-testid="flow-present-next" disabled={presentAt >= spots.length - 1} onClick={() => step(1)}>
              Next
            </Button>
          </div>
        ) : null}

        <div className="sx-flow-body">
          <nav aria-label="Lessons">
            <ol className="sx-flow-outline" data-testid="flow-outline">
              {course.lessons.map(lesson => (
                <li key={lesson.id}>
                  <a
                    href={`#flow-lesson-${lesson.id}`}
                    onClick={event => {
                      event.preventDefault()
                      document.getElementById(`flow-lesson-${lesson.id}`)?.scrollIntoView({ block: 'start' })
                    }}
                  >
                    {lesson.name}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <div className="sx-flow-lessons">
            {course.lessons.map((lesson, lessonIndex) => (
              <section key={lesson.id} id={`flow-lesson-${lesson.id}`} className="sx-flow-lesson" data-testid={`flow-lesson-${lesson.id}`} data-flow-section={lesson.id} data-drop={drag?.kind === 'lesson' && hintRef.current?.kind === 'lesson' && hintRef.current.index === lessonIndex ? 'on' : undefined}>
                <div className="sx-flow-lesson-head">
                  <h2>
                    <NameControl
                      value={lesson.name}
                      label={`Lesson name, ${lesson.name}`}
                      className="sx-flow-lesson-name"
                      inputClass="sx-flow-lesson-input"
                      testId={`flow-lesson-name-${lesson.id}`}
                      onSave={name => saveName({ op: 'lesson.rename', args: { lessonId: lesson.id, name } }, 'Renamed the lesson.')}
                      suppress={suppressClick}
                      onRefuse={() => {
                        logWarn('create', 'flow.name_empty', 'A lesson name was left empty. The old name stays.', {
                          draftId: draft.id,
                          next: 'Type a name, then leave the box.',
                        })
                        setNotice({ say: 'A name cannot be empty. Type a name, then leave the box.', canUndo: false })
                      }}
                      onPointerDown={event => {
                        const id = lesson.id
                        beginDrag(event, () => ({ kind: 'lesson', lessonId: id, x: event.clientX, y: event.clientY }))
                      }}
                      onKeyDown={event => {
                        if (!event.altKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return
                        event.preventDefault()
                        const call = nudgeLesson(course, lesson.id, event.key === 'ArrowDown' ? 1 : -1)
                        if (call) commit(call, 'Moved the lesson.')
                      }}
                    />
                  </h2>
                  <p className="sx-flow-count">{pageCountLine(lesson.pages.length)}</p>
                </div>
                {lesson.pages.length === 0 ? (
                  <p className="sx-flow-empty" data-testid={`flow-empty-${lesson.id}`}>
                    Nothing here yet. Duplicate a page from another lesson, or ask your AI for one.
                  </p>
                ) : (
                  <div className="sx-flow-board">
                    {lesson.pages.map((page, pageIndex) => {
                      const caption = pageCaption(page)
                      const mark = draft.marks[page.id]
                      const live = near.has(page.id)
                      const opened = openId === page.id
                      return (
                        <article
                          key={page.id}
                          className="sx-flow-card"
                          data-testid={`flow-card-${page.id}`}
                          data-flow-card={page.id}
                          data-flow-lesson={lesson.id}
                          data-marked={mark ? mark.kind : undefined}
                          data-dragging={drag?.kind === 'page' && drag.pageId === page.id ? 'true' : undefined}
                          data-now={present && spots[presentAt]?.page.id === page.id ? 'true' : undefined}
                          data-drop={dropOn === `${lesson.id}:${pageIndex}` ? 'on' : undefined}
                        >
                          {fresh.has(page.id) ? <span className="sx-flow-new">New</span> : null}
                          <motion.div
                            className="sx-flow-card-frame"
                            layoutId={!reduce && !opened ? `flow-card-${page.id}` : undefined}
                            transition={motionTransition}
                          >
                            {live ? (
                              <LiveCard pageId={page.id}>{renderPage(page, PREVIEW)}</LiveCard>
                            ) : (
                              <div className="sx-flow-standin" data-testid={`flow-standin-${page.id}`}>
                                <p>{cardWords(page)}</p>
                              </div>
                            )}
                          </motion.div>
                          <button
                            type="button"
                            className="sx-flow-card-hit"
                            data-testid={`flow-open-${page.id}`}
                            aria-label={`Open ${caption}`}
                            onPointerDown={event => {
                              if (event.pointerType === 'mouse') return
                              const pageId = page.id
                              const lessonId = lesson.id
                              beginDrag(event, () => ({ kind: 'page', pageId, lessonId, x: event.clientX, y: event.clientY }))
                            }}
                            onClick={() => {
                              if (suppressClick.current) {
                                suppressClick.current = false
                                return
                              }
                              openPage(page.id)
                            }}
                            onKeyDown={event => {
                              if (!event.altKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return
                              event.preventDefault()
                              const call = nudgePage(course, lesson.id, page.id, event.key === 'ArrowDown' ? 1 : -1)
                              if (call) commit(call, 'Moved the page.')
                            }}
                          />
                          {mark ? <p className="sx-flow-mark-label">{MARK_LABEL[mark.kind]}</p> : null}
                          <div className="sx-flow-card-actions">
                            <button
                              type="button"
                              className="sx-flow-quiet"
                              data-testid={`flow-mark-${page.id}`}
                              data-flow-panel-anchor={panel?.pageId === page.id && panel.which === 'mark' ? 'true' : undefined}
                              aria-expanded={panel?.pageId === page.id && panel.which === 'mark'}
                              onClick={() => setPanel(current => (current?.pageId === page.id && current.which === 'mark' ? null : { pageId: page.id, which: 'mark' }))}
                            >
                              Mark
                            </button>
                            <button
                              type="button"
                              className="sx-flow-quiet"
                              data-testid={`flow-more-${page.id}`}
                              data-flow-panel-anchor={panel?.pageId === page.id && panel.which === 'more' ? 'true' : undefined}
                              aria-expanded={panel?.pageId === page.id && panel.which === 'more'}
                              aria-haspopup="menu"
                              onClick={() => setPanel(current => (current?.pageId === page.id && current.which === 'more' ? null : { pageId: page.id, which: 'more' }))}
                            >
                              More
                            </button>
                            <button
                              type="button"
                              className="sx-flow-quiet sx-flow-move"
                              data-testid={`flow-move-${page.id}`}
                              aria-label={`Move ${caption.replace(/[.]+$/g, '')}. Drag it, or use Alt and the arrow keys.`}
                              onPointerDown={event => {
                                const pageId = page.id
                                const lessonId = lesson.id
                                beginDrag(event, () => ({ kind: 'page', pageId, lessonId, x: event.clientX, y: event.clientY }))
                              }}
                              onClick={() => {
                                if (suppressClick.current) {
                                  suppressClick.current = false
                                  return
                                }
                                setNotice({ say: 'Drag the page, or select it and press Alt and an arrow key.', canUndo: false })
                              }}
                              onKeyDown={event => {
                                if (!event.altKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return
                                event.preventDefault()
                                const call = nudgePage(course, lesson.id, page.id, event.key === 'ArrowDown' ? 1 : -1)
                                if (call) commit(call, 'Moved the page.')
                              }}
                            >
                              Move
                            </button>
                          </div>
                          {panel?.pageId === page.id && panel.which === 'mark' ? (
                            <MarkPanel
                              mark={mark}
                              onPick={(kind, note) => {
                                setMark(page.id, kind, note)
                              }}
                              onClear={() => clearPage(page.id)}
                            />
                          ) : null}
                          {panel?.pageId === page.id && panel.which === 'more' ? (
                            <div className="sx-flow-pop" role="menu" aria-label="Page actions" data-flow-panel="true" data-testid={`flow-menu-${page.id}`}>
                              <button
                                type="button"
                                role="menuitem"
                                data-testid={`flow-duplicate-${page.id}`}
                                onClick={() => {
                                  setPanel(null)
                                  const call = duplicateCall(course, lesson.id, page.id)
                                  if (call) commit(call, 'Duplicated the page.')
                                }}
                              >
                                Duplicate
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                data-testid={`flow-delete-${page.id}`}
                                onClick={() => {
                                  setPanel(null)
                                  if (openId === page.id) closePage(false)
                                  commit({ op: 'page.remove', args: { lessonId: lesson.id, pageId: page.id } }, 'Removed the page.')
                                }}
                              >
                                Delete
                              </button>
                            </div>
                          ) : null}
                        </article>
                      )
                    })}
                  </div>
                )}
              </section>
            ))}
          </div>
        </div>

        {openSpot ? (
          <Stage
            spot={openSpot}
            index={openIndex}
            total={spots.length}
            mark={draft.marks[openSpot.page.id]}
            fresh={fresh.has(openSpot.page.id)}
            reduce={Boolean(reduce)}
            transition={motionTransition}
            onBack={() => closePage(false)}
            onStep={step}
            onMark={(kind, note) => setMark(openSpot.page.id, kind, note)}
            onClearMark={() => clearPage(openSpot.page.id)}
            onWords={(key, value) => {
              const input = inputWithWords(openSpot.page, key, value)
              commit(
                { op: 'page.set', args: { lessonId: openSpot.lessonId, pageId: openSpot.page.id, input } },
                'Changed the words.',
              )
            }}
          />
        ) : null}

        {drag ? (
          <div className="sx-flow-ghost" style={{ transform: `translate(${drag.x + 12}px, ${drag.y + 12}px)` }} aria-hidden="true">
            {drag.kind === 'lesson'
              ? course.lessons.find(lesson => lesson.id === drag.lessonId)?.name ?? 'Lesson'
              : pageCaption(spots.find(spot => spot.page.id === drag.pageId)?.page ?? { id: 'page', kind: 'text', input: { body: 'Page' } })}
          </div>
        ) : null}

        {notice ? (
          <div className="sx-flow-notice" role="status" data-testid="flow-notice">
            <p>{notice.say}</p>
            {notice.canUndo ? (
              <button type="button" className="sx-flow-quiet" data-testid="flow-notice-undo" onClick={undo}>
                Undo
              </button>
            ) : null}
          </div>
        ) : null}
      </section>
    </LayoutGroup>
  )
}

function NameControl({
  value,
  label,
  className,
  inputClass,
  testId,
  onSave,
  onRefuse,
  suppress,
  onPointerDown,
  onKeyDown,
}: {
  value: string
  label: string
  className: string
  inputClass: string
  testId: string
  onSave: (next: string) => void
  onRefuse?: () => void
  suppress?: { current: boolean }
  onPointerDown?: (event: ReactPointerEvent<HTMLButtonElement>) => void
  onKeyDown?: (event: ReactKeyboardEvent<HTMLButtonElement>) => void
}) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(value)
  const cancel = useRef(false)
  useEffect(() => setText(value), [value])
  if (!editing) {
    return (
      <button
        type="button"
        className={className}
        data-testid={testId}
        aria-label={label}
        onPointerDown={onPointerDown}
        onKeyDown={onKeyDown}
        onClick={() => {
          if (suppress?.current) {
            suppress.current = false
            return
          }
          setEditing(true)
        }}
      >
        {value}
      </button>
    )
  }
  return (
    <input
      className={inputClass}
      data-testid={`${testId}-input`}
      aria-label={label}
      value={text}
      maxLength={80}
      autoFocus
      onChange={event => setText(event.target.value)}
      onBlur={() => {
        setEditing(false)
        if (cancel.current) {
          cancel.current = false
          setText(value)
          return
        }
        const next = text.trim()
        if (!next) {
          setText(value)
          onRefuse?.()
          return
        }
        if (next !== value) onSave(next)
      }}
      onKeyDown={event => {
        if (event.key === 'Enter') event.currentTarget.blur()
        if (event.key === 'Escape') {
          cancel.current = true
          setText(value)
          setEditing(false)
        }
      }}
    />
  )
}

function MarkPanel({
  mark,
  onPick,
  onClear,
}: {
  mark: Mark | undefined
  onPick: (kind: MarkKind, note?: string) => void
  onClear: () => void
}) {
  const [note, setNote] = useState(mark?.note ?? '')
  useEffect(() => setNote(mark?.note ?? ''), [mark?.kind, mark?.note])
  return (
    <div className="sx-flow-pop" role="dialog" aria-label="Mark this page" data-flow-panel="true" data-testid="flow-mark-panel">
      {MARK_KINDS.map(kind => (
        <button
          key={kind}
          type="button"
          data-testid={`flow-mark-kind-${kind}`}
          aria-pressed={mark?.kind === kind}
          onClick={() => onPick(kind, note)}
        >
          {MARK_LABEL[kind]}
        </button>
      ))}
      <label className="sx-flow-note">
        A short note, if you want
        <input
          data-testid="flow-note"
          value={note}
          maxLength={240}
          onChange={event => setNote(event.target.value)}
          onBlur={() => {
            if (mark && (note.trim() || '') !== (mark.note ?? '')) onPick(mark.kind, note)
          }}
        />
      </label>
      {mark ? (
        <button type="button" onClick={onClear}>
          Clear This Mark
        </button>
      ) : null}
    </div>
  )
}

function Stage({
  spot,
  index,
  total,
  mark,
  fresh,
  reduce,
  transition,
  onBack,
  onStep,
  onMark,
  onClearMark,
  onWords,
}: {
  spot: { lessonId: string; lessonName: string; page: PageDoc }
  index: number
  total: number
  mark: Mark | undefined
  fresh: boolean
  reduce: boolean
  transition: { duration: number } | { type: 'spring'; bounce: number; duration: number }
  onBack: () => void
  onStep: (delta: number) => void
  onMark: (kind: MarkKind, note?: string) => void
  onClearMark: () => void
  onWords: (key: WordsKey, value: string) => void
}) {
  const page = spot.page
  const [answer, setAnswer] = useState<PageAnswer>(EMPTY_ANSWER)
  const [marking, setMarking] = useState(false)
  const [words, setWords] = useState<{ key: WordsKey; value: string } | null>(null)
  const driver = useRef<PageDriver | null>(null)
  const backRef = useRef<HTMLButtonElement>(null)
  const swipe = useRef<{ x: number; y: number } | null>(null)
  const judge = judgeFor(page)
  const label =
    judge && answer.evaluation === 'incorrect-retry' ? 'Try Again' : judge && answer.evaluation === 'unsubmitted' ? 'Check' : null

  useEffect(() => {
    backRef.current?.focus()
  }, [])

  useEffect(() => {
    setAnswer(EMPTY_ANSWER)
    setWords(null)
    setMarking(false)
  }, [page.id])

  // The lesson says this in its bottom bar; the opened card says it under the page.
  const result =
    judge && answer.evaluation === 'correct'
      ? { tone: 'right', title: 'Right', body: judge.why(page, answer) }
      : judge && answer.evaluation === 'incorrect-retry'
        ? { tone: 'hint', title: 'Not quite', body: judge.hint(page, answer) || 'Have another look, then try again.' }
        : null

  function onPageClick(event: ReactMouseEvent) {
    const target = event.target as HTMLElement
    if (target.closest('button, a, input, textarea')) return
    const node = target.closest('.sx-page-title, .sx-page-text p, .sx-page-prompt, .sx-prompt')
    if (!node) return
    const hit: WordsKey = node.matches('.sx-page-title') ? 'title' : node.closest('.sx-page-text') ? 'body' : 'prompt'
    const key = wordsKey(page, hit)
    if (!key) return
    const input = page.input as Record<string, unknown>
    setWords({ key, value: typeof input[key] === 'string' ? (input[key] as string) : '' })
  }

  function pressCheck() {
    if (!judge || !label) return
    if (label === 'Try Again') {
      // Same as the lesson: the part resets itself, and the judge decides what stays.
      driver.current?.retry()
      const kept = judge.retry?.(page, answer) ?? answer
      setAnswer({ ...kept, evaluation: 'unsubmitted' })
      return
    }
    if (!judge.isRight) {
      driver.current?.check()
      logInfo('create', 'flow.checked', 'Checked a page.', { pageId: page.id })
      return
    }
    const right = judge.isRight(page, answer)
    setAnswer({ ...answer, evaluation: right ? 'correct' : 'incorrect-retry' })
    logInfo('create', 'flow.checked', right ? 'The answer was right.' : 'The answer was not right yet.', { pageId: page.id })
  }

  return (
    <div className="sx-flow-stage" data-testid="flow-stage" role="presentation">
      <motion.div
        className="sx-flow-stage-panel"
        role="dialog"
        aria-modal="true"
        aria-label={pageCaption(page)}
        layoutId={reduce ? undefined : `flow-card-${page.id}`}
        transition={transition}
        onPointerDown={event => {
          const target = event.target as HTMLElement
          if (target.closest('button, a, input, textarea, .sx-lesson-graph, .sx-keypad, .sx-part, .sx-page-choice')) return
          swipe.current = { x: event.clientX, y: event.clientY }
        }}
        onPointerUp={event => {
          const start = swipe.current
          swipe.current = null
          if (!start) return
          const dx = event.clientX - start.x
          const dy = event.clientY - start.y
          if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy)) return
          onStep(dx < 0 ? 1 : -1)
        }}
      >
        <div className="sx-flow-stage-bar">
          <Button variant="quiet" data-testid="flow-back" ref={backRef} onClick={onBack}>
            Back
          </Button>
          <p className="sx-flow-count">
            {spot.lessonName}
            {total > 0 ? ` · ${index + 1} of ${total}` : ''}
          </p>
          {fresh ? <span className="sx-flow-new" style={{ position: 'static' }}>New</span> : null}
          <Button variant="outline" aria-expanded={marking} onClick={() => setMarking(open => !open)}>
            {mark ? MARK_LABEL[mark.kind] : 'Mark'}
          </Button>
        </div>
        {marking ? <MarkPanel mark={mark} onPick={onMark} onClear={onClearMark} /> : null}
        {words ? (
          <form
            className="sx-flow-words"
            data-testid="flow-words"
            onSubmit={event => {
              event.preventDefault()
              onWords(words.key, words.value)
              setWords(null)
            }}
          >
            <p>Change the words, then save.</p>
            <textarea
              aria-label="Words"
              value={words.value}
              maxLength={wordsLimit(words.key)}
              autoFocus
              onChange={event => setWords({ ...words, value: event.target.value })}
              onKeyDown={event => {
                if (event.key === 'Escape') {
                  event.preventDefault()
                  setWords(null)
                }
              }}
            />
            <div className="sx-flow-stage-bar">
              <Button variant="primary" type="submit" data-testid="flow-words-save">
                Save
              </Button>
              <Button variant="quiet" type="button" onClick={() => setWords(null)}>
                Cancel
              </Button>
            </div>
          </form>
        ) : (
          <div className="sx-flow-stage-page" data-testid="flow-stage-page" onClick={onPageClick}>
            {renderPage(page, { answer, setAnswer, driver })}
          </div>
        )}
        {result ? (
          <div className="sx-flow-result" data-tone={result.tone} role="status" data-testid="flow-result">
            <p className="sx-flow-result-title">{result.title}</p>
            {result.body ? (
              <p data-testid={result.tone === 'right' ? 'page-why' : 'page-hint'}>{result.body}</p>
            ) : null}
          </div>
        ) : null}
        <div className="sx-flow-stage-foot">
          <Button variant="outline" data-testid="flow-prev" disabled={index <= 0} onClick={() => onStep(-1)}>
            Previous
          </Button>
          {label ? (
            <Button
              variant="primary"
              data-testid="flow-check"
              disabled={label === 'Check' && !!judge && !judge.canCheck(page, answer)}
              onClick={pressCheck}
            >
              {label}
            </Button>
          ) : (
            <span />
          )}
          <Button variant="outline" data-testid="flow-next" disabled={index < 0 || index >= total - 1} onClick={() => onStep(1)}>
            Next
          </Button>
        </div>
      </motion.div>
    </div>
  )
}

