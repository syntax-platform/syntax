// Syntax's MCP App course card and Paper-inspired Full Screen canvas.
// Architecture adapted from excalidraw-mcp/src/mcp-app.tsx (MIT): driven by McpAppBridge
// (ontoolinputpartial, ontoolinput, ontoolresult, onhostcontextchanged, requestDisplayMode, openLink).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import { AlertCircle, Check, ExternalLink, Maximize2, Pencil, RotateCcw, WifiOff, X } from 'lucide-react'
import type { PageDoc } from '@syntax-platform/course'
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
  /** Called when the person confirms Publish in Syntax's own Publish sheet (used by the prototype). */
  onConfirmPublish?: () => void
  /** Called when the person clicks Resume on the Stopped Partway state (prototype convenience). */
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

function statusLine(job: AiWindowJob): string {
  const count = job.pages.length
  const aiLabel = aiChoice(job.ai).label
  switch (job.phase) {
    case 'making':
      return job.plannedPages
        ? `${aiLabel} is writing page ${Math.min(count, job.plannedPages) || 1} of ${job.plannedPages}`
        : `${aiLabel} is planning the course`
    case 'checking':
      return 'Checking every page'
    case 'ready':
      return `${count} ${count === 1 ? 'page' : 'pages'}, ready to publish`
    case 'publishing':
      return 'Publishing to your account'
    case 'published':
      return 'Live in Syntax'
    case 'stopped':
      return 'Stopped partway'
    case 'problem':
      return 'Needs a fix before publishing'
    case 'disconnected':
      return `${aiLabel} disconnected`
    case 'offline':
      return 'Offline'
  }
}

interface PlayablePageProps {
  item: AiWindowPage
  pageNumber: number
  isBuilding: boolean
  aiLabel: string
  editedHeadline?: string
  onSaveHeadline: (next: string) => void
  compact?: boolean
}

