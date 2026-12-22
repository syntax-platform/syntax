// SPDX-License-Identifier: AGPL-3.0-or-later
// The Create workspace: one course open, its lessons as rows of full-size pages on a canvas, the outline
// beside it, every change a course core edit that can be undone, saved shortly after it is made.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, ListTree, Play, Redo2, Undo2 } from 'lucide-react'
import type { CourseDoc, OpCall } from '@syntax-platform/course'
import { useEscape, usePageEscape } from '../../core/escape'
import { logInfo, logWarn } from '../../core/log'
import { notify } from '../../notice/notify'
import { Button, IconButton } from '../../ui/action'
import { Arrive } from '../../ui/loading'
import { Sheet } from '../../ui/sheet'
import { usePhone, usePrefersReducedMotion } from '../../ui/useMedia'
import { ensureCourseOpenable, readMadeCourseById, readMadeCourseDoc, saveCourseWords, type MadeCourse } from '../space/createClient'
import { fitBox, ZOOM_STEP, zoomAtPoint, type Box, type Insets } from './camera'
import { Canvas, type CanvasHandle } from './Canvas'
import { FloatingBar } from './FloatingBar'
import { change, EMPTY_HISTORY, redo, undo, type History, type Step } from './history'
import { layoutOf } from './layout'
import { Outline } from './Outline'
import { PageOnCanvas } from './PageOnCanvas'
import './workspace.css'

/** How long after the last change it is saved. */
const SAVE_AFTER_MS = 600
/** The floating bar's height and the room around it: a fit never puts a page under it. */
const BAR_ROOM = 76

type Loaded =
  | { state: 'loading' }
  | { state: 'failed'; say: string }
  | { state: 'open'; course: MadeCourse; doc: CourseDoc }

export function Workspace({ courseId, onNavigate }: { courseId: string; onNavigate: (path: string) => void }) {
  const [loaded, setLoaded] = useState<Loaded>({ state: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let live = true
    void (async () => {
      const course = await readMadeCourseById(courseId)
      const doc = course.ok ? await readMadeCourseDoc(course.value) : course
      if (!live) return
      if (!course.ok || !doc.ok) {
        const say = !course.ok ? course.say : !doc.ok ? doc.say : ''
        logWarn('create', 'workspace.open_failed', say, { courseId })
        setLoaded({ state: 'failed', say })
        return
      }
      logInfo('create', 'workspace.opened', `Opened ${course.value.name} in the workspace.`, { courseId })
      setLoaded({ state: 'open', course: course.value, doc: doc.value })
    })()
    return () => {
      live = false
    }
  }, [courseId, attempt])

  const back = () => onNavigate(`/create?course=${encodeURIComponent(courseId)}`)

  if (loaded.state !== 'open') {
    return (
      <div className="sx-ws" data-testid="create-workspace" data-state={loaded.state}>
        <Head onBack={back} name="" />
        <Arrive
          state={loaded.state === 'loading' ? 'coming' : 'failed'}
          label="Loading the Course"
          problem={loaded.state === 'failed' ? { title: 'This Course Could Not Be Opened', description: loaded.say, wayOut: { label: 'Back to Create', onClick: back } } : undefined}
          onTryAgain={() => {
            setLoaded({ state: 'loading' })
            setAttempt(n => n + 1)
          }}
        >
          {null}
        </Arrive>
      </div>
    )
  }
  return <Open course={loaded.course} doc={loaded.doc} onBack={back} onNavigate={onNavigate} />
}

