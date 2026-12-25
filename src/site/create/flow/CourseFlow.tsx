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
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { LayoutGroup, motion, useReducedMotion } from 'framer-motion'
import { type CourseDoc, type OpCall, type PageDoc } from '@syntax-platform/course'
import { readInstalledExtensions, SITE_COURSES_EVENT } from '../../courses'
import { useEscape } from '../../core/escape'
import { logInfo, logWarn } from '../../core/log'
import { EMPTY_ANSWER, canDrawPage, renderPage } from '../../course/pages'
import type { PageContext } from '../../course/pageTypes'
import { Button } from '../../ui/action'
import type { Draft, Mark, MarkKind } from '../contract'
import {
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
} from './edits'
import { LiveCard } from './LiveCard'
import { FlowPanel } from './FlowPanel'
import { MarkPanel } from './MarkPanel'
import { NameControl } from './NameControl'
import { Stage } from './Stage'
import './flow.css'

export interface CourseFlowProps {
  draft: Draft
  onChange: (draft: Draft) => void
  onAddToLibrary: () => void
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
}

function cardWords(page: PageDoc): string {
  if (!canDrawPage(page.kind)) {
    return `This page is a "${page.kind}" page, which this version of Syntax cannot show yet. Continue to the next page.`
  }
  return pageCaption(page)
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

export function CourseFlow({ draft, onChange, onAddToLibrary }: CourseFlowProps) {
  const course = draft.course
  const reduce = useReducedMotion()
  const titleId = useId()
  const draftRef = useRef(draft)
  draftRef.current = draft
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const onAddRef = useRef(onAddToLibrary)
  onAddRef.current = onAddToLibrary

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
  const [libraryCopy, setLibraryCopy] = useState<string | null>(null)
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

  /** `byHandle`: pressed on Move, which never scrolls the page, so a finger drags at once instead of holding first. */
  function beginDrag(event: ReactPointerEvent, start: () => DragSession, byHandle = false) {
    if (event.button !== 0) return
    event.stopPropagation()
    const pointerId = event.pointerId
    const holdFirst = event.pointerType === 'touch' && !byHandle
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
    if (holdFirst) timer = window.setTimeout(go, 420)
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return
      const dist = Math.hypot(ev.clientX - startX, ev.clientY - startY)
      if (!dragging) {
        if (holdFirst) {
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
        // A finger let go elsewhere sends no click, and the next tap must not be the one swallowed.
        window.setTimeout(() => { suppressClick.current = false }, 350)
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
        next: 'Ask your connected AI to make a course.',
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

  useLayoutEffect(() => {
    const refresh = () => {
      const saved = draft.libraryId && readInstalledExtensions().find(item => item.id === draft.libraryId)
      setLibraryCopy(saved && saved.doc ? JSON.stringify(saved.doc) : null)
    }
    refresh()
    window.addEventListener(SITE_COURSES_EVENT, refresh)
    window.addEventListener('storage', refresh)
    return () => {
      window.removeEventListener(SITE_COURSES_EVENT, refresh)
      window.removeEventListener('storage', refresh)
    }
  }, [draft.libraryId])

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

  useEscape(panel !== null && !openId, () => setPanel(null))
  useEscape(openId !== null, () => closePage(false))
  useEscape(drag !== null, () => {
    dragRef.current = null
    hintRef.current = null
    setDrag(null)
    setDropOn(null)
  })

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z' && !event.shiftKey && !typing) {
        event.preventDefault()
        undo()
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
      if (target.closest('[data-flow-panel], [data-flow-panel-anchor], .sx-pile')) return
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
        <p>Ask your connected AI to make a course. This page will show it once it starts.</p>
      </section>
    )
  }

  const courseJson = JSON.stringify(course)
  const inLibrary = libraryCopy !== null
  const dirty = inLibrary && libraryCopy !== courseJson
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
    logInfo('create', 'flow.library', 'Asked to save this course in the Library.', { draftId: draft.id })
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
              <a className="sx-action-btn is-outline sx-pressable" href={`/course/${encodeURIComponent(draft.libraryId ?? '')}`} data-testid="flow-library">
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
            <Button variant="quiet" data-testid="flow-clear" onClick={clearMarks}>
              Clear
            </Button>
          </div>
        ) : null}

        {draft.left?.length ? (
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
                              data-flow-panel-anchor={panel?.pageId === page.id && panel.which === 'more' ? 'true' : undefined}
                              aria-haspopup="menu"
                              data-testid={`flow-move-${page.id}`}
                              aria-label={`Move ${caption.replace(/[.]+$/g, '')}. Drag it, or use Alt and the arrow keys.`}
                              onPointerDown={event => {
                                const pageId = page.id
                                const lessonId = lesson.id
                                beginDrag(event, () => ({ kind: 'page', pageId, lessonId, x: event.clientX, y: event.clientY }), true)
                              }}
                              onClick={() => {
                                if (suppressClick.current) {
                                  suppressClick.current = false
                                  return
                                }
                                setPanel({ pageId: page.id, which: 'more' })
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
                              onClose={() => setPanel(null)}
                            />
                          ) : null}
                          {panel?.pageId === page.id && panel.which === 'more' ? (
                            <FlowPanel role="menu" label="This Page" onClose={() => setPanel(null)} testId={`flow-menu-${page.id}`}>
                              {([['Move Up', -1], ['Move Down', 1]] as const).map(([name, delta]) => {
                                const call = nudgePage(course, lesson.id, page.id, delta)
                                return (
                                  <button
                                    key={name}
                                    type="button"
                                    role="menuitem"
                                    disabled={!call}
                                    data-testid={`flow-move-${delta < 0 ? 'up' : 'down'}-${page.id}`}
                                    onClick={() => {
                                      setPanel(null)
                                      if (!call) return
                                      commit(call, 'Moved the page.')
                                      requestAnimationFrame(() => document.querySelector(`[data-flow-card="${page.id}"]`)?.scrollIntoView({ block: 'center' }))
                                    }}
                                  >
                                    {name}
                                  </button>
                                )
                              })}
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
                            </FlowPanel>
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