function PlayablePage({
  item,
  pageNumber,
  isBuilding,
  aiLabel,
  editedHeadline,
  onSaveHeadline,
  compact = false,
}: PlayablePageProps) {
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

  // Reset answer state only if the page identity changes (never on streaming stage updates).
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
      className={`sx-aiw-artboard${isBuilding ? ' is-building' : ''}${compact ? ' is-compact' : ''}`}
      data-reveal={stage}
      data-page-kind={effectivePage.kind}
      data-testid={`aiw-page-${item.id}`}
    >
      {isBuilding && (
        <span className="sx-aiw-active-tag" aria-hidden="true">
          {aiLabel}
        </span>
      )}

      <div className="sx-aiw-artboard-top">
        <span className="sx-aiw-lesson-label">
          <span className="sx-aiw-page-num">{String(pageNumber).padStart(2, '0')}</span>
          <span>{item.lessonName}</span>
        </span>
        {headlineAvailable && stage >= 1 && !editing && (
          <button
            type="button"
            className="sx-aiw-edit-btn"
            onClick={beginEdit}
            aria-label={`Edit wording on page ${pageNumber}`}
            title="Edit wording"
            data-testid={`aiw-edit-${item.id}`}
          >
            <Pencil size={13} aria-hidden="true" />
            <span>Edit Word</span>
          </button>
        )}
      </div>

      {editing && (
        <form
          className="sx-aiw-inline-edit"
          onSubmit={e => {
            e.preventDefault()
            commitEdit()
          }}
        >
          <input
            ref={inputRef}
            type="text"
            className="sx-aiw-inline-input"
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

      <div className="sx-aiw-live-page">{renderPage(effectivePage, context)}</div>

      {isGraded && stage >= 3 && (
        <div className="sx-aiw-play-bar">
          {feedback ? (
            <div className={`sx-aiw-feedback is-${feedback.outcome}`} role="status">
              <span className="sx-aiw-feedback-badge">
                {feedback.outcome === 'right' ? (
                  <>
                    <Check size={13} strokeWidth={2.5} aria-hidden="true" />
                    Right
                  </>
                ) : (
                  'Try Again'
                )}
              </span>
              <span className="sx-aiw-feedback-text">{feedback.text}</span>
              <button type="button" className="sx-aiw-text-action" onClick={handleReset}>
                <RotateCcw size={12} aria-hidden="true" />
                Reset
              </button>
            </div>
          ) : (
            <div className="sx-aiw-play-actions">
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
  )
}

export function SyntaxCourseAppCore({ app, onConfirmPublish, onResume }: SyntaxCourseAppCoreProps) {
  const still = useReducedMotion() ?? false
  const isPhone = usePhone()

  const [job, setJob] = useState<AiWindowJob>(INITIAL_JOB)
  const [displayMode, setDisplayMode] = useState<DisplayMode>('inline')
  const [pickedId, setPickedId] = useState<string | null>(null)
  const [wordEdits, setWordEdits] = useState<PageWordEdits>(() => loadWordEdits(INITIAL_JOB.courseId))
  const [publishOpen, setPublishOpen] = useState(false)
  const [openNotice, setOpenNotice] = useState(false)
  const stripRef = useRef<HTMLOListElement>(null)
  const courseIdRef = useRef(job.courseId)

  // Connect to the MCP App bridge (identical lifecycle to excalidraw-mcp/src/mcp-app.tsx).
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
      if (next.pages.length === 0) setPickedId(null)
    }

    app.ontoolinputpartial = input => {
      applyIncoming(input?.arguments ?? input)
    }
    app.ontoolinput = input => {
      applyIncoming(input?.arguments ?? input)
    }
    app.ontoolresult = result => {
      applyIncoming(result?.structuredContent ?? result)
    }
    app.onhostcontextchanged = ctx => {
      if (ctx.displayMode) setDisplayMode(ctx.displayMode)
      if (ctx.theme) document.documentElement.dataset.theme = ctx.theme
    }
    app.onteardown = async () => ({})
    app.onerror = err => {
      app.sendLog?.({ level: 'error', logger: 'syntax-mcp-app', data: String(err) })
    }
  }, [app])

  const making = job.phase === 'making'
  const checking = job.phase === 'checking'
  const activePage =
    (job.activePageId ? job.pages.find(p => p.id === job.activePageId) : undefined) ??
    job.pages[job.pages.length - 1]

  const shown =
    (pickedId ? job.pages.find(p => p.id === pickedId) : undefined) ??
    (job.problemPageId && job.phase === 'problem' ? job.pages.find(p => p.id === job.problemPageId) : undefined) ??
    activePage

  const following = !pickedId || pickedId === activePage?.id

  // Keep the newest page chip in view horizontally inside the strip (never scrolling the outer page).
  useEffect(() => {
    if (!following || !activePage) return
    const strip = stripRef.current
    const chip = strip?.querySelector<HTMLElement>(`[data-page-id="${CSS.escape(activePage.id)}"]`)
    if (!strip || !chip) return
    const targetLeft = chip.offsetLeft - strip.clientWidth / 2 + chip.clientWidth / 2
    strip.scrollTo({ left: Math.max(0, targetLeft), behavior: still ? 'auto' : 'smooth' })
  }, [activePage, following, still])

  const toggleFullscreen = useCallback(async () => {
    const target: DisplayMode = displayMode === 'fullscreen' ? 'inline' : 'fullscreen'
    try {
      const res = await app.requestDisplayMode({ mode: target })
      setDisplayMode(res.mode)
    } catch {
      setDisplayMode(target)
    }
  }, [app, displayMode])

  // Escape leaves Full Screen cleanly (unless Publish sheet is open on top, which handles Escape itself).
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
          <ExternalLink size={15} aria-hidden="true" />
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

  const renderSpread = () => (
    <div className="sx-aiw-canvas-grid" data-testid="ai-window-fullscreen-grid">
      {job.pages.map((item, idx) => {
        const isAiActive = making && item.id === activePage?.id
        const isProblem = job.phase === 'problem' && item.id === job.problemPageId
        return (
          <div
            key={item.id}
            className={`sx-aiw-canvas-cell${isProblem ? ' is-problem' : ''}`}
            onClick={() => setPickedId(item.id === activePage?.id ? null : item.id)}
          >
            <PlayablePage
              item={item}
              pageNumber={idx + 1}
              isBuilding={isAiActive}
              aiLabel={ai.label}
              editedHeadline={wordEdits[item.id]}
              onSaveHeadline={next => handleSaveWord(item.id, idx + 1, next)}
            />
          </div>
        )
      })}
      {Array.from({ length: waitingCount }, (_, idx) => (
        <div key={`ghost-${idx}`} className="sx-aiw-canvas-ghost" aria-hidden="true">
          <span className="sx-aiw-page-num">{String(job.pages.length + idx + 1).padStart(2, '0')}</span>
          <span className="sx-aiw-ghost-line" />
          <span className="sx-aiw-ghost-line is-short" />
        </div>
      ))}
    </div>
  )

  return (
    <>
      <m.section
        layout={!still}
        layoutId="sx-aiw-card"
        className="sx-aiw"
        aria-label={`Syntax, ${job.courseName}`}
        data-phase={job.phase}
        data-testid="ai-window"
      >
        <header className="sx-aiw-head">
          <div className="sx-aiw-brand" aria-hidden="true">
            <img src={ai.mark} alt="" className="sx-aiw-ai-mark" />
          </div>
          <div className="sx-aiw-titles">
            <h2 className="sx-aiw-name">{job.courseName}</h2>
            <p className="sx-aiw-status" role="status" aria-live="polite">
              {(making || checking || job.phase === 'publishing') && (
                <span className="sx-aiw-dot" aria-hidden="true" />
              )}
              <span>{statusLine(job)}</span>
            </p>
          </div>
          <div className="sx-aiw-head-actions">
            <button
              type="button"
              className="sx-aiw-icon-btn"
              onClick={() => void toggleFullscreen()}
              aria-label="Full Screen"
              title="Full Screen"
              data-testid="ai-window-fullscreen-btn"
            >
              <Maximize2 size={16} aria-hidden="true" />
            </button>
            {renderPrimaryAction()}
          </div>
        </header>

        {hasAlert && job.problem && (
          <div className={`sx-aiw-banner is-${job.phase}`} role="alert" data-testid="ai-window-banner">
            {job.phase === 'offline' ? (
              <WifiOff size={16} aria-hidden="true" />
            ) : (
              <AlertCircle size={16} aria-hidden="true" />
            )}
            <span className="sx-aiw-banner-text">{job.problem}</span>
            {job.phase === 'stopped' && onResume && (
              <button type="button" className="sx-aiw-banner-action" onClick={onResume}>
                Keep Building
              </button>
            )}
          </div>
        )}

        {openNotice && (
          <div className="sx-aiw-open-toast" role="status">
            Opened {job.courseName} in Syntax
          </div>
        )}

        <div className="sx-aiw-stage">
          <AnimatePresence mode="popLayout" initial={false}>
            {shown ? (
              <m.div
                key={shown.id}
                className="sx-aiw-stage-inner"
                initial={{ opacity: 0, y: still ? 0 : 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: still ? 0 : -8 }}
                transition={{ duration: 0.24, ease: [0.2, 0.8, 0.2, 1] }}
              >
                <PlayablePage
                  item={shown}
                  pageNumber={job.pages.findIndex(p => p.id === shown.id) + 1}
                  isBuilding={making && shown.id === activePage?.id}
                  aiLabel={ai.label}
                  editedHeadline={wordEdits[shown.id]}
                  onSaveHeadline={next =>
                    handleSaveWord(shown.id, job.pages.findIndex(p => p.id === shown.id) + 1, next)
                  }
                  compact
                />
              </m.div>
            ) : (
              <m.div
                key="planning"
                className="sx-aiw-planning"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <div className="sx-aiw-artboard is-building is-planning">
                  <span className="sx-aiw-active-tag" aria-hidden="true">
                    {ai.label}
                  </span>
                  <span className="sx-aiw-ghost-line" />
                  <span className="sx-aiw-ghost-line is-short" />
                  <span className="sx-aiw-ghost-line is-tall" />
                </div>
              </m.div>
            )}
          </AnimatePresence>

          {making && !following && activePage && (
            <button
              type="button"
              className="sx-aiw-follow-btn"
              onClick={() => setPickedId(null)}
              data-testid="ai-window-follow"
            >
              <span className="sx-aiw-dot" aria-hidden="true" />
              Follow {ai.label}
            </button>
          )}
        </div>

        <ol className="sx-aiw-strip" ref={stripRef} aria-label="Course Pages">
          {job.pages.map((p, i) => {
            const on = p.id === shown?.id
            const isAiHere = making && p.id === activePage?.id
            const isProblem = job.phase === 'problem' && p.id === job.problemPageId
            return (
              <li key={p.id}>
                <button
                  type="button"
                  className={`sx-aiw-chip${on ? ' is-on' : ''}${isAiHere ? ' is-ai' : ''}${isProblem ? ' is-problem' : ''}`}
                  aria-pressed={on}
                  aria-label={`Page ${i + 1}, ${p.lessonName}`}
                  data-page-id={p.id}
                  onClick={() => setPickedId(p.id === activePage?.id ? null : p.id)}
                >
                  <span className="sx-aiw-chip-face">{i + 1}</span>
                </button>
              </li>
            )
          })}
          {Array.from({ length: waitingCount }, (_, i) => (
            <li key={`wait-${i}`} aria-hidden="true">
              <span className="sx-aiw-chip is-waiting">
                <span className="sx-aiw-chip-face">{job.pages.length + i + 1}</span>
              </span>
            </li>
          ))}
        </ol>
      </m.section>

      {/* Full Screen on phone uses Syntax's shared Sheet so swipe-down closes it natively (N93). */}
      {isPhone ? (
        <Sheet
          open={displayMode === 'fullscreen'}
          onClose={() => void toggleFullscreen()}
          title={job.courseName}
          description={statusLine(job)}
          width="gallery"
          testId="ai-window-fullscreen"
          footer={renderPrimaryAction()}
        >
          <div className="sx-aiw-phone-spread">{renderSpread()}</div>
        </Sheet>
      ) : (
        <AnimatePresence>
          {displayMode === 'fullscreen' && (
            <m.div
              className="sx-aiw-fs-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: still ? 0 : 0.2 }}
              data-testid="ai-window-fullscreen"
            >
              <m.section
                layout={!still}
                layoutId="sx-aiw-card"
                className="sx-aiw-fs-surface"
                aria-label={`${job.courseName}, Full Screen`}
              >
                <header className="sx-aiw-fs-bar">
                  <div className="sx-aiw-fs-left">
                    <div className="sx-aiw-brand" aria-hidden="true">
                      <img src={ai.mark} alt="" className="sx-aiw-ai-mark" />
                    </div>
                    <div className="sx-aiw-titles">
                      <h2 className="sx-aiw-name">{job.courseName}</h2>
                      <p className="sx-aiw-status">
                        {(making || checking || job.phase === 'publishing') && (
                          <span className="sx-aiw-dot" aria-hidden="true" />
                        )}
                        <span>{statusLine(job)}</span>
                      </p>
                    </div>
                  </div>
                  <div className="sx-aiw-fs-right">
                    {renderPrimaryAction()}
                    <button
                      type="button"
                      className="sx-aiw-icon-btn"
                      onClick={() => void toggleFullscreen()}
                      aria-label="Close Full Screen"
                      title="Close (Escape)"
                      data-testid="ai-window-fullscreen-close"
                    >
                      <X size={18} aria-hidden="true" />
                    </button>
                  </div>
                </header>

                {hasAlert && job.problem && (
                  <div className={`sx-aiw-banner is-${job.phase}`} role="alert">
                    {job.phase === 'offline' ? (
                      <WifiOff size={16} aria-hidden="true" />
                    ) : (
                      <AlertCircle size={16} aria-hidden="true" />
                    )}
                    <span className="sx-aiw-banner-text">{job.problem}</span>
                  </div>
                )}

                <div className="sx-aiw-fs-canvas">{renderSpread()}</div>
              </m.section>
            </m.div>
          )}
        </AnimatePresence>
      )}

      {/* Syntax's own small Publish window (uses shared Sheet: Escape + swipe down on phone). */}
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
