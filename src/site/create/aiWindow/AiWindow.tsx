// Syntax's MCP App course canvas: built directly on excalidraw-mcp's architecture (MIT):
// - McpAppBridge lifecycle (ontoolinputpartial, ontoolinput, ontoolresult, onhostcontextchanged,
//   requestDisplayMode inline/fullscreen, openLink, updateModelContext)
// - Animated scene-coordinate camera (lerp pan/zoom) following the AI's active artboard
// - Paper-inspired calm infinite canvas where real Syntax lesson pages arrive piece by piece
// - Interactive play and inline word edits while the AI continues working
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type WheelEvent as ReactWheelEvent } from 'react'
import { m, useReducedMotion } from 'framer-motion'
import { AlertCircle, Check, ExternalLink, Maximize2, Minimize2, Minus, Pencil, Plus, RotateCcw, WifiOff } from 'lucide-react'
import { EMPTY_ANSWER, renderPage, type PageAnswer, type PageContext } from '../../course/pages'
import { siteCourseKinds } from '../../course/kinds'
import { aiChoice } from '../ai'
import { Key } from '../../ui/key'
import { Sheet } from '../../ui/sheet'
import { usePhone } from '../../ui/useMedia'
import { clearWordEdits, loadWordEdits, recordWordEdit, type PageWordEdits } from './editContext'
import { jobFromPayload, type AiWindowJob, type AiWindowPage, type DisplayMode, type McpAppBridge } from './mcpBridge'
import { applyHeadlineEdit, getEditableHeadline } from './prototypeCourse'
import './aiWindow.css'

export interface SyntaxCourseAppCoreProps {
  app: McpAppBridge
  onConfirmPublish?: () => void
  onResume?: () => void
}

const INITIAL_JOB: AiWindowJob = {
  courseId: 'draft-course',
  courseName: 'Your Course',
  makerName: 'Your Account',
  ai: 'claude',
  phase: 'making',
  pages: [],
  activePageId: null,
}

// Scene layout constants (world px): inline shows one large centered artboard with neighbours hinted;
// Full Screen lays them out on an infinite pan/zoom Paper canvas.
const ARTBOARD_W = 460
const ARTBOARD_GAP = 48
const ARTBOARD_STEP = ARTBOARD_W + ARTBOARD_GAP
const LERP_SPEED = 0.12

function statusText(job: AiWindowJob): string {
  const count = job.pages.length
  const aiLabel = aiChoice(job.ai).label
  switch (job.phase) {
    case 'making':
      return job.plannedPages
        ? `Page ${Math.min(count, job.plannedPages) || 1} of ${job.plannedPages}`
        : 'Planning'
    case 'checking':
      return 'Checking'
    case 'ready':
      return `${count} ${count === 1 ? 'pages' : 'pages'} ready`
    case 'publishing':
      return 'Publishing'
    case 'published':
      return 'Live in Syntax'
    case 'stopped':
      return 'Stopped partway'
    case 'problem':
      return 'Needs a fix'
    case 'disconnected':
      return `${aiLabel} disconnected`
    case 'offline':
      return 'Offline'
  }
}

interface ArtboardProps {
  item: AiWindowPage
  pageNumber: number
  isBuilding: boolean
  isProblem: boolean
  aiLabel: string
  editedHeadline?: string
  onSaveHeadline: (next: string) => void
  onFocusBoard: () => void
}

