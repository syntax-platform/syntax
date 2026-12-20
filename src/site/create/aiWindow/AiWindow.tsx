// Syntax's MCP App course canvas: built on excalidraw-mcp's architecture (MIT) + Paper's calm layout.
// Draws directly from the ONE shared `CourseJobSnapshot` in `@syntax-platform/course/actions` (Row A),
// shares `PageWordsEditor` & `kindName` with Syntax Create (Mismatch 6), and opens Create's deep links
// `#/create?publish=<id>` and `#/create?course=<id>` (Mismatch 5).
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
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
  Send,
  Sparkles,
  Unplug,
  WifiOff,
  X,
} from 'lucide-react'
import type { OpCall } from '@syntax-platform/course'
import type { CourseJobSnapshot } from '@syntax-platform/course/actions'
import { EMPTY_ANSWER, renderPage, type PageAnswer, type PageContext } from '../../course/pages'
import { siteCourseKinds } from '../../course/kinds'
import { aiChoice } from '../ai'
import { PageWordsEditor, type PageInputMap } from '../PageWordsEditor'
import { kindName } from '../pagePreview'
import { Key } from '../../ui/key'
import { Sheet } from '../../ui/sheet'
import { usePhone } from '../../ui/useMedia'
import { clearWordEdits, loadWordEdits, recordWordEdit, savePersonEditToServer, type PageWordEdits } from './editContext'
import {
  mergeCardPages,
  snapshotFromPayload,
  type CardLocalPhase,
  type CardPage,
  type DisplayMode,
  type McpAppBridge,
} from './mcpBridge'
import './aiWindow.css'

export interface SyntaxCourseAppCoreProps {
  app: McpAppBridge
  /** Person-only `spe_` edit token (from `POST /api/courses/:id/edit-token`) for saving card edits directly as `actor.kind = 'person'` (Mismatch 4). */
  editToken?: string | null
  /** Prototype-only hook: confirms publish inside the local demo sheet. Live MCP Apps open `#/create?publish=<id>`. */
  onConfirmPublish?: () => void
  onResume?: () => void
  onDisconnect?: () => void
}

type CanvasTool = 'play' | 'pan' | 'edit'

interface PageDraftOverride {
  lessonName?: string
  input?: PageInputMap
}

const INITIAL_SNAPSHOT: CourseJobSnapshot = {
  runId: 'waiting',
  aiName: 'AI',
  connected: true,
  state: 'working',
  line: 'Planning',
  startedAt: 0,
  updatedAt: 0,
  endedAt: null,
  courseId: null,
  courseName: 'Your Course',
  courseStatus: 'draft',
  version: null,
  publishedVersion: null,
  maker: null,
  active: null,
  pages: [],
}

const ARTBOARD_W = 460
const ARTBOARD_GAP = 48
const ARTBOARD_STEP_X = ARTBOARD_W + ARTBOARD_GAP
const ARTBOARD_STEP_Y = 590

/** Recognizes known AI brand icons from any free-form `aiName` string (Mismatch 7); falls back to neutral icon. */
function brandMarkFor(aiName: string): string | null {
  const low = aiName.toLowerCase()
  if (low.includes('claude')) return aiChoice('claude').mark
  if (low.includes('chatgpt') || low.includes('openai')) return aiChoice('chatgpt').mark
  if (low.includes('gemini')) return aiChoice('gemini').mark
  return null
}

function derivedStatusText(snapshot: CourseJobSnapshot, localPhase: CardLocalPhase, pageCount: number): string {
  if (localPhase === 'offline') return 'Offline'
  if (localPhase === 'checking') return 'Checking'
  if (localPhase === 'publishing') return 'Publishing'
  if (snapshot.courseStatus === 'published') return 'Live in Syntax'
  if (!snapshot.connected) return `${snapshot.aiName} disconnected`
  if (snapshot.problems && snapshot.problems.length > 0) return 'Needs a fix'
  if (snapshot.state === 'working') {
    if (snapshot.line) return snapshot.line
    return pageCount > 0 ? `Writing page ${pageCount}` : 'Planning'
  }
  if (snapshot.state === 'stopped') return 'Stopped partway'
  return `${pageCount} ${pageCount === 1 ? 'page' : 'pages'} ready`
}

interface ArtboardProps {
  item: CardPage
  pageNumber: number
  isBuilding: boolean
  isSelected: boolean
  isProblem: boolean
  isSolved: boolean
  aiLabel: string
  editMode: boolean
  panMode: boolean
  override?: PageDraftOverride
  onSaveOverride: (next: PageDraftOverride) => void
  onSolved: () => void
  onAskAi: (instruction: string) => void
  onFocusBoard: () => void
}

const QUICK_AI_TWEAKS = ['Make simpler', 'Make harder', 'Improve explanation'] as const

