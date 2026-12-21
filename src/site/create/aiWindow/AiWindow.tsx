// Syntax's MCP App course card coordinator (adapted from excalidraw-mcp, MIT).
// Adapts cleanly to every real chat size:
// - Inline (desk ~680px, phone 390px capped at 600px): hugs the page height cleanly, zero empty grey area, no pan/zoom.
// - Narrow Full Screen (<480px side panel or phone full screen): full-size 1:1 readable single-page reader,
//   zero controls in bottom 96px (clears phone chat Reply bar), swipe + arrow navigation.
// - Canvas Full Screen (480px-720px+ side panel): Paper pan/zoom canvas with clean centering and no duplicate title chip under 720px.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type TouchEvent as ReactTouchEvent } from 'react'
import { m, useReducedMotion } from 'framer-motion'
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
import { AgentCard } from './AgentCard'
import { CanvasStage, type CanvasStageHandle } from './CanvasStage'
import {
  INITIAL_SNAPSHOT,
  brandMarkFor,
  derivedStatusText,
  type CanvasTool,
  type PageDraftOverride,
} from './cardHelpers'
import { CourseArtboard } from './CourseArtboard'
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
  /** Alias for primaryAction={false}. */
  hideActions?: boolean
}

export function SyntaxCourseAppCore({ app, onResume, onDisconnect, primaryAction = true, hideActions = false }: SyntaxCourseAppCoreProps) {
  const showPrimaryAction = primaryAction && !hideActions
  const still = useReducedMotion() ?? false
  const stageRef = useRef<CanvasStageHandle>(null)
  const courseIdRef = useRef<string | null>(null)
  const cardInstanceId = useRef(`card_${Math.random().toString(36).slice(2, 10)}`)
  const swipeStartX = useRef<number | null>(null)
  const inlineHeadRef = useRef<HTMLElement>(null)
  const inlineFootRef = useRef<HTMLElement>(null)
  const flowStageRef = useRef<HTMLDivElement>(null)
  const measureRackRef = useRef<HTMLDivElement>(null)

  const [roomWidth, setRoomWidth] = useState(() => (typeof window !== 'undefined' ? window.innerWidth : 680))
  const [inlineHeight, setInlineHeight] = useState<number | null>(null)
  const [measuredKey, setMeasuredKey] = useState<string>('')
  const [hasMoreBelow, setHasMoreBelow] = useState(false)
  const [snapshot, setSnapshot] = useState<CourseJobSnapshot>(INITIAL_SNAPSHOT)
  const [supersededByVersion, setSupersededByVersion] = useState<number | null>(null)
  const [loadingLatest, setLoadingLatest] = useState(false)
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

  // Track the true room width inside the iframe or window as panels resize.
  useEffect(() => {
    const syncWidth = () => {
      const w = window.innerWidth
      setRoomWidth(w)
      if (w < 860) setSidebarOpen(false)
    }
    syncWidth()
    window.addEventListener('resize', syncWidth)
    return () => window.removeEventListener('resize', syncWidth)
  }, [])

  // Connect to MCP App bridge: reads `_meta.syntax` (CourseJobSnapshot) with zero LLM bloat.
  useEffect(() => {
    const initCtx = app.getHostContext()
    if (initCtx?.displayMode) setDisplayMode(initCtx.displayMode)
    if (initCtx?.containerDimensions?.width) setRoomWidth(initCtx.containerDimensions.width)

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
      if (next.courseId && typeof next.version === 'number') {
        setSupersededByVersion(prev => (prev !== null && next.version! >= prev ? null : prev))
        // Announce our version to any older card in the same chat tab (zero polling, Point 9).
        try {
          if (typeof BroadcastChannel !== 'undefined') {
            const ch = new BroadcastChannel(`syntax-card:${next.courseId}`)
            ch.postMessage({
              type: 'latest',
              courseId: next.courseId,
              version: next.version,
              from: cardInstanceId.current,
            })
            ch.close()
          }
        } catch {
          // Opaque null-origin sandboxes may block BroadcastChannel; stale Publish guard still protects.
        }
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
      const w = ctx.containerDimensions?.width ?? window.innerWidth
      setRoomWidth(w)
      if (w < 860) setSidebarOpen(false)
    }
    app.onteardown = async () => ({})
    app.onerror = err => app.sendLog?.({ level: 'error', logger: 'syntax-mcp-app', data: String(err) })
  }, [app])

  // Listen for newer cards on the same course via BroadcastChannel (zero polling, Point 9).
  useEffect(() => {
    const cid = snapshot.courseId
    const myVersion = snapshot.version
    if (!cid || typeof myVersion !== 'number' || typeof BroadcastChannel === 'undefined') return
    let ch: BroadcastChannel | null = null
    try {
      ch = new BroadcastChannel(`syntax-card:${cid}`)
      ch.onmessage = event => {
        const msg = event.data as { type?: string; courseId?: string; version?: number; from?: string } | null
        if (!msg || msg.type !== 'latest' || msg.courseId !== cid || msg.from === cardInstanceId.current) return
        if (typeof msg.version === 'number' && msg.version > myVersion) {
          setSupersededByVersion(msg.version)
          setPublishOpen(false)
        }
      }
    } catch {
      return
    }
    return () => {
      try {
        ch?.close()
      } catch {}
    }
  }, [snapshot.courseId, snapshot.version])

  const isSuperseded = supersededByVersion !== null && typeof snapshot.version === 'number' && supersededByVersion > snapshot.version

  const making = !isSuperseded && snapshot.state === 'working' && localPhase !== 'checking' && localPhase !== 'offline'
  const checking = !isSuperseded && localPhase === 'checking'
  const firstProblem = snapshot.problems?.[0]
  const canPublish =
    !isSuperseded &&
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

  // Fetch latest live course from server via one `read_course` call (zero polling, Point 9).
  const fetchLatestSnapshot = useCallback(async (): Promise<CourseJobSnapshot | null> => {
    if (!snapshot.courseId) return null
    try {
      const res = await app.callServerTool({ name: 'read_course', arguments: { courseId: snapshot.courseId } })
      if (res.isError) return null
      const { snapshot: latest } = snapshotFromPayload(res)
      return latest ?? null
    } catch {
      return null
    }
  }, [app, snapshot.courseId])

  const openLatestInSidePanel = useCallback(async () => {
    setAgentCardOpen(false)
    setLoadingLatest(true)
    try {
      const latest = await fetchLatestSnapshot()
      if (latest) {
        setSnapshot(latest)
        setSupersededByVersion(null)
        setPages(prev => mergeCardPages(prev, latest))
      }
    } finally {
      setLoadingLatest(false)
    }
    try {
      const res = await app.requestDisplayMode({ mode: 'fullscreen' })
      setDisplayMode(res.mode)
    } catch {
      setDisplayMode('fullscreen')
    }
  }, [app, fetchLatestSnapshot])

  const toggleFullscreen = useCallback(async () => {
    if (displayMode === 'fullscreen') {
      setAgentCardOpen(false)
      setTool('play')
      try {
        const res = await app.requestDisplayMode({ mode: 'inline' })
        setDisplayMode(res.mode)
      } catch {
        setDisplayMode('inline')
      }
      return
    }
    await openLatestInSidePanel()
  }, [app, displayMode, openLatestInSidePanel])

  const isFullscreen = displayMode === 'fullscreen'
  const isNarrowReader = isFullscreen && roomWidth < 480
  const isCanvasFullscreen = isFullscreen && roomWidth >= 480
  const showFullTitleChip = isCanvasFullscreen && !sidebarOpen && roomWidth > 720

  // Measure every page once offscreen when loaded (and only again when a new page is added or width changes)
  // so inline height fits the tallest page cleanly (capped at 640 desk / 600 phone) and NEVER changes when moving between pages.
  const pageSetKey = pages.map(p => p.page.id).join('|')
  const widthBucket = Math.round(roomWidth / 16)
  const targetMeasureKey = !isFullscreen && pages.length > 0 ? `${courseId}:${pageSetKey}:${widthBucket}` : ''
  const needsMeasure = Boolean(targetMeasureKey && measuredKey !== targetMeasureKey)

  useLayoutEffect(() => {
    if (!needsMeasure) return
    const rack = measureRackRef.current
    if (!rack) return
    let tallest = 0
    for (const child of Array.from(rack.children)) {
      const h = (child as HTMLElement).offsetHeight
      if (h > tallest) tallest = h
    }
    setMeasuredKey(targetMeasureKey)
    if (tallest <= 0) return
    const isPhoneWidth = roomWidth <= 540
    const cap = isPhoneWidth ? 600 : 640
    const headH = inlineHeadRef.current?.offsetHeight ?? (isPhoneWidth ? 62 : 68)
    const footH = inlineFootRef.current?.offsetHeight ?? (isPhoneWidth ? 48 : 52)
    const stagePad = isPhoneWidth ? 24 : 32
    const borderH = 4
    const next = Math.min(cap, Math.max(360, Math.ceil(headH + footH + tallest + stagePad + borderH)))
    setInlineHeight(next)
  }, [needsMeasure, roomWidth, targetMeasureKey])

  const updateScrollFade = useCallback(() => {
    const el = flowStageRef.current
    if (!el) {
      setHasMoreBelow(false)
      return
    }
    const overflow = el.scrollHeight > el.clientHeight + 2
    const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 2
    setHasMoreBelow(overflow && !atBottom)
  }, [])

  useEffect(() => {
    if (isFullscreen) {
      setHasMoreBelow(false)
      return
    }
    const el = flowStageRef.current
    if (el) el.scrollTop = 0
    const frame = requestAnimationFrame(updateScrollFade)
    return () => cancelAnimationFrame(frame)
  }, [focusedIndex, inlineHeight, isFullscreen, updateScrollFade])

  const selectPage = useCallback(
    (idx: number) => {
      setFollowing(idx === activeIndex)
      setFocusedIndex(idx)
      if (isCanvasFullscreen) stageRef.current?.focusBoardAt(idx)
    },
    [activeIndex, isCanvasFullscreen],
  )

  useEffect(() => {
    if (publishOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const isTyping = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      if (event.key === 'Escape') {
        if (agentCardOpen) {
          event.preventDefault()
          setAgentCardOpen(false)
        } else if (isFullscreen) {
          event.preventDefault()
          void toggleFullscreen()
        }
      } else if (!isTyping && pages.length > 1 && (event.key === 'ArrowRight' || event.key === 'ArrowLeft')) {
        const delta = event.key === 'ArrowRight' ? 1 : -1
        const nextIdx = Math.max(0, Math.min(pages.length - 1, focusedIndex + delta))
        if (nextIdx !== focusedIndex) {
          event.preventDefault()
          selectPage(nextIdx)
        }
      } else if (isCanvasFullscreen && !isTyping) {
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
  }, [isFullscreen, isCanvasFullscreen, publishOpen, agentCardOpen, toggleFullscreen, pages.length, focusedIndex, selectPage])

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

  const onReaderTouchStart = (e: ReactTouchEvent<HTMLDivElement>) => {
    swipeStartX.current = e.touches[0]?.clientX ?? null
  }

  const onReaderTouchEnd = (e: ReactTouchEvent<HTMLDivElement>) => {
    if (swipeStartX.current === null || pages.length <= 1) return
    const endX = e.changedTouches[0]?.clientX ?? swipeStartX.current
    const dx = endX - swipeStartX.current
    swipeStartX.current = null
    if (Math.abs(dx) < 48) return
    const nextIdx = dx < 0 ? Math.min(pages.length - 1, focusedIndex + 1) : Math.max(0, focusedIndex - 1)
    if (nextIdx !== focusedIndex) selectPage(nextIdx)
  }

  const connected = snapshot.connected && localPhase !== 'offline'
  const statusLine = derivedStatusText(snapshot, localPhase, pages.length)
  const hostModes = app.getHostContext()?.availableDisplayModes
  const supportsSidePanel = !hostModes || hostModes.includes('fullscreen')
  const currentPage = pages[focusedIndex] ?? pages[0]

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

  const handlePressPublish = async () => {
    if (!canPublish) return
    setAgentCardOpen(false)
    // Point 9: Publish lives only on a card whose version matches `read_course`; otherwise switch to "Open latest".
    const latest = await fetchLatestSnapshot()
    if (latest && typeof latest.version === 'number' && typeof snapshot.version === 'number' && latest.version > snapshot.version) {
      setSupersededByVersion(latest.version)
      showToast('A newer version is ready. Open latest to publish.')
      return
    }
    setPublishOpen(true)
  }

  const renderPrimaryAction = () =>
    isSuperseded ? (
      <Key
        tone="quiet"
        size="small"
        width="words"
        disabled={loadingLatest}
        onClick={() => void openLatestInSidePanel()}
        data-testid="ai-window-open-latest"
      >
        {loadingLatest ? 'Opening...' : 'Open Latest'}
      </Key>
    ) : snapshot.courseStatus === 'published' ? (
      <>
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
        <Key tone="quiet" size="small" width="words" onClick={() => void handleTakeBack()} data-testid="ai-window-take-back">
          Take Back
        </Key>
      </>
    ) : (
      <>
        {/* On a phone the card itself is the preview, and the course name needs the room. */}
        {roomWidth > 540 && (
          <Key
            tone="quiet"
            size="small"
            width="words"
            onClick={() => {
              void app.openLink({ url: createUrl })
              showToast(`Opened ${effectiveCourseName} in Syntax`)
            }}
            data-testid="ai-window-preview"
          >
            Preview
          </Key>
        )}
      <Key
        tone="ink"
        size="small"
        width="words"
        waiting={!canPublish}
        onClick={() => void handlePressPublish()}
        data-testid="ai-window-publish"
      >
        Publish
      </Key>
      </>
    )

  const renderStepper = () => (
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
          // Point 9: an older superseded card collapses inline into one quiet line with "Open Latest" (never looks alive).
  if (isSuperseded && !isFullscreen) {
    const quietLine = snapshot.line ?? `Updated ${effectiveCourseName} (v${snapshot.version})`
    return (
      <section
        className="sx-paper-collapsed-card"
        aria-label={`${effectiveCourseName}, older update`}
        data-testid="ai-window-collapsed"
      >
        <span className="sx-paper-brand" aria-hidden="true">
          {renderBrandIcon(14)}
        </span>
        <div className="sx-paper-collapsed-copy">
          <strong className="sx-paper-course-name">{effectiveCourseName}</strong>
          <span className="sx-paper-collapsed-line">{quietLine}</span>
        </div>
        <Key
          tone="quiet"
          size="small"
          width="words"
          disabled={loadingLatest}
          onClick={() => void openLatestInSidePanel()}
          data-testid="ai-window-open-latest"
        >
          {loadingLatest ? 'Opening...' : 'Open Latest'}
        </Key>
      </section>
    )
  }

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
  )

  const renderSinglePageFlow = (testId: string, trackScroll = false) => (
    <div
      ref={trackScroll ? flowStageRef : undefined}
      onScroll={trackScroll ? updateScrollFade : undefined}
      className={`sx-paper-flow-stage${trackScroll && hasMoreBelow ? ' has-more' : ''}`}
      data-testid={testId}
    >
      {pages.length === 0 || !currentPage ? (
        <div className="sx-paper-board-wrap">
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
        <CourseArtboard
          key={currentPage.page.id}
          item={currentPage}
          pageNumber={focusedIndex + 1}
          isBuilding={making && focusedIndex === activeIndex}
          isSelected={false}
          isProblem={Boolean(firstProblem && currentPage.page.id === firstProblem.pageId)}
          isSolved={Boolean(solvedIds[currentPage.page.id])}
          aiLabel={snapshot.aiName}
          editMode={false}
          panMode={false}
          override={overrides[currentPage.page.id]}
          onSaveOverride={patch => handleSaveOverride(currentPage, focusedIndex + 1, patch)}
          onSolved={() => setSolvedIds(prev => (prev[currentPage.page.id] ? prev : { ...prev, [currentPage.page.id]: true }))}
          onFocusBoard={() => {}}
        />
      )}
    </div>
  )

  // Point 9: an older superseded card collapses inline into one quiet line with "Open Latest" (never looks alive).
  if (isSuperseded && !isFullscreen) {
    const quietLine = snapshot.line ?? `Updated ${effectiveCourseName} (v${snapshot.version})`
    return (
      <section
        className="sx-paper-collapsed-card"
        aria-label={`${effectiveCourseName}, older update`}
        data-testid="ai-window-collapsed"
      >
        <span className="sx-paper-brand" aria-hidden="true">
          {renderBrandIcon(14)}
        </span>
        <div className="sx-paper-collapsed-copy">
          <strong className="sx-paper-course-name">{effectiveCourseName}</strong>
          <span className="sx-paper-collapsed-line">{quietLine}</span>
        </div>
        <Key
          tone="quiet"
          size="small"
          width="words"
          disabled={loadingLatest}
          onClick={() => void openLatestInSidePanel()}
          data-testid="ai-window-open-latest"
        >
          {loadingLatest ? 'Opening...' : 'Open Latest'}
        </Key>
      </section>
    )
  }

  return (
    <>
      <section
        className={`sx-paper-canvas${isFullscreen ? ' is-fullscreen' : ' is-inline'}${isNarrowReader ? ' is-reader' : ''}`}
        style={!isFullscreen && inlineHeight !== null ? { height: inlineHeight } : undefined}
        aria-label={`Syntax, ${effectiveCourseName}`}
        data-state={snapshot.state}
        data-testid="ai-window"
      >
        {isFullscreen && (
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
            onSelectPage={idx => {
              selectPage(idx)
              if (roomWidth < 860) setSidebarOpen(false)
            }}
            onToggleAgentCard={() => setAgentCardOpen(o => !o)}
            onOpenInCreate={() => {
              setAgentCardOpen(false)
              void app.openLink({ url: createUrl })
              showToast('Opening in Syntax Create')
            }}
          />
        )}

        <div className="sx-paper-main">
          {!isFullscreen ? (
            /* Inline mode (desk ~680px, phone 390px): hugs the page height with zero empty grey area. */
            <>
              <header ref={inlineHeadRef} className="sx-paper-inline-bar">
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
                      <span className="sx-paper-status-text">{statusLine}</span>
                    </span>
                  </span>
                </button>
                <div className="sx-paper-inline-actions">
                  {showPrimaryAction && renderPrimaryAction()}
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

              <div className="sx-paper-flow-wrap">
                {renderSinglePageFlow('ai-window-stage', true)}
                {hasMoreBelow && <div className="sx-paper-flow-fade" aria-hidden="true" />}
              </div>

              {needsMeasure && (
                <div ref={measureRackRef} className="sx-paper-measure-rack" aria-hidden="true">
                  {pages.map((item, idx) => (
                    <div key={item.page.id} className="sx-paper-measure-item">
                      <CourseArtboard
                        item={item}
                        pageNumber={idx + 1}
                        isBuilding={false}
                        isSelected={false}
                        isProblem={false}
                        isSolved={false}
                        aiLabel={snapshot.aiName}
                        editMode={false}
                        panMode={false}
                        override={overrides[item.page.id]}
                        onSaveOverride={() => {}}
                        onSolved={() => {}}
                        onFocusBoard={() => {}}
                      />
                    </div>
                  ))}
                </div>
              )}

              <footer ref={inlineFootRef} className="sx-paper-inline-foot">
                {renderStepper()}
                {making && !following && (
                  <button
                    type="button"
                    className="sx-paper-follow"
                    onClick={() => selectPage(activeIndex)}
                    data-testid="ai-window-follow"
                  >
                    <span className="sx-paper-dot" aria-hidden="true" />
                    Follow {snapshot.aiName}
                  </button>
                )}
              </footer>
            </>
          ) : isNarrowReader ? (
            /* Narrow Full Screen (<480px side panel & 390px phone): full-size 1:1 readable single-page reader,
               all controls at top so nothing sits under the phone chat's bottom ~88px Reply bar. */
            <>
              <header className="sx-paper-reader-bar">
                <button
                  type="button"
                  className={`sx-paper-glass-btn is-sm${sidebarOpen ? ' is-on' : ''}`}
                  onClick={() => setSidebarOpen(o => !o)}
                  aria-label={sidebarOpen ? 'Hide Outline' : 'Show Outline'}
                  title={sidebarOpen ? 'Hide Outline' : 'Show Outline'}
                >
                  <PanelLeft size={15} aria-hidden="true" />
                </button>
                <div className="sx-paper-reader-actions">
                  {showPrimaryAction && renderPrimaryAction()}
                  <button
                    type="button"
                    className="sx-paper-glass-btn is-sm"
                    onClick={() => void toggleFullscreen()}
                    aria-label="Exit Full Screen"
                    title="Exit Full Screen (Escape)"
                    data-testid="ai-window-fullscreen-close"
                  >
                    <Minimize2 size={15} aria-hidden="true" />
                  </button>
                </div>
              </header>

              <div className="sx-paper-reader-nav">
                {renderStepper()}
                {making && !following && (
                  <button
                    type="button"
                    className="sx-paper-follow"
                    onClick={() => selectPage(activeIndex)}
                    data-testid="ai-window-follow"
                  >
                    <span className="sx-paper-dot" aria-hidden="true" />
                    Follow
                  </button>
                )}
              </div>

              <div
                className="sx-paper-reader-scroll"
                onTouchStart={onReaderTouchStart}
                onTouchEnd={onReaderTouchEnd}
              >
                {renderSinglePageFlow('ai-window-fullscreen-grid')}
              </div>
            </>
          ) : (
            /* Canvas Full Screen (480px-720px+ side panel & wide studio): Paper pan/zoom canvas.
               Drops duplicate title chip when room <= 720px (chat header already shows the title). */
            <>
              <div
                className={`sx-paper-tool-rail${sidebarOpen ? ' is-shifted' : ''}${!showFullTitleChip ? ' is-top' : ''}`}
                role="toolbar"
                aria-label="Canvas Tools"
              >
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

              {showFullTitleChip && (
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
                {showPrimaryAction && renderPrimaryAction()}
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

              <CanvasStage
                ref={stageRef}
                pages={pages}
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

              <div className="sx-paper-hud-bottom">
                <div />
                <div className="sx-paper-hud-bottom-right">
                  {making && !following && (
                    <button
                      type="button"
                      className="sx-paper-follow"
                      onClick={() => {
                        setFollowing(true)
                        stageRef.current?.focusBoardAt(activeIndex)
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
        </div>
      </section>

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