function Open({
  course: openedCourse,
  doc: openedDoc,
  onBack,
  onNavigate,
}: {
  course: MadeCourse
  doc: CourseDoc
  onBack: () => void
  onNavigate: (path: string) => void
}) {
  const phone = usePhone()
  const reduced = usePrefersReducedMotion()
  const canvas = useRef<CanvasHandle>(null)
  const zoomLabel = useRef<HTMLSpanElement>(null)
  const [doc, setDoc] = useState(openedDoc)
  const [history, setHistory] = useState<History>(EMPTY_HISTORY)
  const [selected, setSelected] = useState<string | null>(null)
  const [heights, setHeights] = useState<Record<string, number>>({})
  const [outlineOpen, setOutlineOpen] = useState(false)
  const pendingSelect = useRef<string | null>(null)
  const layout = useMemo(() => layoutOf(doc, heights), [doc, heights])
  const save = useSaving(openedCourse)

  const insets: Insets = useMemo(() => ({ top: 0, right: 0, bottom: BAR_ROOM, left: 0 }), [])
  const boxOf = useCallback((pageId: string | null): Box | null => layout.pages.find(page => page.pageId === pageId) ?? null, [layout])

  const fit = useCallback((box: Box, how: 'glide' | 'jump' = 'glide') => {
    const handle = canvas.current
    if (!handle) return
    const stage = handle.stage()
    if (stage.width <= 0 || stage.height <= 0) return
    const next = fitBox(box, stage, insets)
    if (how === 'jump') handle.move(next)
    else handle.glideTo(next)
  }, [insets])

  // It opens fitted to the first lesson's row, or on a phone to its first page.
  const opened = useRef(false)
  useEffect(() => {
    if (opened.current) return
    const handle = canvas.current
    if (!handle) return
    const stage = handle.stage()
    if (stage.width <= 0 || stage.height <= 0) {
      const raf = requestAnimationFrame(() => {
        if (opened.current) return
        const nextStage = canvas.current?.stage()
        if (!nextStage || nextStage.width <= 0 || nextStage.height <= 0) return
        opened.current = true
        const first = phone ? layout.pages[0] : layout.lessons[0]
        fit(first ?? layout.bounds, 'jump')
      })
      return () => cancelAnimationFrame(raf)
    }
    opened.current = true
    const first = phone ? layout.pages[0] : layout.lessons[0]
    fit(first ?? layout.bounds, 'jump')
  }, [fit, layout, phone])

  useEffect(() => {
    const target = pendingSelect.current
    if (!target) return
    const box = boxOf(target)
    if (!box) return
    pendingSelect.current = null
    setSelected(target)
    fit(box)
  }, [boxOf, fit, layout])

  const take = (step: Step | null): boolean => {
    if (!step) return false
    if (!step.ok) {
      notify(step.say, { tone: 'error', source: 'workspace' })
      return false
    }
    setDoc(step.doc)
    setHistory(step.history)
    save.later(step.doc)
    return true
  }
  const edit = (call: OpCall): boolean => take(change(doc, history, call))

  const select = useCallback((pageId: string | null, glideThere = false) => {
    setSelected(pageId)
    if (glideThere) {
      const box = boxOf(pageId)
      if (box) fit(box)
    }
  }, [boxOf, fit])

  const zoomBy = (factor: number) => {
    const handle = canvas.current
    if (!handle) return
    const stage = handle.stage()
    handle.glideTo(zoomAtPoint(handle.camera(), { x: stage.width / 2, y: (stage.height - BAR_ROOM) / 2 }, factor))
  }

  const keys = useRef<(event: KeyboardEvent) => void>(() => {})
  keys.current = event => {
    const target = event.target
    if (target instanceof Element && target.closest('input, textarea, select, [contenteditable="true"]')) return
    const mod = event.metaKey || event.ctrlKey
    if (mod && event.key.toLowerCase() === 'z') {
      event.preventDefault()
      take(event.shiftKey ? redo(doc, history) : undo(doc, history))
    } else if (mod && event.key.toLowerCase() === 'y') {
      event.preventDefault()
      take(redo(doc, history))
    } else if (event.shiftKey && !mod && event.code === 'Digit1') {
      fit(layout.bounds)
    } else if (event.shiftKey && !mod && event.code === 'Digit2') {
      const box = boxOf(selected)
      if (box) fit(box)
    } else if (event.shiftKey && !mod && event.code === 'Digit0') {
      zoomBy(1 / (canvas.current?.camera().zoom ?? 1))
    }
  }
  useEscape(Boolean(selected), () => setSelected(null))
  usePageEscape(() => {
    void save.now()
    onBack()
  })

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => keys.current(event)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const measure = useCallback((pageId: string, height: number) => {
    setHeights(now => (Math.abs((now[pageId] ?? 0) - height) < 1 ? now : { ...now, [pageId]: height }))
  }, [])

  const play = async () => {
    const ok = await save.now()
    if (!ok) return
    const ready = await ensureCourseOpenable(save.course())
    if (!ready.ok) return notify(ready.say, { tone: 'error', source: 'workspace' })
    onNavigate(`/course/${encodeURIComponent(ready.value)}`)
  }

  const outline = (
    <Outline
      doc={doc}
      selected={selected}
      onSelect={pageId => {
        select(pageId, true)
        setOutlineOpen(false)
      }}
      onChange={edit}
      onPageAdded={pageId => {
        pendingSelect.current = pageId
        setOutlineOpen(false)
      }}
      onPageRemoved={pageId => {
        if (selected === pageId) setSelected(null)
      }}
    />
  )

  return (
    <div className="sx-ws" data-testid="create-workspace" data-state="open">
      <Head
        onBack={() => {
          void save.now()
          onBack()
        }}
        name={doc.name}
        onRename={name => edit({ op: 'course.rename', args: { name } })}
      >
        {phone && (
          <IconButton aria-label="Lessons and Pages" onClick={() => setOutlineOpen(true)} data-testid="ws-outline-open">
            <ListTree size={18} strokeWidth={2} aria-hidden="true" />
          </IconButton>
        )}
        <IconButton aria-label="Undo" disabled={!history.done.length} onClick={() => take(undo(doc, history))} data-testid="ws-undo">
          <Undo2 size={18} strokeWidth={2} aria-hidden="true" />
        </IconButton>
        <IconButton aria-label="Redo" disabled={!history.undone.length} onClick={() => take(redo(doc, history))} data-testid="ws-redo">
          <Redo2 size={18} strokeWidth={2} aria-hidden="true" />
        </IconButton>
        <Button variant="outline" size="compact" onClick={() => void play()} data-testid="ws-play">
          <Play size={14} strokeWidth={2.4} aria-hidden="true" />
          Play
        </Button>
      </Head>
      <div className="sx-ws-body">
        {!phone && outline}
        <div className="sx-ws-canvas">
          <Canvas ref={canvas} layout={layout} reducedMotion={reduced} zoomLabel={zoomLabel} onGround={() => setSelected(null)}>
            {near => (
              <>
                {layout.lessons.map(row => (
                  <h2 key={row.lessonId} className="sx-ws-row-name" style={{ transform: `translate(${row.x}px, ${row.y}px)` }}>
                    {row.name}
                  </h2>
                ))}
                {layout.pages.map(place => {
                  const lesson = doc.lessons.find(item => item.id === place.lessonId)
                  const page = lesson?.pages.find(item => item.id === place.pageId)
                  if (!lesson || !page) return null
                  return (
                    <PageOnCanvas
                      key={page.id}
                      place={place}
                      lessonName={lesson.name}
                      page={page}
                      drawn={near.has(lesson.id)}
                      selected={selected === page.id}
                      onSelect={select}
                      onChange={edit}
                      onMeasure={measure}
                    />
                  )
                })}
              </>
            )}
          </Canvas>
          <FloatingBar
            zoomLabel={zoomLabel}
            onZoomOut={() => zoomBy(1 / ZOOM_STEP)}
            onZoomIn={() => zoomBy(ZOOM_STEP)}
            onResetZoom={() => zoomBy(1 / (canvas.current?.camera().zoom ?? 1))}
            onFit={() => fit(layout.bounds)}
          />
        </div>
      </div>
      {phone && (
        <Sheet open={outlineOpen} onClose={() => setOutlineOpen(false)} title="Lessons and Pages" testId="ws-outline-sheet">
          {outline}
        </Sheet>
      )}
    </div>
  )
}

