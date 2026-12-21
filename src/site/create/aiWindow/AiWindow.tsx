// Syntax's MCP App course card coordinator (adapted from excalidraw-mcp, MIT).
// Draws from the ONE shared `CourseJobSnapshot` in `@syntax-platform/course/actions` (Row A)
// and composes small single-job parts: CanvasStage, CourseArtboard, OutlineSidebar, PublishSheet, AgentCard, NoticePill.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import {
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
  Scan,
  Sparkles,
} from 'lucide-react'
import type { OpCall } from '@syntax-platform/course'
import type { CourseJobSnapshot } from '@syntax-platform/course/actions'
import { Key } from '../../ui/key'
import { usePhone } from '../../ui/useMedia'
import { AgentCard } from './AgentCard'
import { CanvasStage, type CanvasStageHandle } from './CanvasStage'
import {
  INITIAL_SNAPSHOT,
  brandMarkFor,
  derivedStatusText,
  type CanvasTool,
  type PageDraftOverride,
} from './cardHelpers'
import { clearWordEdits, loadWordEdits, recordWordEdit, savePersonEdit, type PageWordEdits } from './editContext'
import {
  mergeCardPages,
  snapshotFromPayload,
  type CardLocalPhase,
  type CardPage,
  type DisplayMode,
  type McpAppBridge,
} from './mcpBridge'
import { NoticePill, type NoticeAlertKind } from './NoticePill'
import { OutlineSidebar } from './OutlineSidebar'
import { PublishSheet } from './PublishSheet'
import './aiWindow.css'

export interface SyntaxCourseAppCoreProps {
  app: McpAppBridge
  onResume?: () => void
  onDisconnect?: () => void
  /** False where the page around the card has its own Open and Publish, as Create's course page does. */
  primaryAction?: boolean
}