function CourseArtboard({
  item,
  pageNumber,
  isBuilding,
  isSelected,
  isProblem,
  isSolved,
  aiLabel,
  editMode,
  panMode,
  override,
  onSaveOverride,
  onSolved,
  onAskAi,
  onFocusBoard,
}: ArtboardProps) {
  const effectivePage = useMemo(
    () => (override?.input ? { ...item.page, input: override.input } : item.page),
    [item.page, override?.input],
  )
  const effectiveLessonName = override?.lessonName ?? item.lessonName
  const kindDecl = siteCourseKinds.get(effectivePage.kind)
  const question = kindDecl?.question
  const isGraded = Boolean(question && (question.graded ? question.graded(effectivePage.input) : true))

  const [answer, setAnswer] = useState<PageAnswer>(() =>
    question ? { value: question.begin(effectivePage.input), evaluation: 'unsubmitted' } : EMPTY_ANSWER,
  )
  const [tried, setTried] = useState<unknown[]>([])
  const [feedback, setFeedback] = useState<{ outcome: 'right' | 'wrong'; text: string } | null>(null)
  const [editing, setEditing] = useState(false)
  const [askOpen, setAskOpen] = useState(false)
  const [askDraft, setAskDraft] = useState('')
  const [draftInput, setDraftInput] = useState<PageInputMap>(() => (effectivePage.input ?? {}) as PageInputMap)
  const [draftLessonName, setDraftLessonName] = useState(effectiveLessonName)

  const pageId = item.page.id
  useEffect(() => {
    const q = siteCourseKinds.get(item.page.kind)?.question
    setAnswer(q ? { value: q.begin(item.page.input), evaluation: 'unsubmitted' } : EMPTY_ANSWER)
    setTried([])
    setFeedback(null)
    setEditing(false)
    setAskOpen(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageId])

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
      onSolved()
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
    onFocusBoard()
    setAskOpen(false)
    setDraftInput({ ...((effectivePage.input ?? {}) as PageInputMap) })
    setDraftLessonName(effectiveLessonName)
    setEditing(true)
  }

  const sendPageTweak = (intent: string) => {
    const trimmed = intent.trim()
    if (!trimmed) return
    setAskOpen(false)
    setAskDraft('')
    onAskAi(`On page ${pageNumber} ("${effectiveLessonName}", id "${item.page.id}"): ${trimmed}`)
  }

  const commitEdit = () => {
    setEditing(false)
    onSaveOverride({
      lessonName: draftLessonName.trim() || item.lessonName,
      input: draftInput,
    })
  }

  const stage = item.revealStage ?? 3

  return (
    <div
      className={`sx-paper-board-wrap${editMode ? ' is-edit-mode' : ''}`}
      onPointerDown={e => {
        if (!panMode) e.stopPropagation()
      }}
      onClick={() => {
        onFocusBoard()
        if (editMode && stage >= 1 && !editing) beginEdit()
      }}
      data-testid={`aiw-page-${item.page.id}`}
    >
      {/* Paper-style whisper-quiet label floating ABOVE the artboard */}
      <div className="sx-paper-board-meta">
        <span className="sx-paper-board-title">
          <span className="sx-paper-board-num">{String(pageNumber).padStart(2, '0')}</span>
          <span>{effectiveLessonName}</span>
          <span className="sx-paper-board-kind">· {kindName(effectivePage.kind)}</span>
          {isSolved && (
            <span className="sx-paper-solved-chip" aria-label="Solved">
              <Check size={10} strokeWidth={3} aria-hidden="true" />
            </span>
          )}
        </span>
        {stage >= 1 && !editing && (
          <div className="sx-paper-board-meta-right">
            <button
              type="button"
              className={`sx-paper-edit-btn${askOpen ? ' is-active' : ''}`}
              onClick={e => {
                e.stopPropagation()
                onFocusBoard()
                setAskOpen(o => !o)
              }}
              aria-expanded={askOpen}
              aria-label={`Ask ${aiLabel} about page ${pageNumber}`}
              data-testid={`aiw-ask-${item.page.id}`}
            >
              <Sparkles size={12} aria-hidden="true" />
              <span>Ask {aiLabel}</span>
            </button>
            <button
              type="button"
              className="sx-paper-edit-btn"
              onClick={e => {
                e.stopPropagation()
                beginEdit()
              }}
              aria-label={`Edit page ${pageNumber}`}
              data-testid={`aiw-edit-${item.page.id}`}
            >
              <Pencil size={12} aria-hidden="true" />
              <span>Edit</span>
            </button>
          </div>
        )}
      </div>

      {/* Bidirectional Ask AI quick-tweak popover */}
      <AnimatePresence>
        {askOpen && !editing && (
          <m.div
            key="ask-ai-pop"
            className="sx-paper-ask-pop"
            onClick={e => e.stopPropagation()}
            data-testid={`aiw-ask-pop-${item.page.id}`}
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="sx-paper-ask-chips">
              {QUICK_AI_TWEAKS.map(label => (
                <button
                  key={label}
                  type="button"
                  className="sx-paper-ask-chip"
                  onClick={() => sendPageTweak(label)}
                >
                  {label}
                </button>
              ))}
            </div>
            <form
              className="sx-paper-ask-form"
              onSubmit={e => {
                e.preventDefault()
                sendPageTweak(askDraft)
              }}
            >
              <input
                type="text"
                className="sx-paper-ask-input"
                placeholder={`Ask ${aiLabel} to change page ${pageNumber}...`}
                value={askDraft}
                onChange={e => setAskDraft(e.target.value)}
                aria-label={`Ask ${aiLabel} to change page ${pageNumber}`}
              />
              <button type="submit" className="sx-paper-ask-send" disabled={!askDraft.trim()} aria-label="Send">
                <Send size={12} aria-hidden="true" />
              </button>
            </form>
          </m.div>
        )}
      </AnimatePresence>

      {/* The artboard frame itself */}
      <div
        className={`sx-paper-board${isBuilding ? ' is-building' : ''}${isSelected && !isBuilding ? ' is-selected' : ''}${isProblem ? ' is-problem' : ''}${editMode && !editing ? ' is-edit-ready' : ''}`}
        data-reveal={stage}
        data-page-kind={effectivePage.kind}
      >
        {(isSelected || isBuilding) && !editing && (
          <>
            <span className="sx-paper-handle is-tl" aria-hidden="true" />
            <span className="sx-paper-handle is-tr" aria-hidden="true" />
            <span className="sx-paper-handle is-bl" aria-hidden="true" />
            <span className="sx-paper-handle is-br" aria-hidden="true" />
          </>
        )}

        {editing ? (
          <div
            className="sx-paper-editor-host"
            onClick={e => e.stopPropagation()}
            onKeyDown={e => {
              if (e.key === 'Escape') {
                e.stopPropagation()
                setEditing(false)
              }
            }}
          >
            <PageWordsEditor
              page={effectivePage}
              input={draftInput}
              lessonName={draftLessonName}
              onLessonNameChange={setDraftLessonName}
              onChange={setDraftInput}
              compact
              onSave={commitEdit}
              onCancel={() => setEditing(false)}
            />
          </div>
        ) : (
          <>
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
                      data-testid={`aiw-check-${item.page.id}`}
                    >
                      Check
                    </Key>
                  </div>
                )}
              </div>
            )}
          </>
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