function CourseArtboard({
  item,
  pageNumber,
  isBuilding,
  isProblem,
  aiLabel,
  editedHeadline,
  onSaveHeadline,
  onFocusBoard,
}: ArtboardProps) {
  const effectivePage = useMemo(
    () => applyHeadlineEdit(item.page, editedHeadline),
    [item.page, editedHeadline],
  )
  const kindDecl = siteCourseKinds.get(effectivePage.kind)
  const question = kindDecl?.question
  const isGraded = Boolean(question && (question.graded ? question.graded(effectivePage.input) : true))

  const [answer, setAnswer] = useState<PageAnswer>(() =>
    question ? { value: question.begin(effectivePage.input), evaluation: 'unsubmitted' } : EMPTY_ANSWER,
  )
  const [tried, setTried] = useState<unknown[]>([])
  const [feedback, setFeedback] = useState<{ outcome: 'right' | 'wrong'; text: string } | null>(null)
  const [editing, setEditing] = useState(false)
  const [draftText, setDraftText] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const pageId = item.id
  useEffect(() => {
    const q = siteCourseKinds.get(item.page.kind)?.question
    setAnswer(q ? { value: q.begin(item.page.input), evaluation: 'unsubmitted' } : EMPTY_ANSWER)
    setTried([])
    setFeedback(null)
    setEditing(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageId])

  useEffect(() => {
    if (editing) inputRef.current?.focus()
  }, [editing])

  const context: PageContext = useMemo(
    () => ({
      answer,
      tried,
      setAnswer: next => {
        setAnswer(next)
        if (feedback && next.evaluation === 'unsubmitted') setFeedback(null)
      },
      act: call => {
        if (!question?.act) return
        const outcome = question.act(effectivePage.input, answer.value, call)
        if (outcome && 'answer' in outcome) {
          setAnswer({ value: outcome.answer, evaluation: 'unsubmitted' })
          if (feedback) setFeedback(null)
        }
      },
      showAnswer: () => {
        if (!question?.reveal) return
        const revealed = question.reveal(effectivePage.input, answer.value)
        setAnswer({ value: revealed, evaluation: 'revealed' })
        setFeedback({ outcome: 'right', text: question.why(effectivePage.input) || question.rightWords(effectivePage.input) })
      },
    }),
    [answer, tried, feedback, question, effectivePage.input],
  )

  const canCheck = Boolean(
    isGraded && question && answer.evaluation === 'unsubmitted' && question.canCheck(effectivePage.input, answer.value),
  )

  const handleCheck = () => {
    if (!question || !canCheck) return
    const verdict = question.judge(effectivePage.input, answer.value)
    if (!verdict) return
    if (verdict.outcome === 'right') {
      setAnswer(prev => ({ ...prev, evaluation: 'correct' }))
      setFeedback({ outcome: 'right', text: question.why(effectivePage.input) || 'Nice work.' })
    } else {
      setTried(prev => [...prev, answer.value])
      setAnswer(prev => ({ ...prev, evaluation: 'incorrect-retry' }))
      setFeedback({ outcome: 'wrong', text: verdict.note || 'Not quite. Try another answer.' })
    }
  }

  const handleReset = () => {
    if (!question) return
    setAnswer({ value: question.begin(effectivePage.input), evaluation: 'unsubmitted' })
    setTried([])
    setFeedback(null)
  }

  const beginEdit = () => {
    setDraftText(getEditableHeadline(effectivePage))
    setEditing(true)
  }

  const commitEdit = () => {
    const trimmed = draftText.trim()
    setEditing(false)
    if (trimmed && trimmed !== getEditableHeadline(effectivePage)) {
      onSaveHeadline(trimmed)
    }
  }

  const stage = item.revealStage ?? 3
  const headlineAvailable = getEditableHeadline(effectivePage).length > 0

  return (
    <div
      className="sx-paper-board-wrap"
      onPointerDown={e => e.stopPropagation()}
      onClick={onFocusBoard}
      data-testid={`aiw-page-${item.id}`}
    >
      {/* Paper-style quiet label floating ABOVE the artboard */}
      <div className="sx-paper-board-meta">
        <span className="sx-paper-board-title">
          <span className="sx-paper-board-num">{String(pageNumber).padStart(2, '0')}</span>
          <span>{item.lessonName}</span>
        </span>
        <div className="sx-paper-board-meta-right">
          {isBuilding && <span className="sx-paper-ai-pill">{aiLabel}</span>}
          {headlineAvailable && stage >= 1 && !editing && (
            <button
              type="button"
              className="sx-paper-edit-btn"
              onClick={e => {
                e.stopPropagation()
                beginEdit()
              }}
              aria-label={`Edit wording on page ${pageNumber}`}
              data-testid={`aiw-edit-${item.id}`}
            >
              <Pencil size={12} aria-hidden="true" />
              <span>Edit</span>
            </button>
          )}
        </div>
      </div>

      {/* The artboard frame itself */}
      <div
        className={`sx-paper-board${isBuilding ? ' is-building' : ''}${isProblem ? ' is-problem' : ''}`}
        data-reveal={stage}
        data-page-kind={effectivePage.kind}
      >
        {editing && (
          <form
            className="sx-paper-inline-edit"
            onSubmit={e => {
              e.preventDefault()
              commitEdit()
            }}
          >
            <input
              ref={inputRef}
              type="text"
              className="sx-paper-inline-input"
              value={draftText}
              onChange={e => setDraftText(e.target.value)}
              onBlur={commitEdit}
              onKeyDown={e => {
                if (e.key === 'Escape') {
                  e.stopPropagation()
                  setEditing(false)
                }
              }}
              aria-label={`Wording for page ${pageNumber}`}
              data-testid={`aiw-edit-input-${item.id}`}
            />
          </form>
        )}

        <div className="sx-paper-live-page">{renderPage(effectivePage, context)}</div>

        {isGraded && stage >= 3 && (
          <div className="sx-paper-play-bar">
            {feedback ? (
              <div className={`sx-paper-feedback is-${feedback.outcome}`} role="status">
                <span className="sx-paper-feedback-badge">
                  {feedback.outcome === 'right' ? (
                    <>
                      <Check size={12} strokeWidth={2.5} aria-hidden="true" />
                      Right
                    </>
                  ) : (
                    'Try Again'
                  )}
                </span>
                <span className="sx-paper-feedback-text">{feedback.text}</span>
                <button type="button" className="sx-paper-text-action" onClick={handleReset}>
                  <RotateCcw size={12} aria-hidden="true" />
                  Reset
                </button>
              </div>
            ) : (
              <div className="sx-paper-play-actions">
                <Key
                  tone="ink"
                  size="small"
                  width="words"
                  waiting={!canCheck}
                  onClick={handleCheck}
                  data-testid={`aiw-check-${item.id}`}
                >
                  Check
                </Key>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export function SyntaxCourseAppCore({ app, onConfirmPublish, onResume }: SyntaxCourseAppCoreProps) {
  const still = useReducedMotion() ?? false
  const isPhone = usePhone()

  const [job, setJob] = useState<AiWindowJob>(INITIAL_JOB)
  const [displayMode, setDisplayMode] = useState<DisplayMode>('inline')
  const [following, setFollowing] = useState(true)
  const [focusedIndex, setFocusedIndex] = useState(0)
  const [wordEdits, setWordEdits] = useState<PageWordEdits>(() => loadWordEdits(INITIAL_JOB.courseId))
  const [publishOpen, setPublishOpen] = useState(false)
  const [openNotice, setOpenNotice] = useState(false)

  // Animated camera in canvas coordinates (adapted from excalidraw-mcp's animatedVP / targetVP lerp)
  const viewportRef = useRef<HTMLDivElement>(null)
  const worldRef = useRef<HTMLDivElement>(null)
  const camCurrent = useRef({ x: 0, y: 0, scale: 0.92 })
  const camTarget = useRef({ x: 0, y: 0, scale: 0.92 })
  const rafRef = useRef<number>(0)
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; camX: number; camY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    camX: 0,
    camY: 0,
  })
  const courseIdRef = useRef(job.courseId)

  // Connect to MCP App bridge (identical lifecycle to excalidraw-mcp/src/mcp-app.tsx)
  useEffect(() => {
    const initCtx = app.getHostContext()
    if (initCtx?.displayMode) setDisplayMode(initCtx.displayMode)

    const applyIncoming = (payload: unknown) => {
      const next = jobFromPayload(payload)
      if (!next) return
      if (next.courseId !== courseIdRef.current) {
        courseIdRef.current = next.courseId
        setWordEdits(loadWordEdits(next.courseId))
      }
      setJob(next)
      if (next.pages.length === 0) {
        setFollowing(true)
        setFocusedIndex(0)
      }
    }

    app.ontoolinputpartial = input => applyIncoming(input?.arguments ?? input)
    app.ontoolinput = input => applyIncoming(input?.arguments ?? input)
    app.ontoolresult = result => applyIncoming(result?.structuredContent ?? result)
    app.onhostcontextchanged = ctx => {
      if (ctx.displayMode) setDisplayMode(ctx.displayMode)
      if (ctx.theme) document.documentElement.dataset.theme = ctx.theme
    }
    app.onteardown = async () => ({})
    app.onerror = err => app.sendLog?.({ level: 'error', logger: 'syntax-mcp-app', data: String(err) })
  }, [app])

  const making = job.phase === 'making'
  const checking = job.phase === 'checking'
  const activeIndex = useMemo(() => {
    if (job.activePageId) {
      const idx = job.pages.findIndex(p => p.id === job.activePageId)
      if (idx >= 0) return idx
    }
    if (job.phase === 'problem' && job.problemPageId) {
      const idx = job.pages.findIndex(p => p.id === job.problemPageId)
      if (idx >= 0) return idx
    }
    return Math.max(0, job.pages.length - 1)
  }, [job.activePageId, job.phase, job.problemPageId, job.pages])

  // Apply transform directly to DOM for silky 60fps compositor-only motion (N41)
  const paintCamera = useCallback(() => {
    const world = worldRef.current
    if (!world) return
    const { x, y, scale } = camCurrent.current
    world.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`
  }, [])

  const startCameraLoop = useCallback(() => {
    if (rafRef.current) return
    const tick = () => {
      const c = camCurrent.current
      const t = camTarget.current
      const speed = still ? 1 : LERP_SPEED
      c.x += (t.x - c.x) * speed
      c.y += (t.y - c.y) * speed
      c.scale += (t.scale - c.scale) * speed
      paintCamera()
      const done =
        Math.abs(t.x - c.x) < 0.4 &&
        Math.abs(t.y - c.y) < 0.4 &&
        Math.abs(t.scale - c.scale) < 0.001
      if (done) {
        c.x = t.x
        c.y = t.y
        c.scale = t.scale
        paintCamera()
        rafRef.current = 0
      } else {
        rafRef.current = requestAnimationFrame(tick)
      }
    }
    rafRef.current = requestAnimationFrame(tick)
  }, [paintCamera, still])

  useEffect(() => () => {
    cancelAnimationFrame(rafRef.current)
    rafRef.current = 0
  }, [])

  // Center the camera cleanly on a target artboard (inline) or fit the overview (fullscreen)
  const focusBoardAt = useCallback(
    (index: number, mode: DisplayMode = displayMode) => {
      const vp = viewportRef.current
      if (!vp) return
      const vw = vp.clientWidth || 720
      const vh = vp.clientHeight || 580
      if (mode === 'fullscreen') {
        const count = Math.max(1, job.pages.length)
        const totalW = count * ARTBOARD_W + Math.max(0, count - 1) * ARTBOARD_GAP
        const fitScale = Math.min(0.94, Math.max(0.46, (vw - 96) / Math.max(totalW, ARTBOARD_W)))
        const boardCenterX = index * ARTBOARD_STEP + ARTBOARD_W / 2
        const targetX = totalW * fitScale <= vw - 96 ? (vw - totalW * fitScale) / 2 : vw / 2 - boardCenterX * fitScale
        camTarget.current = { x: targetX, y: Math.max(88, (vh - 480 * fitScale) / 2), scale: fitScale }
      } else {
        // Inline: active page is large and crystal clear; neighbours are just hinted at on the sides.
        const fitScale = Math.min(0.92, Math.max(0.68, (vw - 44) / ARTBOARD_W))
        const boardCenterX = index * ARTBOARD_STEP + ARTBOARD_W / 2
        camTarget.current = {
          x: vw / 2 - boardCenterX * fitScale,
          y: 68,
          scale: fitScale,
        }
      }
      startCameraLoop()
    },
    [displayMode, job.pages.length, startCameraLoop],
  )

  // Follow the AI smoothly whenever activeIndex or displayMode changes
  useEffect(() => {
    if (!following) return
    setFocusedIndex(activeIndex)
    focusBoardAt(activeIndex, displayMode)
  }, [activeIndex, following, displayMode, focusBoardAt])

  // Re-center on viewport resize
  useEffect(() => {
    const vp = viewportRef.current
    if (!vp) return
    const ro = new ResizeObserver(() => {
      if (following) focusBoardAt(activeIndex, displayMode)
    })
    ro.observe(vp)
    return () => ro.disconnect()
  }, [activeIndex, displayMode, focusBoardAt, following])

  // Pan on canvas drag in Full Screen only (inline card stays still and easy to click/play)
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (displayMode !== 'fullscreen' || e.button !== 0) return
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      camX: camCurrent.current.x,
      camY: camCurrent.current.y,
    }
    e.currentTarget.setPointerCapture(e.pointerId)
    setFollowing(false)
  }

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return
    const dx = e.clientX - dragRef.current.startX
    const dy = e.clientY - dragRef.current.startY
    camCurrent.current.x = dragRef.current.camX + dx
    camCurrent.current.y = dragRef.current.camY + dy
    camTarget.current.x = camCurrent.current.x
    camTarget.current.y = camCurrent.current.y
    paintCamera()
  }

  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return
    dragRef.current.active = false
    try {
      e.currentTarget.releasePointerCapture(e.pointerId)
    } catch {}
  }

  // Wheel / pinch zoom in Full Screen only (inline card never hijacks chat scrolling)
  const onWheel = (e: ReactWheelEvent<HTMLDivElement>) => {
    if (displayMode !== 'fullscreen') return
    e.preventDefault()
    setFollowing(false)
    if (e.ctrlKey || e.metaKey) {
      const factor = Math.exp(-Math.max(-40, Math.min(40, e.deltaY)) * 0.008)
      const nextScale = Math.min(1.35, Math.max(0.35, camTarget.current.scale * factor))
      camTarget.current.scale = nextScale
    } else {
      camTarget.current.x -= e.deltaX
      camTarget.current.y -= e.deltaY
    }
    startCameraLoop()
  }

  const nudgeZoom = (delta: number) => {
    setFollowing(false)
    camTarget.current.scale = Math.min(1.35, Math.max(0.35, camTarget.current.scale + delta))
    startCameraLoop()
  }

  const toggleFullscreen = useCallback(async () => {
    const target: DisplayMode = displayMode === 'fullscreen' ? 'inline' : 'fullscreen'
    try {
      const res = await app.requestDisplayMode({ mode: target })
      setDisplayMode(res.mode)
    } catch {
      setDisplayMode(target)
    }
  }, [app, displayMode])

  useEffect(() => {
    if (displayMode !== 'fullscreen' || publishOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        void toggleFullscreen()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [displayMode, publishOpen, toggleFullscreen])

  const handleSaveWord = (pageId: string, pageNumber: number, nextText: string) => {
    setWordEdits(prev => {
      const updated = { ...prev, [pageId]: nextText }
      recordWordEdit(app, job.courseId, pageId, pageNumber, nextText, updated)
      return updated
    })
  }

  const handlePressPublish = () => {
    if (job.phase !== 'ready') return
    setPublishOpen(true)
  }

  const handleConfirmPublish = () => {
    setPublishOpen(false)
    if (onConfirmPublish) {
      onConfirmPublish()
    } else if (job.url) {
      void app.openLink({ url: job.url })
    }
  }

  const handleOpenCourse = () => {
    if (job.url) void app.openLink({ url: job.url })
    setOpenNotice(true)
    window.setTimeout(() => setOpenNotice(false), 2600)
  }

  const ai = aiChoice(job.ai)
  const slots = Math.max(job.plannedPages ?? 0, job.pages.length)
  const waitingCount = making || job.phase === 'stopped' ? Math.max(0, slots - job.pages.length) : 0
  const hasAlert =
    job.phase === 'stopped' || job.phase === 'problem' || job.phase === 'disconnected' || job.phase === 'offline'

  const renderPrimaryAction = () => {
    if (job.phase === 'published') {
      return (
        <Key tone="quiet" size="small" width="words" onClick={handleOpenCourse} data-testid="ai-window-open">
          <span>Open in Syntax</span>
          <ExternalLink size={14} aria-hidden="true" />
        </Key>
      )
    }
    return (
      <Key
        tone="ink"
        size="small"
        width="words"
        waiting={job.phase !== 'ready'}
        onClick={handlePressPublish}
        data-testid="ai-window-publish"
      >
        Publish
      </Key>
    )
  }

  const canvasElement = (
    <m.section
      layout={!still}
      layoutId="sx-paper-canvas"
      transition={{ duration: still ? 0 : 0.34, ease: [0.2, 0.85, 0.25, 1] }}
      className={`sx-paper-canvas${displayMode === 'fullscreen' && !isPhone ? ' is-fullscreen' : ''}`}
      aria-label={`Syntax, ${job.courseName}`}
      data-phase={job.phase}
      data-testid="ai-window"
    >
      {/* Floating top-left status capsule (Excalidraw / Paper minimal chrome) */}
      <div className="sx-paper-hud-left">
        <span className="sx-paper-brand" aria-hidden="true">
          <img src={ai.mark} alt="" />
        </span>
        <span className="sx-paper-course-name">{job.courseName}</span>
        <span className="sx-paper-sep" aria-hidden="true">/</span>
        <span className="sx-paper-status" role="status" aria-live="polite">
          {(making || checking || job.phase === 'publishing') && <span className="sx-paper-dot" aria-hidden="true" />}
          <span>{statusText(job)}</span>
        </span>
      </div>

      {/* Floating top-right toolbar (adapted from excalidraw-mcp .toolbar) */}
      <div className="sx-paper-hud-right">
        {renderPrimaryAction()}
        <button
          type="button"
          className="sx-paper-glass-btn"
          onClick={() => void toggleFullscreen()}
          aria-label={displayMode === 'fullscreen' ? 'Exit Full Screen' : 'Full Screen'}
          title={displayMode === 'fullscreen' ? 'Exit Full Screen (Escape)' : 'Full Screen'}
          data-testid={displayMode === 'fullscreen' ? 'ai-window-fullscreen-close' : 'ai-window-fullscreen-btn'}
        >
          {displayMode === 'fullscreen' ? <Minimize2 size={15} aria-hidden="true" /> : <Maximize2 size={15} aria-hidden="true" />}
        </button>
      </div>

      {/* Problem / offline / stopped / disconnected floating toast */}
      {hasAlert && job.problem && (
        <div className={`sx-paper-alert is-${job.phase}`} role="alert" data-testid="ai-window-banner">
          {job.phase === 'offline' ? <WifiOff size={15} aria-hidden="true" /> : <AlertCircle size={15} aria-hidden="true" />}
          <span>{job.problem}</span>
          {job.phase === 'stopped' && onResume && (
            <button type="button" className="sx-paper-alert-btn" onClick={onResume}>
              Keep Building
            </button>
          )}
        </div>
      )}

      {openNotice && (
        <div className="sx-paper-alert is-info" role="status">
          Opened {job.courseName} in Syntax
        </div>
      )}

      {/* Interactive pan/zoom Paper canvas */}
      <div
        ref={viewportRef}
        className="sx-paper-viewport"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={onWheel}
        data-testid={displayMode === 'fullscreen' ? 'ai-window-fullscreen-grid' : 'ai-window-stage'}
      >
        <div ref={worldRef} className="sx-paper-world">
          {job.pages.length === 0 ? (
            <div className="sx-paper-board-wrap" style={{ width: ARTBOARD_W }}>
              <div className="sx-paper-board-meta">
                <span className="sx-paper-board-title">01 Planning</span>
                <span className="sx-paper-ai-pill">{ai.label}</span>
              </div>
              <div className="sx-paper-board is-building is-planning">
                <span className="sx-paper-ghost-line" />
                <span className="sx-paper-ghost-line is-short" />
                <span className="sx-paper-ghost-line is-tall" />
              </div>
            </div>
          ) : (
            <>
              {job.pages.map((item, idx) => {
                const isHintedNeighbour = displayMode === 'inline' && idx !== focusedIndex
                return (
                <div
                  key={item.id}
                  className={`sx-paper-slot${isHintedNeighbour ? ' is-neighbour' : ''}`}
                  style={{ width: ARTBOARD_W }}
                >
                  <CourseArtboard
                    item={item}
                    pageNumber={idx + 1}
                    isBuilding={making && idx === activeIndex}
                    isProblem={job.phase === 'problem' && item.id === job.problemPageId}
                    aiLabel={ai.label}
                    editedHeadline={wordEdits[item.id]}
                    onSaveHeadline={next => handleSaveWord(item.id, idx + 1, next)}
                    onFocusBoard={() => {
                      setFollowing(idx === activeIndex)
                      setFocusedIndex(idx)
                      focusBoardAt(idx, displayMode)
                    }}
                  />
                </div>
                )
              })}
              {Array.from({ length: waitingCount }, (_, idx) => (
                <div key={`ghost-${idx}`} className="sx-paper-slot is-neighbour" style={{ width: ARTBOARD_W }} aria-hidden="true">
                  <div className="sx-paper-board-meta">
                    <span className="sx-paper-board-title">
                      <span className="sx-paper-board-num">{String(job.pages.length + idx + 1).padStart(2, '0')}</span>
                    </span>
                  </div>
                  <div className="sx-paper-board is-ghost">
                    <span className="sx-paper-ghost-line" />
                    <span className="sx-paper-ghost-line is-short" />
                  </div>
                </div>
              ))}
            </>
          )}
        </div>
      </div>

      {/* Quiet bottom HUD: tiny page dots + Follow AI + zoom controls in Full Screen */}
      <div className="sx-paper-hud-bottom">
        <div className="sx-paper-dots" role="tablist" aria-label="Course Pages">
          {job.pages.map((p, i) => {
            const on = i === focusedIndex
            const isAiHere = making && i === activeIndex
            return (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={on}
                aria-label={`Page ${i + 1}, ${p.lessonName}`}
                data-page-id={p.id}
                className={`sx-paper-dot-btn${on ? ' is-on' : ''}${isAiHere ? ' is-ai' : ''}`}
                onClick={() => {
                  const isLive = i === activeIndex
                  setFollowing(isLive)
                  setFocusedIndex(i)
                  focusBoardAt(i, displayMode)
                }}
              >
                {i + 1}
              </button>
            )
          })}
          {Array.from({ length: waitingCount }, (_, i) => (
            <span key={`w-${i}`} className="sx-paper-dot-btn is-waiting" aria-hidden="true">
              {job.pages.length + i + 1}
            </span>
          ))}
        </div>

        <div className="sx-paper-hud-bottom-right">
          {making && !following && (
            <button
              type="button"
              className="sx-paper-follow"
              onClick={() => {
                setFollowing(true)
                focusBoardAt(activeIndex, displayMode)
              }}
              data-testid="ai-window-follow"
            >
              <span className="sx-paper-dot" aria-hidden="true" />
              Follow {ai.label}
            </button>
          )}
          {displayMode === 'fullscreen' && !isPhone && (
            <div className="sx-paper-zoom-group" aria-label="Canvas Zoom">
              <button type="button" className="sx-paper-glass-btn is-sm" onClick={() => nudgeZoom(-0.14)} aria-label="Zoom Out">
                <Minus size={14} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="sx-paper-glass-btn is-sm"
                onClick={() => focusBoardAt(focusedIndex, 'fullscreen')}
                aria-label="Fit All"
              >
                Fit
              </button>
              <button type="button" className="sx-paper-glass-btn is-sm" onClick={() => nudgeZoom(0.14)} aria-label="Zoom In">
                <Plus size={14} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>
    </m.section>
  )

  return (
    <>
      {canvasElement}

      {/* On a phone, Full Screen opens inside Syntax's shared Sheet so swipe-down closes it (N93). */}
      {isPhone && (
        <Sheet
          open={displayMode === 'fullscreen'}
          onClose={() => void toggleFullscreen()}
          title={job.courseName}
          description={statusText(job)}
          width="gallery"
          testId="ai-window-fullscreen"
          footer={renderPrimaryAction()}
        >
          <div className="sx-paper-phone-list" data-testid="ai-window-fullscreen-grid">
            {job.pages.map((item, idx) => (
              <CourseArtboard
                key={item.id}
                item={item}
                pageNumber={idx + 1}
                isBuilding={making && idx === activeIndex}
                isProblem={job.phase === 'problem' && item.id === job.problemPageId}
                aiLabel={ai.label}
                editedHeadline={wordEdits[item.id]}
                onSaveHeadline={next => handleSaveWord(item.id, idx + 1, next)}
                onFocusBoard={() => setFocusedIndex(idx)}
              />
            ))}
          </div>
        </Sheet>
      )}

      {/* Syntax's own small Publish window (shared Sheet: Escape + swipe down on phone). */}
      <Sheet
        open={publishOpen}
        onClose={() => setPublishOpen(false)}
        title="Publish Course"
        description="Only you can publish. Your AI builds drafts; you decide when learners see them."
        testId="ai-window-publish-sheet"
        footer={
          <div className="sx-aiw-publish-footer">
            <Key tone="quiet" size="small" width="words" onClick={() => setPublishOpen(false)}>
              Cancel
            </Key>
            <Key
              tone="ink"
              size="small"
              width="words"
              onClick={handleConfirmPublish}
              data-testid="ai-window-publish-confirm"
            >
              Publish Course
            </Key>
          </div>
        }
      >
        <div className="sx-aiw-publish-body">
          <div className="sx-aiw-publish-row">
            <span className="sx-aiw-publish-label">Course</span>
            <strong className="sx-aiw-publish-value">{job.courseName}</strong>
          </div>
          <div className="sx-aiw-publish-row">
            <span className="sx-aiw-publish-label">Pages</span>
            <span className="sx-aiw-publish-value">{job.pages.length}</span>
          </div>
          <div className="sx-aiw-publish-row">
            <span className="sx-aiw-publish-label">Maker</span>
            <span className="sx-aiw-publish-value">{job.makerName}</span>
          </div>
          <div className="sx-aiw-publish-row">
            <span className="sx-aiw-publish-label">Built With</span>
            <span className="sx-aiw-publish-value sx-aiw-publish-ai">
              <img src={ai.mark} alt="" className="sx-aiw-publish-ai-icon" />
              {ai.label}
            </span>
          </div>
        </div>
      </Sheet>
    </>
  )
}

export { clearWordEdits }
