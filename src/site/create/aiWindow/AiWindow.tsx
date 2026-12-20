// Syntax's MCP App course canvas: built on excalidraw-mcp's architecture (MIT) + Paper's calm layout.
// - McpAppBridge lifecycle (ontoolinputpartial, ontoolinput, ontoolresult, onhostcontextchanged,
//   requestDisplayMode inline/fullscreen, openLink, updateModelContext)
// - Inline card: still, zero clipping, active page large & clear, neighbours gently hinted, Publish
// - Full Screen: Paper-style collapsible left outline, ultra-thin tool rail (Play / Pan / Edit),
//   Connected AI card, inline course & page renaming, and calm non-blocking notifications.
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type WheelEvent as ReactWheelEvent } from 'react'
import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import {
  AlertCircle,
  Check,
  ExternalLink,
  Hand,
  Maximize2,
  Minimize2,
  Minus,
  MousePointer2,
  PanelLeft,
  Pencil,
  Plus,
  RotateCcw,
  Scan,
  Unplug,
  WifiOff,
  X,
} from 'lucide-react'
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
  onDisconnect?: () => void
}

type CanvasTool = 'play' | 'pan' | 'edit'

const INITIAL_JOB: AiWindowJob = {
  courseId: 'draft-course',
  courseName: 'Your Course',
  makerName: 'Your Account',
  ai: 'claude',
  phase: 'making',
  pages: [],
  activePageId: null,
}