function Head({ onBack, name, onRename, children }: { onBack: () => void; name: string; onRename?: (name: string) => void; children?: ReactNode }) {
  const [draft, setDraft] = useState<string | null>(null)
  const finishing = useRef(false)
  useEffect(() => {
    if (draft === null) finishing.current = false
  }, [draft])
  const done = (keep: boolean) => {
    if (finishing.current || draft === null) return
    finishing.current = true
    const next = draft.trim()
    setDraft(null)
    if (keep && next && next !== name) onRename?.(next)
  }
  return (
    <header className="sx-ws-head">
      <IconButton aria-label="Back to Create" onClick={onBack} data-testid="ws-back">
        <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
      </IconButton>
      {draft === null ? (
        <button type="button" className="sx-ws-name" disabled={!onRename} onClick={() => setDraft(name)} title="Rename" data-testid="ws-name">
          {name}
        </button>
      ) : (
        <input
          className="sx-ws-name is-editing"
          aria-label="Course name"
          value={draft}
          maxLength={80}
          autoFocus
          onFocus={event => event.currentTarget.select()}
          onChange={event => setDraft(event.target.value)}
          onBlur={() => done(true)}
          onKeyDown={event => {
            if (event.key === 'Enter') {
              event.preventDefault()
              done(true)
            }
            if (event.key === 'Escape') {
              event.stopPropagation()
              done(false)
            }
          }}
        />
      )}
      <div className="sx-ws-head-end">{children}</div>
    </header>
  )
}

/**
 * Saving: the whole course is sent 600ms after the last change, one save at a time. A save that fails keeps
 * the change on the page and says so, with Try Again.
 */
function useSaving(opened: MadeCourse) {
  const course = useRef(opened)
  const waiting = useRef<CourseDoc | null>(null)
  const timer = useRef(0)
  const running = useRef<Promise<boolean> | null>(null)

  const run = useCallback(async (): Promise<boolean> => {
    window.clearTimeout(timer.current)
    if (running.current) await running.current
    const doc = waiting.current
    if (!doc) return true
    waiting.current = null
    running.current = (async () => {
      const saved = await saveCourseWords(course.current, doc)
      if (saved.ok) {
        course.current = { ...saved.value, name: doc.name }
        return true
      }
      // Kept for the next try unless a newer change has taken its place.
      waiting.current ??= doc
      logWarn('create', 'workspace.save_failed', saved.say, { courseId: course.current.id })
      notify(`${saved.say} Your changes are still here.`, {
        tone: 'error',
        id: 'workspace-save',
        source: 'workspace',
        action: { label: 'Try Again', onPress: () => void run() },
      })
      return false
    })()
    const ok = await running.current
    running.current = null
    return ok && waiting.current === null
  }, [])

  useEffect(() => {
    const onUnload = (event: BeforeUnloadEvent) => {
      if (!waiting.current) return
      event.preventDefault()
    }
    window.addEventListener('beforeunload', onUnload)
    return () => {
      window.removeEventListener('beforeunload', onUnload)
      window.clearTimeout(timer.current)
      // Leaving with a change not yet sent sends it now.
      if (waiting.current) void run()
    }
  }, [run])

  return useMemo(() => ({
    later(doc: CourseDoc) {
      waiting.current = doc
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => void run(), SAVE_AFTER_MS)
    },
    now: run,
    course: () => course.current,
  }), [run])
}