export function SyntaxCourseAppCore({ app, onResume, onDisconnect, primaryAction = true }: SyntaxCourseAppCoreProps) {
  const still = useReducedMotion() ?? false
  const isPhone = usePhone()
  const stageRef = useRef<CanvasStageHandle>(null)
  const courseIdRef = useRef<string | null>(null)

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
  const [sidebarOpen, setSidebarOpen] = useState(() => (typeof window !== 'undefined' ? window.innerWidth >= 860 : false))
  const [tool, setTool] = useState<CanvasTool>('play')
  const [agentCardOpen, setAgentCardOpen] = useState(false)
  const [publishOpen, setPublishOpen] = useState(false)
  const [allowing, setAllowing] = useState(false)
  const [solvedIds, setSolvedIds] = useState<Record<string, true>>({})
  const [toast, setToast] = useState<string | null>(null)
  const [dismissedAlertKey, setDismissedAlertKey] = useState<string | null>(null)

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
      if (ctx.containerDimensions?.width !== undefined && ctx.containerDimensions.width < 860) {
        setSidebarOpen(false)
      }
    }
    app.onteardown = async () => ({})
    app.onerror = err => app.sendLog?.({ level: 'error', logger: 'syntax-mcp-app', data: String(err) })
  }, [app])

  const making = snapshot.state === 'working' && localPhase !== 'checking' && localPhase !== 'offline'
  const checking = localPhase === 'checking'
  const firstProblem = snapshot.problems?.[0]
  const canPublish =
    snapshot.courseStatus !== 'published' &&
    snapshot.connected &&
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

  useEffect(() => {
    if (following) setFocusedIndex(activeIndex)
  }, [activeIndex, following])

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
          stageRef.current?.focusBoardAt(nextIdx, displayMode)
        }
      } else if (displayMode === 'fullscreen' && !isTyping) {
        if (event.key === '=' || event.key === '+') {
          event.preventDefault()
          stageRef.current?.nudgeZoom(1.22)
        } else if (event.key === '-') {
          event.preventDefault()
          stageRef.current?.nudgeZoom(1 / 1.22)
        } else if (event.key === '0') {
          event.preventDefault()
          stageRef.current?.fitAllBoards()
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [displayMode, publishOpen, agentCardOpen, toggleFullscreen, pages.length, focusedIndex, activeIndex])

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

    if (snapshot.courseId) {
      const ops: OpCall[] = []
      if (next.input) ops.push({ op: 'page.set', args: { lessonId: item.lessonId, pageId, input: next.input } })
      if (next.lessonName && next.lessonName !== item.lessonName) {
        ops.push({ op: 'lesson.rename', args: { lessonId: item.lessonId, name: next.lessonName } })
      }
      if (ops.length > 0) {
        void savePersonEdit(app, {
          courseId: snapshot.courseId,
          baseVersion: snapshot.version,
          ops,
          summary: `Edited page ${pageNumber} in the card`,
        }).then(res => {
          if (res.ok) {
            if (typeof res.version === 'number') setSnapshot(prev => ({ ...prev, version: res.version! }))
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
      void app.updateModelContext({ content: [{ type: 'text', text: `The author renamed the course to "${trimmed}".` }] }).catch(() => {})
      if (snapshot.courseId) {
        void savePersonEdit(app, {
          courseId: snapshot.courseId,
          baseVersion: snapshot.version,
          ops: [{ op: 'course.rename', args: { name: trimmed } }],
          summary: `Renamed the course to "${trimmed}" in the card`,
        }).then(res => {
          if (res.ok && typeof res.version === 'number') setSnapshot(prev => ({ ...prev, version: res.version! }))
          showToast(res.ok ? `Renamed to "${trimmed}"` : (res.error ?? 'Could not rename course'))
        })
        return
      }
      showToast(`Renamed to "${trimmed}"`)
    }
  }

  const createUrl = snapshot.urls?.create ?? `#/create?course=${encodeURIComponent(courseId)}`
  const openUrl = snapshot.urls?.open ?? `#/course/${encodeURIComponent(courseId)}`

  // Allow: the server records the person's permission and answers with the publishing guide, which
  // goes into the chat as the person's message so the AI acts on it at once.
  const handleAllowPublish = async () => {
    if (allowing || !courseId) return
    setAllowing(true)
    try {
      const result = await app.callServerTool({ name: 'allow_publish', arguments: { courseId } })
      const text = result.content?.find(part => part.type === 'text')?.text ?? ''
      if (result.isError) {
        app.sendLog?.({ level: 'warning', logger: 'syntax-mcp-app', data: `allow_publish refused: ${text}` })
        showToast(text || 'Syntax could not save your answer. Try again.')
        return
      }
      const words = `You may publish "${effectiveCourseName}" now.\n\n${text}`
      const sent = app.sendMessage
        ? await app.sendMessage({ role: 'user', content: [{ type: 'text', text: words }] }).catch(() => ({ isError: true }))
        : { isError: true }
      setPublishOpen(false)
      if (sent.isError) {
        // The host would not take a message: the AI still reads it with its next turn.
        await app.updateModelContext({ content: [{ type: 'text', text: words }] }).catch(() => {})
        showToast(`Allowed. Tell ${snapshot.aiName} to publish it.`)
      } else showToast(`${snapshot.aiName} is getting it ready to publish`)
    } catch {
      showToast('Syntax did not answer. Check your connection, then try again.')
    } finally {
      setAllowing(false)
    }
  }

  const handleTakeBack = async () => {
    try {
      const result = await app.callServerTool({ name: 'take_back', arguments: { courseId } })
      if (result.isError) {
        showToast(result.content?.find(part => part.type === 'text')?.text ?? 'Syntax could not take it back. Try again.')
        return
      }
      setSnapshot(prev => ({ ...prev, courseStatus: 'draft' }))
      showToast(`Took back ${effectiveCourseName}. Only you can see it now.`)
      void app.updateModelContext({ content: [{ type: 'text', text: `The person took "${effectiveCourseName}" back: it is no longer published.` }] }).catch(() => {})
    } catch {
      showToast('Syntax did not answer. Check your connection, then try again.')
    }
  }

  const selectPage = (idx: number, mode: DisplayMode = displayMode) => {
    setFollowing(idx === activeIndex)
    setFocusedIndex(idx)
    stageRef.current?.focusBoardAt(idx, mode)
  }

  const isFullDesktop = displayMode === 'fullscreen'
  const connected = snapshot.connected && localPhase !== 'offline'
  const statusLine = derivedStatusText(snapshot, localPhase, pages.length)
  const hostModes = app.getHostContext()?.availableDisplayModes
  const supportsSidePanel = !hostModes || hostModes.includes('fullscreen')

  const alertKind: NoticeAlertKind | null =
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
      ? [firstProblem!.message, firstProblem!.fix].filter(Boolean).join(' ')
      : snapshot.line ??
        (alertKind === 'offline'
          ? 'No internet connection. Your draft is saved here.'
          : alertKind === 'disconnected'
            ? `${snapshot.aiName} is disconnected. Reconnect in Syntax Create.`
            : alertKind === 'stopped'
              ? `${snapshot.aiName} stopped partway. Your draft is saved.`
              : null)

  const renderBrandIcon = (size = 14) =>
    aiMark ? <img src={aiMark} alt="" style={{ width: size, height: size }} /> : <Sparkles size={size} aria-hidden="true" />

  const renderPrimaryAction = () =>
    snapshot.courseStatus === 'published' ? (
      <Key
        tone="quiet"
        size="small"
        width="words"
        onClick={() => {
          void app.openLink({ url: openUrl })
          showToast(`Opened ${effectiveCourseName} in Syntax`)
        }}
        data-testid="ai-window-open"
      >
        <span>Open in Syntax</span>
        <ExternalLink size={14} aria-hidden="true" />
      </Key>
    ) : (
      <Key
        tone="ink"
        size="small"
        width="words"
        waiting={!canPublish}
        onClick={() => {
          if (!canPublish) return
          setAgentCardOpen(false)
          setPublishOpen(true)
        }}
        data-testid="ai-window-publish"
      >
        Publish
      </Key>
    )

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
        {isFullDesktop && (
          <OutlineSidebar
            open={sidebarOpen}
            courseName={effectiveCourseName}
            renamingCourse={renamingCourse}
            courseTitleDraft={courseTitleDraft}
            pages={pages}
            focusedIndex={focusedIndex}
            activeIndex={activeIndex}
            making={making}
            connected={connected}
            aiName={snapshot.aiName}
            brandIcon={renderBrandIcon(18)}
            overrides={overrides}
            solvedIds={solvedIds}
            onBeginRename={() => {
              setCourseTitleDraft(effectiveCourseName)
              setRenamingCourse(true)
            }}
            onChangeRename={setCourseTitleDraft}
            onCommitRename={commitCourseRename}
            onClose={() => setSidebarOpen(false)}
            onSelectPage={idx => selectPage(idx, 'fullscreen')}
            onToggleAgentCard={() => setAgentCardOpen(o => !o)}
            onOpenInCreate={() => {
              setAgentCardOpen(false)
              void app.openLink({ url: createUrl })
              showToast('Opening in Syntax Create')
            }}
          />
        )}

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
                {primaryAction && renderPrimaryAction()}
                {supportsSidePanel && (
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
                )}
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
                  onClick={() => stageRef.current?.fitAllBoards()}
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
                {primaryAction && renderPrimaryAction()}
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

          <AgentCard
            open={agentCardOpen}
            still={still}
            aiName={snapshot.aiName}
            connected={connected}
            making={making}
            brandIcon={renderBrandIcon(19)}
            onClose={() => setAgentCardOpen(false)}
            onOpenInCreate={() => {
              setAgentCardOpen(false)
              void app.openLink({ url: createUrl })
              showToast('Opening in Syntax Create')
            }}
            onDisconnect={onDisconnect}
          />

          <CanvasStage
            ref={stageRef}
            pages={pages}
            displayMode={displayMode}
            isFullDesktop={isFullDesktop}
            isPhone={isPhone}
            still={still}
            sidebarOpen={sidebarOpen}
            tool={tool}
            making={making}
            following={following}
            activeIndex={activeIndex}
            focusedIndex={focusedIndex}
            aiName={snapshot.aiName}
            problemPageId={firstProblem?.pageId}
            overrides={overrides}
            solvedIds={solvedIds}
            onZoomChange={setZoomPct}
            onUnfollow={() => setFollowing(false)}
            onFocusBoard={idx => selectPage(idx)}
            onSaveOverride={handleSaveOverride}
            onSolved={pageId => setSolvedIds(prev => (prev[pageId] ? prev : { ...prev, [pageId]: true }))}
          />

          <NoticePill
            still={still}
            toast={toast}
            alertKind={alertKind}
            alertMessage={alertMessage}
            aiName={snapshot.aiName}
            showAlert={Boolean(alertKind && alertMessage && dismissedAlertKey !== alertKind)}
            problemPageId={firstProblem?.pageId}
            onResume={onResume}
            onGoToPage={pageId => {
              const idx = pages.findIndex(p => p.page.id === pageId)
              if (idx >= 0) selectPage(idx)
            }}
            onDismissAlert={kind => setDismissedAlertKey(kind)}
          />

          {!isFullDesktop ? (
            <footer className="sx-paper-inline-foot">
              <div className="sx-paper-stepper">
                <button
                  type="button"
                  className="sx-paper-step-btn"
                  disabled={focusedIndex <= 0}
                  onClick={() => selectPage(Math.max(0, focusedIndex - 1))}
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
                        onClick={() => selectPage(i)}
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
                  onClick={() => selectPage(Math.min(pages.length - 1, focusedIndex + 1))}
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
                    stageRef.current?.focusBoardAt(activeIndex, displayMode)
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
                      stageRef.current?.focusBoardAt(activeIndex, displayMode)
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
                    onClick={() => stageRef.current?.nudgeZoom(1 / 1.22)}
                    aria-label="Zoom Out (-)"
                    title="Zoom Out (-)"
                  >
                    <Minus size={14} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="sx-paper-glass-btn is-sm is-pct"
                    onClick={() => stageRef.current?.fitAllBoards()}
                    aria-label="Fit All Pages (0)"
                    title="Click to Fit All Pages (0)"
                  >
                    {zoomPct}%
                  </button>
                  <button
                    type="button"
                    className="sx-paper-glass-btn is-sm"
                    onClick={() => stageRef.current?.nudgeZoom(1.22)}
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

      <PublishSheet
        open={publishOpen}
        courseName={effectiveCourseName}
        snapshot={snapshot}
        pages={pages}
        overrides={overrides}
        solvedIds={solvedIds}
        allowing={allowing}
        onDismiss={() => setPublishOpen(false)}
        onAllow={() => void handleAllowPublish()}
      />
    </>
  )
}

export { clearWordEdits }