const ARTBOARD_W = 460
const ARTBOARD_GAP = 48
const ARTBOARD_STEP_X = ARTBOARD_W + ARTBOARD_GAP
const ARTBOARD_STEP_Y = 590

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
      return `${count} ${count === 1 ? 'page' : 'pages'} ready`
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
  editMode: boolean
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
  editMode,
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
      className={`sx-paper-board-wrap${editMode ? ' is-edit-mode' : ''}`}
      onPointerDown={e => {
        if (!editMode) e.stopPropagation()
      }}
      onClick={() => {
        onFocusBoard()
        if (editMode && headlineAvailable && stage >= 1 && !editing) beginEdit()
      }}
      data-testid={`aiw-page-${item.id}`}
    >
      {/* Paper-style whisper-quiet label floating ABOVE the artboard */}
      <div className="sx-paper-board-meta">
        <span className="sx-paper-board-title">
          <span className="sx-paper-board-num">{String(pageNumber).padStart(2, '0')}</span>
          <span>{item.lessonName}</span>
        </span>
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

      {/* The artboard frame itself */}
      <div
        className={`sx-paper-board${isBuilding ? ' is-building' : ''}${isProblem ? ' is-problem' : ''}${editMode ? ' is-edit-ready' : ''}`}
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

      {/* Paper's signature tiny blue pill centered below the active frame */}
      <AnimatePresence>
        {isBuilding && (
          <m.div
            key="ai-pill"
            className="sx-paper-below-pill"
            aria-hidden="true"
            initial={{ opacity: 0, y: -4, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.94 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            <span className="sx-paper-ai-pill">{aiLabel}</span>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export function SyntaxCourseAppCore({ app, onConfirmPublish, onResume, onDisconnect }: SyntaxCourseAppCoreProps) {
  const still = useReducedMotion() ?? false
  const isPhone = usePhone()

  const [job, setJob] = useState<AiWindowJob>(INITIAL_JOB)
  const [displayMode, setDisplayMode] = useState<DisplayMode>('inline')
  const [following, setFollowing] = useState(true)
  const [focusedIndex, setFocusedIndex] = useState(0)
  const [wordEdits, setWordEdits] = useState<PageWordEdits>(() => loadWordEdits(INITIAL_JOB.courseId))
  const [courseTitleOverride, setCourseTitleOverride] = useState<string | null>(null)
  const [renamingCourse, setRenamingCourse] = useState(false)
  const [courseTitleDraft, setCourseTitleDraft] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [tool, setTool] = useState<CanvasTool>('play')
  const [agentCardOpen, setAgentCardOpen] = useState(false)
  const [publishOpen, setPublishOpen] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [dismissedAlertPhase, setDismissedAlertPhase] = useState<string | null>(null)

  const viewportRef = useRef<HTMLDivElement>(null)
  const worldRef = useRef<HTMLDivElement>(null)
  const camCurrent = useRef({ x: 0, y: 0, scale: 0.88 })
  const camTarget = useRef({ x: 0, y: 0, scale: 0.88 })
  const rafRef = useRef<number>(0)
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; camX: number; camY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    camX: 0,
    camY: 0,
  })
  const courseIdRef = useRef(job.courseId)

  const effectiveCourseName = courseTitleOverride ?? job.courseName

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast(prev => (prev === msg ? null : prev)), 2800)
  }, [])

  // Connect to MCP App bridge (excalidraw-mcp lifecycle)
  useEffect(() => {
    const initCtx = app.getHostContext()
    if (initCtx?.displayMode) setDisplayMode(initCtx.displayMode)

    const applyIncoming = (payload: unknown) => {
      const next = jobFromPayload(payload)
      if (!next) return
      if (next.courseId !== courseIdRef.current) {
        courseIdRef.current = next.courseId
        setWordEdits(loadWordEdits(next.courseId))
        setCourseTitleOverride(null)
      }
      setJob(next)
      setDismissedAlertPhase(null)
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

  const paintCamera = useCallback(() => {
    const world = worldRef.current
    if (!world) return
    const { x, y, scale } = camCurrent.current
    world.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`
  }, [])

  const startCameraLoop = useCallback(() => {
    if (rafRef.current) return
    let lastTime = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000))
      lastTime = now
      const c = camCurrent.current
      const t = camTarget.current
      // Frame-rate-independent exponential damping: silky at 60Hz, 120Hz, and 144Hz.
      const factor = still ? 1 : 1 - Math.exp(-10.5 * dt)
      c.x += (t.x - c.x) * factor
      c.y += (t.y - c.y) * factor
      c.scale += (t.scale - c.scale) * factor
      paintCamera()
      const done =
        Math.abs(t.x - c.x) < 0.35 &&
        Math.abs(t.y - c.y) < 0.35 &&
        Math.abs(t.scale - c.scale) < 0.0008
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

  const focusBoardAt = useCallback(
    (index: number, mode: DisplayMode = displayMode) => {
      const vp = viewportRef.current
      if (!vp) return
      const vw = vp.clientWidth || 720
      const vh = vp.clientHeight || 540
      if (mode === 'fullscreen') {
        // Full Screen: keep artboards large and readable (0.82-0.96), gliding smoothly to the focused artboard.
        const fitScale = Math.min(0.95, Math.max(0.76, (vh - 150) / 560))
        const boardCenterX = index * ARTBOARD_STEP_X + ARTBOARD_W / 2
        const targetX = vw / 2 - boardCenterX * fitScale
        camTarget.current = { x: targetX, y: Math.max(76, (vh - 500 * fitScale) / 2), scale: fitScale }
      } else {
        // Inline: full-width vertical downward stream, zero dead side margins, zero clipping.
        const inlineW = Math.min(640, vw - 32)
        const fitScale = Math.min(1, inlineW / ARTBOARD_W)
        const targetX = (vw - ARTBOARD_W * fitScale) / 2
        const targetY = 16 - index * ARTBOARD_STEP_Y * fitScale
        camTarget.current = {
          x: targetX,
          y: targetY,
          scale: fitScale,
        }
      }
      startCameraLoop()
    },
    [displayMode, startCameraLoop],
  )

  useEffect(() => {
    if (!following) return
    setFocusedIndex(activeIndex)
    focusBoardAt(activeIndex, displayMode)
  }, [activeIndex, following, displayMode, focusBoardAt, sidebarOpen])

  useEffect(() => {
    const vp = viewportRef.current
    if (!vp) return
    const ro = new ResizeObserver(() => {
      if (following) focusBoardAt(activeIndex, displayMode)
    })
    ro.observe(vp)
    return () => ro.disconnect()
  }, [activeIndex, displayMode, focusBoardAt, following])

  // Pan on canvas drag in Full Screen only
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

  const onWheel = (e: ReactWheelEvent<HTMLDivElement>) => {
    if (displayMode !== 'fullscreen') return
    e.preventDefault()
    setFollowing(false)
    if (e.ctrlKey || e.metaKey) {
      const factor = Math.exp(-Math.max(-40, Math.min(40, e.deltaY)) * 0.008)
      camTarget.current.scale = Math.min(1.35, Math.max(0.35, camTarget.current.scale * factor))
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
    setAgentCardOpen(false)
    if (target === 'inline') setTool('play')
    try {
      const res = await app.requestDisplayMode({ mode: target })
      setDisplayMode(res.mode)
    } catch {
      setDisplayMode(target)
    }
  }, [app, displayMode])

  useEffect(() => {
    if (publishOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (agentCardOpen) {
          event.preventDefault()
          setAgentCardOpen(false)
        } else if (displayMode === 'fullscreen') {
          event.preventDefault()
          void toggleFullscreen()
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [displayMode, publishOpen, agentCardOpen, toggleFullscreen])

  const handleSaveWord = (pageId: string, pageNumber: number, nextText: string) => {
    setWordEdits(prev => {
      const updated = { ...prev, [pageId]: nextText }
      recordWordEdit(app, job.courseId, pageId, pageNumber, nextText, updated)
      return updated
    })
    showToast(`Saved wording on page ${pageNumber}`)
  }

  const commitCourseRename = () => {
    const trimmed = courseTitleDraft.trim()
    setRenamingCourse(false)
    if (trimmed && trimmed !== effectiveCourseName) {
      setCourseTitleOverride(trimmed)
      void app.updateModelContext({
        content: [{ type: 'text', text: `The author renamed the course to "${trimmed}".` }],
      }).catch(() => {})
      showToast(`Renamed to "${trimmed}"`)
    }
  }

  const handlePressPublish = () => {
    if (job.phase !== 'ready') return
    setAgentCardOpen(false)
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
    showToast(`Opened ${effectiveCourseName} in Syntax`)
  }

  const handleOpenInCreate = () => {
    setAgentCardOpen(false)
    void app.openLink({ url: '#/create' })
    showToast('Opening in Syntax Create with full studio controls')
  }

  const ai = aiChoice(job.ai)
  const slots = Math.max(job.plannedPages ?? 0, job.pages.length)
  const waitingCount = making || job.phase === 'stopped' ? Math.max(0, slots - job.pages.length) : 0
  const hasAlert =
    (job.phase === 'stopped' || job.phase === 'problem' || job.phase === 'disconnected' || job.phase === 'offline') &&
    dismissedAlertPhase !== job.phase
  const isFullDesktop = displayMode === 'fullscreen' && !isPhone
  const connected = job.phase !== 'disconnected' && job.phase !== 'offline'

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

  return (
    <>
      <m.section
        layout={!still}
        layoutId="sx-paper-canvas"
        transition={{ duration: still ? 0 : 0.34, ease: [0.2, 0.85, 0.25, 1] }}
        className={`sx-paper-canvas${isFullDesktop ? ' is-fullscreen' : ''}`}
        aria-label={`Syntax, ${effectiveCourseName}`}
        data-phase={job.phase}
        data-testid="ai-window"
      >
        {/* Paper-style collapsible left outline (Full Screen desktop only, smoothly animated) */}
        <AnimatePresence>
          {isFullDesktop && sidebarOpen && (
            <m.aside
              key="paper-sidebar"
              className="sx-paper-sidebar"
              aria-label="Course Outline"
              data-testid="ai-window-sidebar"
              initial={{ opacity: 0, x: still ? 0 : -24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: still ? 0 : -24 }}
              transition={{ duration: still ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
            <div className="sx-paper-sidebar-head">
              {renamingCourse ? (
                <form
                  className="sx-paper-rename-form"
                  onSubmit={e => {
                    e.preventDefault()
                    commitCourseRename()
                  }}
                >
                  <input
                    type="text"
                    className="sx-paper-rename-input"
                    value={courseTitleDraft}
                    onChange={e => setCourseTitleDraft(e.target.value)}
                    onBlur={commitCourseRename}
                    autoFocus
                    aria-label="Course Name"
                  />
                </form>
              ) : (
                <button
                  type="button"
                  className="sx-paper-sidebar-title"
                  onClick={() => {
                    setCourseTitleDraft(effectiveCourseName)
                    setRenamingCourse(true)
                  }}
                  title="Click to rename course"
                >
                  <span>{effectiveCourseName}</span>
                  <Pencil size={12} className="sx-paper-title-pencil" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                className="sx-paper-sidebar-close"
                onClick={() => setSidebarOpen(false)}
                aria-label="Hide Outline"
                title="Hide Outline"
              >
                <PanelLeft size={15} aria-hidden="true" />
              </button>
            </div>

            <div className="sx-paper-sidebar-section">Pages</div>
            <ol className="sx-paper-outline-list">
              {job.pages.map((p, idx) => {
                const isSelected = idx === focusedIndex
                const isAiHere = making && idx === activeIndex
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      className={`sx-paper-outline-row${isSelected ? ' is-on' : ''}`}
                      onClick={() => {
                        setFollowing(idx === activeIndex)
                        setFocusedIndex(idx)
                        focusBoardAt(idx, 'fullscreen')
                      }}
                    >
                      <span className="sx-paper-outline-num">{String(idx + 1).padStart(2, '0')}</span>
                      <span className="sx-paper-outline-name">{p.lessonName}</span>
                      {isAiHere && <span className="sx-paper-dot" aria-hidden="true" />}
                    </button>
                  </li>
                )
              })}
              {Array.from({ length: waitingCount }, (_, idx) => (
                <li key={`ol-w-${idx}`} className="sx-paper-outline-wait" aria-hidden="true">
                  <span className="sx-paper-outline-num">{String(job.pages.length + idx + 1).padStart(2, '0')}</span>
                  <span>Waiting</span>
                </li>
              ))}
            </ol>

            <div className="sx-paper-sidebar-foot">
              <button type="button" className="sx-paper-agent-row" onClick={() => setAgentCardOpen(o => !o)}>
                <img src={ai.mark} alt="" className="sx-paper-agent-row-icon" />
                <span className="sx-paper-agent-row-text">
                  <strong>{ai.label}</strong>
                  <span>{connected ? 'Connected' : 'Disconnected'}</span>
                </span>
                <span className={`sx-paper-live-dot${connected ? ' is-live' : ''}`} aria-hidden="true" />
              </button>
              <button type="button" className="sx-paper-create-link" onClick={handleOpenInCreate}>
                <span>Open in Syntax Create</span>
                <ExternalLink size={13} aria-hidden="true" />
              </button>
            </div>
            </m.aside>
          )}
        </AnimatePresence>

        {/* Main area: clean header + full-width vertical stage + footer in inline; Paper canvas in Full Screen */}
        <div className="sx-paper-main">
          {/* Clean integrated header in inline mode (never collides with artboard); minimal HUD in Full Screen */}
          {!isFullDesktop ? (
            <header className="sx-paper-inline-bar">
              <button
                type="button"
                className="sx-paper-inline-identity"
                onClick={() => setAgentCardOpen(o => !o)}
                aria-expanded={agentCardOpen}
                aria-label={`${ai.label} connection and ${effectiveCourseName}`}
                data-testid="ai-window-agent-pill"
              >
                <span className="sx-paper-brand" aria-hidden="true">
                  <img src={ai.mark} alt="" />
                  <span className={`sx-paper-brand-dot${connected ? ' is-live' : ''}`} />
                </span>
                <span className="sx-paper-inline-titles">
                  <span className="sx-paper-course-name">{effectiveCourseName}</span>
                  <span className="sx-paper-status" role="status" aria-live="polite">
                    {(making || checking || job.phase === 'publishing') && <span className="sx-paper-dot" aria-hidden="true" />}
                    <AnimatePresence mode="wait" initial={false}>
                      <m.span
                        key={statusText(job)}
                        initial={{ opacity: 0, y: still ? 0 : 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: still ? 0 : -4 }}
                        transition={{ duration: still ? 0 : 0.16, ease: [0.22, 1, 0.36, 1] }}
                      >
                        {statusText(job)}
                      </m.span>
                    </AnimatePresence>
                  </span>
                </span>
              </button>
              <div className="sx-paper-inline-actions">
                {renderPrimaryAction()}
                <button
                  type="button"
                  className="sx-paper-glass-btn"
                  onClick={() => void toggleFullscreen()}
                  aria-label="Full Screen"
                  title="Full Screen"
                  data-testid="ai-window-fullscreen-btn"
                >
                  <Maximize2 size={16} aria-hidden="true" />
                </button>
              </div>
            </header>
          ) : (
            <>
              {/* Paper-style ultra-thin vertical tool rail in Full Screen */}
              <div className="sx-paper-tool-rail" role="toolbar" aria-label="Canvas Tools">
                {!sidebarOpen && (
                  <button
                    type="button"
                    className="sx-paper-tool-btn"
                    onClick={() => setSidebarOpen(true)}
                    aria-label="Show Outline"
                    title="Show Outline"
                  >
                    <PanelLeft size={15} aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  className={`sx-paper-tool-btn${tool === 'play' ? ' is-on' : ''}`}
                  onClick={() => setTool('play')}
                  aria-label="Select and Play"
                  title="Select and Play"
                >
                  <MousePointer2 size={15} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={`sx-paper-tool-btn${tool === 'pan' ? ' is-on' : ''}`}
                  onClick={() => setTool('pan')}
                  aria-label="Pan Canvas"
                  title="Pan Canvas"
                >
                  <Hand size={15} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={`sx-paper-tool-btn${tool === 'edit' ? ' is-on' : ''}`}
                  onClick={() => setTool(t => (t === 'edit' ? 'play' : 'edit'))}
                  aria-label="Edit Wording"
                  title="Edit Wording (click any page)"
                  data-testid="ai-window-edit-tool"
                >
                  <Pencil size={15} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="sx-paper-tool-btn"
                  onClick={() => focusBoardAt(focusedIndex, 'fullscreen')}
                  aria-label="Fit View"
                  title="Fit View"
                >
                  <Scan size={15} aria-hidden="true" />
                </button>
              </div>

              {/* In Full Screen, show course name pill ONLY when sidebar is closed (never duplicate!) */}
              {!sidebarOpen && (
                <button
                  type="button"
                  className="sx-paper-hud-left"
                  onClick={() => setAgentCardOpen(o => !o)}
                  aria-expanded={agentCardOpen}
                  data-testid="ai-window-agent-pill"
                >
                  <span className="sx-paper-brand" aria-hidden="true">
                    <img src={ai.mark} alt="" />
                    <span className={`sx-paper-brand-dot${connected ? ' is-live' : ''}`} />
                  </span>
                  <span className="sx-paper-course-name">{effectiveCourseName}</span>
                </button>
              )}

              {/* Top-right: quiet status + Publish + Exit Full Screen */}
              <div className="sx-paper-hud-right">
                <span className="sx-paper-fs-status" role="status" aria-live="polite">
                  {(making || checking || job.phase === 'publishing') && <span className="sx-paper-dot" aria-hidden="true" />}
                  <span>{statusText(job)}</span>
                </span>
                {renderPrimaryAction()}
                <button
                  type="button"
                  className="sx-paper-glass-btn"
                  onClick={() => void toggleFullscreen()}
                  aria-label="Exit Full Screen"
                  title="Exit Full Screen (Escape)"
                  data-testid="ai-window-fullscreen-close"
                >
                  <Minimize2 size={15} aria-hidden="true" />
                </button>
              </div>
            </>
          )}

          {/* Paper-style floating Connected AI card (smooth fade/scale) */}
          <AnimatePresence>
            {agentCardOpen && (
              <m.div
                key="agent-card"
                className="sx-paper-agent-card"
                data-testid="ai-window-agent-card"
                initial={{ opacity: 0, y: still ? 0 : -6, scale: still ? 1 : 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: still ? 0 : -6, scale: still ? 1 : 0.96 }}
                transition={{ duration: still ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
              >
              <div className="sx-paper-agent-card-top">
                <span className="sx-paper-agent-card-logo">
                  <img src={ai.mark} alt="" />
                </span>
                <div className="sx-paper-agent-card-info">
                  <strong>{ai.label} {connected ? 'Connected' : 'Disconnected'}</strong>
                  <span>{connected ? 'Connected via Syntax MCP' : 'Reconnect in Syntax Create'}</span>
                </div>
                <button
                  type="button"
                  className="sx-paper-card-x"
                  onClick={() => setAgentCardOpen(false)}
                  aria-label="Close"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              </div>
              <p className="sx-paper-agent-card-desc">
                {making
                  ? `${ai.label} is editing this draft live. You can play any page or edit wording without stopping it.`
                  : 'Your draft is synced to your Syntax account. Open Syntax Create for full studio controls and run history.'}
              </p>
              <div className="sx-paper-agent-card-actions">
                <button type="button" className="sx-paper-card-btn is-primary" onClick={handleOpenInCreate}>
                  <span>Open in Syntax Create</span>
                  <ExternalLink size={12} aria-hidden="true" />
                </button>
                {connected && onDisconnect && (
                  <button
                    type="button"
                    className="sx-paper-card-btn"
                    onClick={() => {
                      setAgentCardOpen(false)
                      onDisconnect()
                    }}
                  >
                    <Unplug size={12} aria-hidden="true" />
                    <span>Disconnect</span>
                  </button>
                )}
              </div>
              </m.div>
            )}
          </AnimatePresence>

          {/* Interactive viewport: full-width vertical stream inline, infinite horizontal Paper canvas in Full Screen */}
          <div
            ref={viewportRef}
            className={`sx-paper-viewport${isFullDesktop && tool === 'pan' ? ' is-pan-tool' : ''}`}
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
                  </div>
                  <div className="sx-paper-board is-building is-planning">
                    <span className="sx-paper-ghost-line" />
                    <span className="sx-paper-ghost-line is-short" />
                    <span className="sx-paper-ghost-line is-tall" />
                  </div>
                  <div className="sx-paper-below-pill" aria-hidden="true">
                    <span className="sx-paper-ai-pill">{ai.label}</span>
                  </div>
                </div>
              ) : (
                <>
                  {job.pages.map((item, idx) => {
                    const isHintedNeighbour = displayMode === 'inline' && idx !== focusedIndex
                    const slotX = isFullDesktop ? idx * ARTBOARD_STEP_X : 0
                    const slotY = isFullDesktop ? 0 : idx * ARTBOARD_STEP_Y
                    return (
                      <div
                        key={item.id}
                        className={`sx-paper-slot${isHintedNeighbour ? ' is-neighbour' : ''}`}
                        style={{
                          width: ARTBOARD_W,
                          transform: `translate3d(${slotX}px, ${slotY}px, 0)`,
                        }}
                      >
                        <CourseArtboard
                          item={item}
                          pageNumber={idx + 1}
                          isBuilding={making && idx === activeIndex}
                          isProblem={job.phase === 'problem' && item.id === job.problemPageId}
                          aiLabel={ai.label}
                          editMode={isFullDesktop && tool === 'edit'}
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
                  {Array.from({ length: waitingCount }, (_, idx) => {
                    const globalIdx = job.pages.length + idx
                    const slotX = isFullDesktop ? globalIdx * ARTBOARD_STEP_X : 0
                    const slotY = isFullDesktop ? 0 : globalIdx * ARTBOARD_STEP_Y
                    return (
                    <div
                      key={`ghost-${idx}`}
                      className="sx-paper-slot is-neighbour"
                      style={{
                        width: ARTBOARD_W,
                        transform: `translate3d(${slotX}px, ${slotY}px, 0)`,
                      }}
                      aria-hidden="true"
                    >
                      <div className="sx-paper-board-meta">
                        <span className="sx-paper-board-title">
                          <span className="sx-paper-board-num">{String(globalIdx + 1).padStart(2, '0')}</span>
                        </span>
                      </div>
                      <div className="sx-paper-board is-ghost">
                        <span className="sx-paper-ghost-line" />
                        <span className="sx-paper-ghost-line is-short" />
                      </div>
                    </div>
                    )
                  })}
                </>
              )}
            </div>
          </div>

          {/* Calm Paper-style non-blocking notification card (smooth slide + fade) */}
          <AnimatePresence>
            {hasAlert && job.problem && (
              <m.div
                key={job.phase}
                className={`sx-paper-notice is-${job.phase}`}
                role="alert"
                data-testid="ai-window-banner"
                initial={{ opacity: 0, y: still ? 0 : 12, scale: still ? 1 : 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: still ? 0 : 8, scale: still ? 1 : 0.97 }}
                transition={{ duration: still ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="sx-paper-notice-row">
                  <span className="sx-paper-notice-icon" aria-hidden="true">
                    {job.phase === 'offline' ? <WifiOff size={15} /> : <AlertCircle size={15} />}
                  </span>
                  <p className="sx-paper-notice-msg">{job.problem}</p>
                  <button
                    type="button"
                    className="sx-paper-card-x"
                    onClick={() => setDismissedAlertPhase(job.phase)}
                    aria-label="Dismiss"
                  >
                    <X size={13} aria-hidden="true" />
                  </button>
                </div>
                {job.phase === 'stopped' && onResume && (
                  <div className="sx-paper-notice-actions">
                    <button type="button" className="sx-paper-card-btn is-primary" onClick={onResume}>
                      Keep Building
                    </button>
                  </div>
                )}
              </m.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {toast && (
              <m.div
                key={toast}
                className="sx-paper-toast"
                role="status"
                initial={{ opacity: 0, y: still ? 0 : 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: still ? 0 : 6 }}
                transition={{ duration: still ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }}
              >
                {toast}
              </m.div>
            )}
          </AnimatePresence>

          {/* Clean integrated footer bar inline (zero overlap); minimal bottom-right zoom HUD in Full Screen */}
          {!isFullDesktop ? (
            <footer className="sx-paper-inline-foot">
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
            </footer>
          ) : (
            <div className="sx-paper-hud-bottom">
              <div />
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
                <div className="sx-paper-zoom-group" aria-label="Canvas Zoom">
                  <button type="button" className="sx-paper-glass-btn is-sm" onClick={() => nudgeZoom(-0.14)} aria-label="Zoom Out">
                    <Minus size={14} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="sx-paper-glass-btn is-sm"
                    onClick={() => focusBoardAt(focusedIndex, 'fullscreen')}
                    aria-label="Center Page"
                  >
                    Fit
                  </button>
                  <button type="button" className="sx-paper-glass-btn is-sm" onClick={() => nudgeZoom(0.14)} aria-label="Zoom In">
                    <Plus size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </m.section>

      {/* Phone Full Screen uses Syntax's shared Sheet so swipe-down closes it natively (N93). */}
      {isPhone && (
        <Sheet
          open={displayMode === 'fullscreen'}
          onClose={() => void toggleFullscreen()}
          title={effectiveCourseName}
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
                editMode={false}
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
            <strong className="sx-aiw-publish-value">{effectiveCourseName}</strong>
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