export function SyntaxCourseAppCore({ app, editToken, onConfirmPublish, onResume, onDisconnect }: SyntaxCourseAppCoreProps) {
  const still = useReducedMotion() ?? false
  const isPhone = usePhone()

  const [snapshot, setSnapshot] = useState<CourseJobSnapshot>(INITIAL_SNAPSHOT)
  const [pages, setPages] = useState<CardPage[]>([])
  const [localPhase, setLocalPhase] = useState<CardLocalPhase>(null)
  const [displayMode, setDisplayMode] = useState<DisplayMode>('inline')
  const [following, setFollowing] = useState(true)
  const [focusedIndex, setFocusedIndex] = useState(0)
  const [overrides, setOverrides] = useState<Record<string, PageDraftOverride>>({})
  const [courseTitleOverride, setCourseTitleOverride] = useState<string | null>(null)
  const [renamingCourse, setRenamingCourse] = useState(false)
  const [courseTitleDraft, setCourseTitleDraft] = useState('')
  const [zoomPct, setZoomPct] = useState(88)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [tool, setTool] = useState<CanvasTool>('play')
  const [agentCardOpen, setAgentCardOpen] = useState(false)
  const [publishOpen, setPublishOpen] = useState(false)
  const [fallbackPublishUrl, setFallbackPublishUrl] = useState<string | null>(null)
  const [solvedIds, setSolvedIds] = useState<Record<string, true>>({})
  const [toast, setToast] = useState<string | null>(null)
  const [dismissedAlertKey, setDismissedAlertKey] = useState<string | null>(null)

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
  const courseIdRef = useRef<string | null>(null)

  const courseId = snapshot.courseId ?? 'draft-course'
  const effectiveCourseName = courseTitleOverride ?? snapshot.courseName ?? 'Your Course'
  const aiMark = brandMarkFor(snapshot.aiName)

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast(prev => (prev === msg ? null : prev)), 2800)
  }, [])

  // Connect to MCP App bridge: reads `_meta.syntax` (CourseJobSnapshot) with zero LLM bloat.
  useEffect(() => {
    const initCtx = app.getHostContext()
    if (initCtx?.displayMode) setDisplayMode(initCtx.displayMode)

    const applyIncoming = (payload: unknown) => {
      const { snapshot: next, revealStages, localPhase: nextLocal } = snapshotFromPayload(payload)
      if (!next) return
      if (next.courseId !== courseIdRef.current) {
        courseIdRef.current = next.courseId
        setCourseTitleOverride(null)
        if (next.courseId) {
          const saved = loadWordEdits(next.courseId)
          const loaded: Record<string, PageDraftOverride> = {}
          for (const [k, v] of Object.entries(saved)) loaded[k] = { input: { prompt: v } }
          setOverrides(loaded)
        } else {
          setOverrides({})
        }
      }
      setSnapshot(next)
      setLocalPhase(nextLocal ?? null)
      setDismissedAlertKey(null)
      if (next.promptPublish && next.courseStatus !== 'published') {
        setPublishOpen(true)
        setFallbackPublishUrl(null)
      }
      setPages(prev => mergeCardPages(next.pages?.length === 0 && !next.outline?.lessons.length ? [] : prev, next, revealStages))
      if (!next.pages?.length && !next.outline?.lessons.length) {
        setFollowing(true)
        setFocusedIndex(0)
      }
    }

    app.ontoolinputpartial = input => applyIncoming(input?.arguments ?? input)
    app.ontoolinput = input => applyIncoming(input?.arguments ?? input)
    app.ontoolresult = result => applyIncoming(result)
    app.onhostcontextchanged = ctx => {
      if (ctx.displayMode) setDisplayMode(ctx.displayMode)
      if (ctx.theme) document.documentElement.dataset.theme = ctx.theme
    }
    app.onteardown = async () => ({})
    app.onerror = err => app.sendLog?.({ level: 'error', logger: 'syntax-mcp-app', data: String(err) })
  }, [app])

  const making = snapshot.state === 'working' && localPhase !== 'checking' && localPhase !== 'offline'
  const checking = localPhase === 'checking'
  const firstProblem = snapshot.problems?.[0]
  const canPublish =
    snapshot.courseStatus !== 'published' &&
    snapshot.state === 'finished' &&
    snapshot.connected &&
    !firstProblem &&
    localPhase !== 'offline' &&
    localPhase !== 'checking' &&
    localPhase !== 'publishing' &&
    pages.length > 0

  const activeIndex = useMemo(() => {
    if (snapshot.active?.pageId) {
      const idx = pages.findIndex(p => p.page.id === snapshot.active!.pageId)
      if (idx >= 0) return idx
    }
    if (firstProblem?.pageId) {
      const idx = pages.findIndex(p => p.page.id === firstProblem.pageId)
      if (idx >= 0) return idx
    }
    return Math.max(0, pages.length - 1)
  }, [snapshot.active, firstProblem, pages])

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

  const zoomAt = useCallback(
    (nextScaleRaw: number, anchorX: number, anchorY: number) => {
      const nextScale = Math.min(1.6, Math.max(0.25, nextScaleRaw))
      const oldScale = camTarget.current.scale || 1
      if (Math.abs(nextScale - oldScale) < 0.0005) return
      const worldX = (anchorX - camTarget.current.x) / oldScale
      const worldY = (anchorY - camTarget.current.y) / oldScale
      camTarget.current = {
        scale: nextScale,
        x: anchorX - worldX * nextScale,
        y: anchorY - worldY * nextScale,
      }
      setZoomPct(Math.round(nextScale * 100))
      startCameraLoop()
    },
    [startCameraLoop],
  )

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
        const leftInset = sidebarOpen ? 290 : 70
        const availW = Math.max(320, vw - leftInset - 40)
        const fitScale = Math.min(0.94, Math.max(0.72, Math.min((vh - 140) / 560, availW / (ARTBOARD_W + 60))))
        const boardCenterX = index * ARTBOARD_STEP_X + ARTBOARD_W / 2
        const centerX = leftInset + availW / 2
        camTarget.current = {
          x: centerX - boardCenterX * fitScale,
          y: Math.max(76, (vh - 500 * fitScale) / 2),
          scale: fitScale,
        }
        setZoomPct(Math.round(fitScale * 100))
      } else {
        const inlineW = Math.min(640, vw - 32)
        const fitScale = Math.min(1, inlineW / ARTBOARD_W)
        const targetX = (vw - ARTBOARD_W * fitScale) / 2
        const targetY = 16 - index * ARTBOARD_STEP_Y * fitScale
        camTarget.current = { x: targetX, y: targetY, scale: fitScale }
        setZoomPct(Math.round(fitScale * 100))
      }
      startCameraLoop()
    },
    [displayMode, sidebarOpen, startCameraLoop],
  )

  const fitAllBoards = useCallback(() => {
    const vp = viewportRef.current
    if (!vp) return
    const vw = vp.clientWidth || 1200
    const vh = vp.clientHeight || 760
    const leftInset = sidebarOpen ? 290 : 70
    const availW = Math.max(320, vw - leftInset - 48)
    const availH = Math.max(300, vh - 160)
    const count = Math.max(1, pages.length)
    const totalW = count * ARTBOARD_W + Math.max(0, count - 1) * ARTBOARD_GAP
    const fitScale = Math.min(0.92, Math.max(0.28, Math.min(availW / totalW, availH / 540)))
    const centerX = leftInset + availW / 2
    camTarget.current = {
      scale: fitScale,
      x: centerX - (totalW * fitScale) / 2,
      y: Math.max(84, (vh - 500 * fitScale) / 2),
    }
    setFollowing(false)
    setZoomPct(Math.round(fitScale * 100))
    startCameraLoop()
  }, [pages.length, sidebarOpen, startCameraLoop])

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

  useEffect(() => {
    const vp = viewportRef.current
    if (!vp || displayMode !== 'fullscreen' || isPhone) return
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault()
      setFollowing(false)
      const rect = vp.getBoundingClientRect()
      const anchorX = e.clientX - rect.left
      const anchorY = e.clientY - rect.top
      const isPinchOrMod = e.ctrlKey || e.metaKey
      const isMouseWheelZoom =
        !e.shiftKey &&
        e.deltaX === 0 &&
        (e.deltaMode === 1 || (Math.abs(e.deltaY) >= 80 && Math.abs(e.deltaY) % 40 === 0))
      if (isPinchOrMod || isMouseWheelZoom) {
        const clamped = Math.max(-60, Math.min(60, e.deltaY))
        const factor = Math.exp(-clamped * (isPinchOrMod ? 0.01 : 0.0045))
        zoomAt(camTarget.current.scale * factor, anchorX, anchorY)
      } else {
        camTarget.current.x -= e.deltaX
        camTarget.current.y -= e.deltaY
        startCameraLoop()
      }
    }
    vp.addEventListener('wheel', handleWheel, { passive: false })
    return () => vp.removeEventListener('wheel', handleWheel)
  }, [displayMode, isPhone, startCameraLoop, zoomAt])

  const nudgeZoom = useCallback(
    (multiplier: number) => {
      const vp = viewportRef.current
      if (!vp) return
      setFollowing(false)
      const leftInset = sidebarOpen ? 290 : 70
      const anchorX = leftInset + Math.max(200, vp.clientWidth - leftInset - 40) / 2
      const anchorY = vp.clientHeight / 2
      zoomAt(camTarget.current.scale * multiplier, anchorX, anchorY)
    },
    [sidebarOpen, zoomAt],
  )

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
      const target = event.target as HTMLElement | null
      const isTyping = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      if (event.key === 'Escape') {
        if (agentCardOpen) {
          event.preventDefault()
          setAgentCardOpen(false)
        } else if (displayMode === 'fullscreen') {
          event.preventDefault()
          void toggleFullscreen()
        }
      } else if (!isTyping && pages.length > 1 && (event.key === 'ArrowRight' || event.key === 'ArrowLeft')) {
        const delta = event.key === 'ArrowRight' ? 1 : -1
        const nextIdx = Math.max(0, Math.min(pages.length - 1, focusedIndex + delta))
        if (nextIdx !== focusedIndex) {
          event.preventDefault()
          setFollowing(nextIdx === activeIndex)
          setFocusedIndex(nextIdx)
          focusBoardAt(nextIdx, displayMode)
        }
      } else if (displayMode === 'fullscreen' && !isTyping) {
        if (event.key === '=' || event.key === '+') {
          event.preventDefault()
          nudgeZoom(1.22)
        } else if (event.key === '-') {
          event.preventDefault()
          nudgeZoom(1 / 1.22)
        } else if (event.key === '0') {
          event.preventDefault()
          fitAllBoards()
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [displayMode, publishOpen, agentCardOpen, toggleFullscreen, nudgeZoom, fitAllBoards, pages.length, focusedIndex, activeIndex, focusBoardAt])

  const handleSaveOverride = (item: CardPage, pageNumber: number, next: PageDraftOverride) => {
    const pageId = item.page.id
    setOverrides(prev => {
      const updated = { ...prev, [pageId]: next }
      const flat: PageWordEdits = {}
      for (const [k, v] of Object.entries(updated)) {
        const text = (v.input?.prompt ?? v.input?.title ?? '') as string
        if (text) flat[k] = text
      }
      const summaryText = ((next.input?.prompt ?? next.input?.title ?? next.lessonName) as string) || ''
      recordWordEdit(app, courseId, pageId, pageNumber, summaryText, flat)
      return updated
    })

    // Mismatch 4 / Row C: when a person-only `spe_` token and `urls.ops` are present, save directly
    // to `POST /api/courses/:id/ops` so the edit is attributed to `actor.kind = 'person'`, broadcasts
    // live to Create, forces `stale_version` on stale AI writes, and survives `undo_run`.
    const opsUrl = snapshot.urls?.ops
    if (opsUrl && editToken) {
      const ops: OpCall[] = []
      if (next.input) {
        ops.push({
          op: 'page.set',
          args: { lessonId: item.lessonId, pageId, input: next.input },
        })
      }
      if (next.lessonName && next.lessonName !== item.lessonName) {
        ops.push({
          op: 'lesson.rename',
          args: { lessonId: item.lessonId, name: next.lessonName },
        })
      }
      if (ops.length > 0) {
        void savePersonEditToServer({
          opsUrl,
          editToken,
          baseVersion: snapshot.version,
          ops,
          summary: `Edited page ${pageNumber} from chat card`,
        }).then(res => {
          if (res.ok) {
            if (typeof res.version === 'number') {
              setSnapshot(prev => ({ ...prev, version: res.version! }))
            }
            showToast(`Saved page ${pageNumber}`)
          } else {
            showToast(res.error ?? 'Could not save page')
          }
        })
        return
      }
    }
    showToast(`Saved page ${pageNumber}`)
  }

  const commitCourseRename = () => {
    const trimmed = courseTitleDraft.trim()
    setRenamingCourse(false)
    if (trimmed && trimmed !== effectiveCourseName) {
      setCourseTitleOverride(trimmed)
      void app.updateModelContext({
        content: [{ type: 'text', text: `The author renamed the course to "${trimmed}".` }],
      }).catch(() => {})
      const opsUrl = snapshot.urls?.ops
      if (opsUrl && editToken) {
        void savePersonEditToServer({
          opsUrl,
          editToken,
          baseVersion: snapshot.version,
          ops: [{ op: 'course.rename', args: { name: trimmed } }],
          summary: `Renamed course to "${trimmed}" from chat card`,
        }).then(res => {
          if (res.ok && typeof res.version === 'number') {
            setSnapshot(prev => ({ ...prev, version: res.version! }))
          }
          showToast(res.ok ? `Renamed to "${trimmed}"` : (res.error ?? 'Could not rename course'))
        })
        return
      }
      showToast(`Renamed to "${trimmed}"`)
    }
  }

  const publishUrl = snapshot.urls?.publish ?? `#/create?publish=${encodeURIComponent(courseId)}`
  const createUrl = snapshot.urls?.create ?? `#/create?course=${encodeURIComponent(courseId)}`
  const openUrl = snapshot.urls?.open ?? `#/course/${encodeURIComponent(courseId)}`

  const askAi = useCallback(
    async (instruction: string) => {
      if (app.sendMessage) {
        try {
          const res = await app.sendMessage({
            role: 'user',
            content: [{ type: 'text', text: instruction }],
          })
          if (!res?.isError) {
            showToast(`Sent to ${snapshot.aiName}`)
            return
          }
        } catch {
          // Fall through to updateModelContext when host denies sendMessage.
        }
      }
      void app.updateModelContext({ content: [{ type: 'text', text: instruction }] }).catch(() => {})
      showToast(`Noted for ${snapshot.aiName}`)
    },
    [app, showToast, snapshot.aiName],
  )

  const handlePressPublish = () => {
    if (!canPublish) return
    setAgentCardOpen(false)
    setFallbackPublishUrl(null)
    setPublishOpen(true)
  }

  const handleConfirmPublish = async () => {
    if (firstProblem) return
    if (onConfirmPublish) {
      setPublishOpen(false)
      onConfirmPublish()
      return
    }
    try {
      const res = await app.openLink({ url: publishUrl })
      if (res && res.isError) {
        setFallbackPublishUrl(publishUrl)
      } else {
        setPublishOpen(false)
      }
    } catch {
      setFallbackPublishUrl(publishUrl)
    }
  }

  const handleDismissPublish = () => {
    setPublishOpen(false)
    setFallbackPublishUrl(null)
    if (snapshot.promptPublish) {
      void app.updateModelContext({
        content: [{ type: 'text', text: 'The author chose to keep editing before publishing.' }],
      }).catch(() => {})
    }
  }

  const handleOpenCourse = () => {
    void app.openLink({ url: openUrl })
    showToast(`Opened ${effectiveCourseName} in Syntax`)
  }

  const handleOpenInCreate = () => {
    setAgentCardOpen(false)
    void app.openLink({ url: createUrl })
    showToast('Opening in Syntax Create')
  }

  const isFullDesktop = displayMode === 'fullscreen' && !isPhone
  const connected = snapshot.connected && localPhase !== 'offline'
  const statusLine = derivedStatusText(snapshot, localPhase, pages.length)

  // Determine if a calm top-center alert should appear
  const alertKind: 'offline' | 'disconnected' | 'problem' | 'stopped' | null =
    localPhase === 'offline'
      ? 'offline'
      : !snapshot.connected
        ? 'disconnected'
        : firstProblem
          ? 'problem'
          : snapshot.state === 'stopped'
            ? 'stopped'
            : null

  const alertMessage =
    alertKind === 'problem'
      ? firstProblem!.message
      : snapshot.line ??
        (alertKind === 'offline'
          ? 'No internet connection. Your draft is saved here.'
          : alertKind === 'disconnected'
            ? `${snapshot.aiName} is disconnected. Reconnect in Syntax Create.`
            : alertKind === 'stopped'
              ? `${snapshot.aiName} stopped partway. Your draft is saved.`
              : null)

  const showAlert = Boolean(alertKind && alertMessage && dismissedAlertKey !== alertKind)

  const renderBrandIcon = (size = 14) =>
    aiMark ? <img src={aiMark} alt="" style={{ width: size, height: size }} /> : <Sparkles size={size} aria-hidden="true" />

  const renderPrimaryAction = () => {
    if (snapshot.courseStatus === 'published') {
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
        waiting={!canPublish}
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
        data-state={snapshot.state}
        data-testid="ai-window"
      >
        {/* Paper-style floating left outline (GPU-composited slide, zero canvas reflow) */}
        {isFullDesktop && (
          <aside
            className={`sx-paper-sidebar${sidebarOpen ? ' is-open' : ''}`}
            aria-label="Course Outline"
            aria-hidden={!sidebarOpen}
            data-testid="ai-window-sidebar"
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
              {pages.map((p, idx) => {
                const isSelected = idx === focusedIndex
                const isAiHere = making && idx === activeIndex
                return (
                  <li key={p.page.id}>
                    <button
                      type="button"
                      className={`sx-paper-outline-row${isSelected ? ' is-on' : ''}`}
                      onClick={() => {
                        setFollowing(idx === activeIndex)
                        setFocusedIndex(idx)
                        focusBoardAt(idx, 'fullscreen')
                      }}
                    >
                      {isSelected && (
                        <m.span
                          layoutId="sx-paper-outline-pill"
                          className="sx-paper-outline-bg"
                          transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                          aria-hidden="true"
                        />
                      )}
                      <span className="sx-paper-outline-num">{String(idx + 1).padStart(2, '0')}</span>
                      <span className="sx-paper-outline-name">{overrides[p.page.id]?.lessonName ?? p.lessonName}</span>
                      {solvedIds[p.page.id] && (
                        <Check size={12} strokeWidth={2.75} className="sx-paper-outline-check" aria-label="Solved" />
                      )}
                      {isAiHere && <span className="sx-paper-dot" aria-hidden="true" />}
                    </button>
                  </li>
                )
              })}
            </ol>

            <div className="sx-paper-sidebar-foot">
              <button type="button" className="sx-paper-agent-row" onClick={() => setAgentCardOpen(o => !o)}>
                <span className="sx-paper-agent-row-icon">{renderBrandIcon(18)}</span>
                <span className="sx-paper-agent-row-text">
                  <strong>{snapshot.aiName}</strong>
                  <span>{connected ? 'Connected' : 'Disconnected'}</span>
                </span>
                <span className={`sx-paper-live-dot${connected ? ' is-live' : ''}`} aria-hidden="true" />
              </button>
              <button type="button" className="sx-paper-create-link" onClick={handleOpenInCreate}>
                <span>Open in Syntax Create</span>
                <ExternalLink size={13} aria-hidden="true" />
              </button>
            </div>
          </aside>
        )}

        {/* Main area */}
        <div className="sx-paper-main">
          {!isFullDesktop ? (
            <header className="sx-paper-inline-bar">
              <button
                type="button"
                className="sx-paper-inline-identity"
                onClick={() => setAgentCardOpen(o => !o)}
                aria-expanded={agentCardOpen}
                aria-label={`${snapshot.aiName} connection and ${effectiveCourseName}`}
                data-testid="ai-window-agent-pill"
              >
                <span className="sx-paper-brand" aria-hidden="true">
                  {renderBrandIcon(14)}
                  <span className={`sx-paper-brand-dot${connected ? ' is-live' : ''}`} />
                </span>
                <span className="sx-paper-inline-titles">
                  <span className="sx-paper-course-name">{effectiveCourseName}</span>
                  <span className="sx-paper-status" role="status" aria-live="polite">
                    {(making || checking || localPhase === 'publishing') && <span className="sx-paper-dot" aria-hidden="true" />}
                    <AnimatePresence mode="wait" initial={false}>
                      <m.span
                        key={statusLine}
                        initial={{ opacity: 0, y: still ? 0 : 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: still ? 0 : -4 }}
                        transition={{ duration: still ? 0 : 0.16, ease: [0.22, 1, 0.36, 1] }}
                      >
                        {statusLine}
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
              <div className={`sx-paper-tool-rail${sidebarOpen ? ' is-shifted' : ''}`} role="toolbar" aria-label="Canvas Tools">
                <button
                  type="button"
                  className={`sx-paper-tool-btn${sidebarOpen ? ' is-on' : ''}`}
                  onClick={() => setSidebarOpen(o => !o)}
                  aria-label={sidebarOpen ? 'Hide Outline' : 'Show Outline'}
                  title={sidebarOpen ? 'Hide Outline' : 'Show Outline'}
                >
                  <PanelLeft size={15} aria-hidden="true" />
                </button>
                <span className="sx-paper-tool-sep" aria-hidden="true" />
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
                  onClick={fitAllBoards}
                  aria-label="Fit All Pages (0)"
                  title="Fit All Pages (0)"
                >
                  <Scan size={15} aria-hidden="true" />
                </button>
              </div>

              {!sidebarOpen && (
                <button
                  type="button"
                  className="sx-paper-hud-left"
                  onClick={() => setAgentCardOpen(o => !o)}
                  aria-expanded={agentCardOpen}
                  data-testid="ai-window-agent-pill"
                >
                  <span className="sx-paper-brand" aria-hidden="true">
                    {renderBrandIcon(14)}
                    <span className={`sx-paper-brand-dot${connected ? ' is-live' : ''}`} />
                  </span>
                  <span className="sx-paper-course-name">{effectiveCourseName}</span>
                </button>
              )}

              <div className="sx-paper-hud-right">
                <span className="sx-paper-fs-status" role="status" aria-live="polite">
                  {(making || checking || localPhase === 'publishing') && <span className="sx-paper-dot" aria-hidden="true" />}
                  <span>{statusLine}</span>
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

          {/* Paper-style floating Connected AI card */}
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
                  <span className="sx-paper-agent-card-logo">{renderBrandIcon(19)}</span>
                  <div className="sx-paper-agent-card-info">
                    <strong>{snapshot.aiName} {connected ? 'Connected' : 'Disconnected'}</strong>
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
                    ? `${snapshot.aiName} is editing this draft live. You can play any page or edit wording without stopping it.`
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

          {/* Interactive viewport */}
          <div
            ref={viewportRef}
            className={`sx-paper-viewport${isFullDesktop && tool === 'pan' ? ' is-pan-tool' : ''}`}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            data-testid={displayMode === 'fullscreen' ? 'ai-window-fullscreen-grid' : 'ai-window-stage'}
          >
            <div ref={worldRef} className="sx-paper-world">
              {pages.length === 0 ? (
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
                    <span className="sx-paper-ai-pill">{snapshot.aiName}</span>
                  </div>
                </div>
              ) : (
                pages.map((item, idx) => {
                  const isHintedNeighbour = displayMode === 'inline' && idx !== focusedIndex
                  const slotX = isFullDesktop ? idx * ARTBOARD_STEP_X : 0
                  const slotY = isFullDesktop ? 0 : idx * ARTBOARD_STEP_Y
                  return (
                    <div
                      key={item.page.id}
                      className={`sx-paper-slot${isHintedNeighbour ? ' is-neighbour' : ''}`}
                      style={{
                        width: ARTBOARD_W,
                        transform: `translate3d(${slotX}px, ${slotY}px, 0)`,
                      }}
                    >
                      <m.div
                        initial={{ opacity: 0, scale: still ? 1 : 0.96 }}
                        animate={{ opacity: isHintedNeighbour ? 0.42 : 1, scale: 1 }}
                        transition={{ duration: still ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
                      >
                        <CourseArtboard
                          item={item}
                          pageNumber={idx + 1}
                          isBuilding={making && idx === activeIndex}
                          isSelected={isFullDesktop && idx === focusedIndex}
                          isProblem={Boolean(firstProblem && item.page.id === firstProblem.pageId)}
                          isSolved={Boolean(solvedIds[item.page.id])}
                          aiLabel={snapshot.aiName}
                          editMode={isFullDesktop && tool === 'edit'}
                          panMode={isFullDesktop && tool === 'pan'}
                          override={overrides[item.page.id]}
                          onSaveOverride={patch => handleSaveOverride(item, idx + 1, patch)}
                          onSolved={() => setSolvedIds(prev => (prev[item.page.id] ? prev : { ...prev, [item.page.id]: true }))}
                          onAskAi={msg => void askAi(msg)}
                          onFocusBoard={() => {
                            setFollowing(idx === activeIndex)
                            setFocusedIndex(idx)
                            focusBoardAt(idx, displayMode)
                          }}
                        />
                      </m.div>
                    </div>
                  )
                })
              )}
            </div>
          </div>

          {/* Unified top-center notification pill */}
          <div className="sx-paper-notice-anchor">
            <AnimatePresence>
              {showAlert || toast ? (
                <m.div
                  key={toast ? `toast-${toast}` : `alert-${alertKind}`}
                  className={`sx-paper-notice${toast ? ' is-info' : ` is-${alertKind}`}`}
                  role={toast ? 'status' : 'alert'}
                  data-testid={toast ? undefined : 'ai-window-banner'}
                  initial={{ opacity: 0, y: still ? 0 : -10, scale: still ? 1 : 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: still ? 0 : -8, scale: still ? 1 : 0.96 }}
                  transition={{ duration: still ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
                >
                  <span className="sx-paper-notice-badge" aria-hidden="true">
                    {toast ? (
                      <Check size={14} strokeWidth={2.5} />
                    ) : alertKind === 'offline' ? (
                      <WifiOff size={14} />
                    ) : (
                      <AlertCircle size={14} />
                    )}
                  </span>
                  <div className="sx-paper-notice-body">
                    <strong className="sx-paper-notice-title">
                      {toast
                        ? toast
                        : alertKind === 'stopped'
                          ? `${snapshot.aiName} paused`
                          : alertKind === 'problem'
                            ? 'Check found an issue'
                            : alertKind === 'disconnected'
                              ? `${snapshot.aiName} disconnected`
                              : 'You are offline'}
                    </strong>
                    {!toast && alertMessage && <p className="sx-paper-notice-msg">{alertMessage}</p>}
                  </div>
                  {!toast && alertKind === 'stopped' && onResume && (
                    <button type="button" className="sx-paper-card-btn is-primary" onClick={onResume}>
                      Resume
                    </button>
                  )}
                  {!toast && alertKind === 'problem' && firstProblem?.pageId && (
                    <button
                      type="button"
                      className="sx-paper-card-btn is-primary"
                      onClick={() => {
                        const idx = pages.findIndex(p => p.page.id === firstProblem.pageId)
                        if (idx >= 0) {
                          setFollowing(false)
                          setFocusedIndex(idx)
                          focusBoardAt(idx, displayMode)
                        }
                      }}
                    >
                      Go to Page
                    </button>
                  )}
                  {!toast && alertKind && (
                    <button
                      type="button"
                      className="sx-paper-card-x"
                      onClick={() => setDismissedAlertKey(alertKind)}
                      aria-label="Dismiss"
                    >
                      <X size={13} aria-hidden="true" />
                    </button>
                  )}
                </m.div>
              ) : null}
            </AnimatePresence>
          </div>

          {/* Inline footer bar or Full Screen bottom-right zoom HUD */}
          {!isFullDesktop ? (
            <footer className="sx-paper-inline-foot">
              <div className="sx-paper-stepper">
                <button
                  type="button"
                  className="sx-paper-step-btn"
                  disabled={focusedIndex <= 0}
                  onClick={() => {
                    const prevIdx = Math.max(0, focusedIndex - 1)
                    setFollowing(prevIdx === activeIndex)
                    setFocusedIndex(prevIdx)
                    focusBoardAt(prevIdx, displayMode)
                  }}
                  aria-label="Previous Page"
                >
                  <ChevronLeft size={14} aria-hidden="true" />
                </button>
                <div className="sx-paper-dots" role="tablist" aria-label="Course Pages">
                  {pages.map((p, i) => {
                    const on = i === focusedIndex
                    const isAiHere = making && i === activeIndex
                    const solved = Boolean(solvedIds[p.page.id])
                    return (
                      <button
                        key={p.page.id}
                        type="button"
                        role="tab"
                        aria-selected={on}
                        aria-label={`Page ${i + 1}, ${p.lessonName}${solved ? ', solved' : ''}`}
                        data-page-id={p.page.id}
                        className={`sx-paper-dot-btn${on ? ' is-on' : ''}${isAiHere ? ' is-ai' : ''}${solved ? ' is-solved' : ''}`}
                        onClick={() => {
                          const isLive = i === activeIndex
                          setFollowing(isLive)
                          setFocusedIndex(i)
                          focusBoardAt(i, displayMode)
                        }}
                      >
                        {on && (
                          <m.span
                            layoutId="sx-paper-dot-pill"
                            className="sx-paper-dot-bg"
                            transition={{ type: 'spring', stiffness: 520, damping: 36 }}
                            aria-hidden="true"
                          />
                        )}
                        <span className="sx-paper-dot-label">
                          {solved ? <Check size={11} strokeWidth={3} aria-hidden="true" /> : i + 1}
                        </span>
                      </button>
                    )
                  })}
                </div>
                <button
                  type="button"
                  className="sx-paper-step-btn"
                  disabled={focusedIndex >= pages.length - 1}
                  onClick={() => {
                    const nextIdx = Math.min(pages.length - 1, focusedIndex + 1)
                    setFollowing(nextIdx === activeIndex)
                    setFocusedIndex(nextIdx)
                    focusBoardAt(nextIdx, displayMode)
                  }}
                  aria-label="Next Page"
                >
                  <ChevronRight size={14} aria-hidden="true" />
                </button>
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
                  Follow {snapshot.aiName}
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
                    Follow {snapshot.aiName}
                  </button>
                )}
                <div className="sx-paper-zoom-group" aria-label="Canvas Zoom">
                  <button
                    type="button"
                    className="sx-paper-glass-btn is-sm"
                    onClick={() => nudgeZoom(1 / 1.22)}
                    aria-label="Zoom Out (-)"
                    title="Zoom Out (-)"
                  >
                    <Minus size={14} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="sx-paper-glass-btn is-sm is-pct"
                    onClick={fitAllBoards}
                    aria-label="Fit All Pages (0)"
                    title="Click to Fit All Pages (0)"
                  >
                    {zoomPct}%
                  </button>
                  <button
                    type="button"
                    className="sx-paper-glass-btn is-sm"
                    onClick={() => nudgeZoom(1.22)}
                    aria-label="Zoom In (+)"
                    title="Zoom In (+)"
                  >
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
          description={statusLine}
          width="gallery"
          testId="ai-window-fullscreen"
          footer={renderPrimaryAction()}
        >
          <div className="sx-paper-phone-list" data-testid="ai-window-fullscreen-grid">
            {pages.map((item, idx) => (
              <CourseArtboard
                key={item.page.id}
                item={item}
                pageNumber={idx + 1}
                isBuilding={making && idx === activeIndex}
                isSelected={false}
                isProblem={Boolean(firstProblem && item.page.id === firstProblem.pageId)}
                isSolved={Boolean(solvedIds[item.page.id])}
                aiLabel={snapshot.aiName}
                editMode={false}
                panMode={false}
                override={overrides[item.page.id]}
                onSaveOverride={patch => handleSaveOverride(item, idx + 1, patch)}
                onSolved={() => setSolvedIds(prev => (prev[item.page.id] ? prev : { ...prev, [item.page.id]: true }))}
                onAskAi={msg => void askAi(msg)}
                onFocusBoard={() => setFocusedIndex(idx)}
              />
            ))}
          </div>
        </Sheet>
      )}

      {/* Human-in-the-loop Publish Confirmation Window: opened by Publish click OR by AI's `prepare_publish` (`promptPublish: true`).
          AI can NEVER publish on its own (N81); only the person's press opens `#/create?publish=<id>` or confirms. */}
      <Sheet
        open={publishOpen}
        onClose={handleDismissPublish}
        title="Publish Course"
        description="Only your click publishes this course to your Syntax profile."
        testId="ai-window-publish-sheet"
        footer={
          <div className="sx-aiw-publish-footer">
            <Key tone="quiet" size="small" width="words" onClick={handleDismissPublish}>
              Keep Editing
            </Key>
            <Key
              tone="ink"
              size="small"
              width="words"
              waiting={Boolean(firstProblem)}
              onClick={() => void handleConfirmPublish()}
              data-testid="ai-window-publish-confirm"
            >
              Publish Course
            </Key>
          </div>
        }
      >
        <div className="sx-aiw-publish-body">
          <div className="sx-aiw-publish-head">
            <div>
              <strong className="sx-aiw-publish-course">{effectiveCourseName}</strong>
              <p className="sx-aiw-publish-by">
                Made by {snapshot.maker?.name ?? 'Your Account'} · with {snapshot.aiName}
              </p>
            </div>
            <span className="sx-aiw-publish-chip">
              {snapshot.courseStatus === 'published' ? 'Live in Syntax' : 'Not Published Yet'}
            </span>
          </div>

          <div className={`sx-aiw-publish-check${firstProblem ? ' is-error' : ' is-ok'}`}>
            {firstProblem ? (
              <>
                <AlertCircle size={15} aria-hidden="true" />
                <div className="sx-aiw-publish-check-copy">
                  <strong>{snapshot.problems?.length ?? 1} check issue before publishing</strong>
                  <span>{firstProblem.message}</span>
                </div>
                <button
                  type="button"
                  className="sx-paper-card-btn is-primary"
                  onClick={() => {
                    setPublishOpen(false)
                    void askAi(`Fix the check issue before publishing: ${firstProblem.message}`)
                  }}
                >
                  Fix with {snapshot.aiName}
                </button>
              </>
            ) : (
              <>
                <Check size={15} strokeWidth={2.5} aria-hidden="true" />
                <span>
                  All {pages.length} {pages.length === 1 ? 'page passes' : 'pages pass'} the Syntax checker
                </span>
              </>
            )}
          </div>

          <div className="sx-aiw-publish-preview" aria-label="Pages in this course">
            {pages.map((p, idx) => (
              <div key={p.page.id} className="sx-aiw-publish-page-pill">
                <span className="sx-paper-board-num">{String(idx + 1).padStart(2, '0')}</span>
                <span className="sx-aiw-publish-page-name">{overrides[p.page.id]?.lessonName ?? p.lessonName}</span>
                <span className="sx-aiw-publish-page-kind">{kindName(p.page.kind)}</span>
                {solvedIds[p.page.id] && <Check size={11} strokeWidth={3} className="sx-paper-outline-check" aria-label="Solved" />}
              </div>
            ))}
          </div>

          {fallbackPublishUrl && (
            <div className="sx-aiw-publish-fallback" role="status">
              <span>Your host blocked opening the link. Open this address in Syntax to publish:</span>
              <code>{fallbackPublishUrl}</code>
            </div>
          )}
        </div>
      </Sheet>
    </>
  )
}

export { clearWordEdits }
