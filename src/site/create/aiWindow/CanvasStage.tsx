// Interactive camera stage: damped camera loop, pinch and wheel zoom, drag pan,
// and responsive slot positioning for inline chat (vertical) and side-panel/full-screen (horizontal spread).
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { m } from 'framer-motion'
import {
  ARTBOARD_GAP,
  ARTBOARD_STEP_X,
  ARTBOARD_STEP_Y,
  ARTBOARD_W,
  type CanvasTool,
  type PageDraftOverride,
} from './cardHelpers'
import { CourseArtboard } from './CourseArtboard'
import type { CardPage, DisplayMode } from './mcpBridge'

export interface CanvasStageHandle {
  focusBoardAt: (index: number, mode?: DisplayMode) => void
  fitAllBoards: () => void
  nudgeZoom: (multiplier: number) => void
}

export interface CanvasStageProps {
  pages: readonly CardPage[]
  displayMode: DisplayMode
  isFullDesktop: boolean
  isPhone: boolean
  still: boolean
  sidebarOpen: boolean
  tool: CanvasTool
  making: boolean
  following: boolean
  activeIndex: number
  focusedIndex: number
  aiName: string
  problemPageId?: string
  overrides: Record<string, PageDraftOverride>
  solvedIds: Record<string, true>
  onZoomChange: (pct: number) => void
  onUnfollow: () => void
  onFocusBoard: (index: number) => void
  onSaveOverride: (item: CardPage, pageNumber: number, next: PageDraftOverride) => void
  onSolved: (pageId: string) => void
}

export const CanvasStage = forwardRef<CanvasStageHandle, CanvasStageProps>(function CanvasStage(
  {
    pages,
    displayMode,
    isFullDesktop,
    isPhone,
    still,
    sidebarOpen,
    tool,
    making,
    following,
    activeIndex,
    focusedIndex,
    aiName,
    problemPageId,
    overrides,
    solvedIds,
    onZoomChange,
    onUnfollow,
    onFocusBoard,
    onSaveOverride,
    onSolved,
  },
  ref,
) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const worldRef = useRef<HTMLDivElement>(null)
  const camCurrent = useRef({ x: 0, y: 0, scale: 0.88 })
  const camTarget = useRef({ x: 0, y: 0, scale: 0.88 })
  const rafRef = useRef<number>(0)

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
      onZoomChange(Math.round(nextScale * 100))
      startCameraLoop()
    },
    [onZoomChange, startCameraLoop],
  )

  useEffect(() => () => {
    cancelAnimationFrame(rafRef.current)
    rafRef.current = 0
  }, [])

  const focusBoardAt = useCallback(
    (index: number, mode: DisplayMode = displayMode) => {
      const vp = viewportRef.current
      if (!vp) return
      const vw = vp.clientWidth || 680
      const vh = vp.clientHeight || 540
      if (mode === 'fullscreen') {
        // In Claude's 320-720px side panel, reserve zero sidebar gutter so the artboard fills the panel.
        const isWide = vw >= 860
        const leftInset = isWide ? (sidebarOpen ? 290 : 70) : 56
        const rightInset = isWide ? 40 : 16
        const availW = Math.max(240, vw - leftInset - rightInset)
        const fitScale = Math.min(0.94, Math.max(0.56, Math.min((vh - 140) / 560, availW / (ARTBOARD_W + 24))))
        const boardCenterX = index * ARTBOARD_STEP_X + ARTBOARD_W / 2
        const centerX = leftInset + availW / 2
        camTarget.current = {
          x: centerX - boardCenterX * fitScale,
          y: Math.max(76, (vh - 500 * fitScale) / 2),
          scale: fitScale,
        }
        onZoomChange(Math.round(fitScale * 100))
      } else {
        const inlineW = Math.min(640, vw - 28)
        const fitScale = Math.min(1, Math.max(0.62, inlineW / ARTBOARD_W))
        const targetX = (vw - ARTBOARD_W * fitScale) / 2
        const targetY = 16 - index * ARTBOARD_STEP_Y * fitScale
        camTarget.current = { x: targetX, y: targetY, scale: fitScale }
        onZoomChange(Math.round(fitScale * 100))
      }
      startCameraLoop()
    },
    [displayMode, sidebarOpen, onZoomChange, startCameraLoop],
  )

  const fitAllBoards = useCallback(() => {
    const vp = viewportRef.current
    if (!vp) return
    const vw = vp.clientWidth || 680
    const vh = vp.clientHeight || 760
    const isWide = vw >= 860
    const leftInset = isWide ? (sidebarOpen ? 290 : 70) : 56
    const availW = Math.max(240, vw - leftInset - 24)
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
    onUnfollow()
    onZoomChange(Math.round(fitScale * 100))
    startCameraLoop()
  }, [pages.length, sidebarOpen, onUnfollow, onZoomChange, startCameraLoop])

  const nudgeZoom = useCallback(
    (multiplier: number) => {
      const vp = viewportRef.current
      if (!vp) return
      onUnfollow()
      const leftInset = vp.clientWidth >= 860 ? (sidebarOpen ? 290 : 70) : 56
      const anchorX = leftInset + Math.max(180, vp.clientWidth - leftInset - 24) / 2
      const anchorY = vp.clientHeight / 2
      zoomAt(camTarget.current.scale * multiplier, anchorX, anchorY)
    },
    [sidebarOpen, onUnfollow, zoomAt],
  )

  useImperativeHandle(ref, () => ({ focusBoardAt, fitAllBoards, nudgeZoom }), [
    focusBoardAt,
    fitAllBoards,
    nudgeZoom,
  ])

  useEffect(() => {
    if (!following) return
    focusBoardAt(activeIndex, displayMode)
  }, [activeIndex, following, displayMode, focusBoardAt, sidebarOpen])

  useEffect(() => {
    const vp = viewportRef.current
    if (!vp) return
    const ro = new ResizeObserver(() => {
      focusBoardAt(following ? activeIndex : focusedIndex, displayMode)
    })
    ro.observe(vp)
    return () => ro.disconnect()
  }, [activeIndex, focusedIndex, displayMode, focusBoardAt, following])

  // Native non-passive wheel listener ONLY in side-panel / fullscreen (inline never captures scroll/wheel).
  useEffect(() => {
    const vp = viewportRef.current
    if (!vp || displayMode !== 'fullscreen' || isPhone) return
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault()
      onUnfollow()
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
  }, [displayMode, isPhone, onUnfollow, startCameraLoop, zoomAt])

  // Each finger or mouse on the stage, where it is now. One pans; two pinch about their midpoint.
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef({ x: 0, y: 0, distance: 0, moved: false, downX: 0, downY: 0 })
  const swallowClick = useRef(false)
  const stageRect = useRef({ left: 0, top: 0 })

  // Re-base the gesture on the pointers held now, so adding or lifting a finger never jumps.
  const rebase = () => {
    const held = [...pointers.current.values()]
    const [a, b] = held
    if (!a) return
    gesture.current.x = b ? (a.x + b.x) / 2 : a.x
    gesture.current.y = b ? (a.y + b.y) / 2 : a.y
    gesture.current.distance = b ? Math.hypot(a.x - b.x, a.y - b.y) : 0
  }

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (displayMode !== 'fullscreen' || e.button !== 0) return
    if (pointers.current.size === 0) {
      Object.assign(gesture.current, { moved: false, downX: e.clientX, downY: e.clientY })
      stageRect.current = e.currentTarget.getBoundingClientRect()
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    camTarget.current = { ...camCurrent.current }
    rebase()
    onUnfollow()
  }

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const held = pointers.current.get(e.pointerId)
    if (!held) return
    held.x = e.clientX
    held.y = e.clientY
    const g = gesture.current
    // Nothing moves, and nothing is held, until the pointer has gone 4 px: a tap still reaches the page.
    if (!g.moved) {
      if (pointers.current.size < 2 && Math.hypot(e.clientX - g.downX, e.clientY - g.downY) <= 4) return
      g.moved = true
      for (const id of pointers.current.keys()) {
        try {
          e.currentTarget.setPointerCapture(id)
        } catch {}
      }
      rebase()
      return
    }
    const before = { ...g }
    rebase()
    const cam = camCurrent.current
    cam.x += g.x - before.x
    cam.y += g.y - before.y
    if (pointers.current.size > 1 && before.distance > 0 && g.distance > 0) {
      const nextScale = Math.min(1.6, Math.max(0.25, cam.scale * (g.distance / before.distance)))
      const anchorX = g.x - stageRect.current.left
      const anchorY = g.y - stageRect.current.top
      cam.x = anchorX - ((anchorX - cam.x) / cam.scale) * nextScale
      cam.y = anchorY - ((anchorY - cam.y) / cam.scale) * nextScale
      cam.scale = nextScale
      onZoomChange(Math.round(nextScale * 100))
    }
    camTarget.current = { ...cam }
    paintCamera()
  }

  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointers.current.delete(e.pointerId)) return
    rebase()
    if (pointers.current.size === 0 && gesture.current.moved) swallowClick.current = true
    try {
      e.currentTarget.releasePointerCapture(e.pointerId)
    } catch {}
  }

  // A drag that ends on a page is a pan, not a press: the click that follows it never reaches the page.
  const onClickCapture = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (!swallowClick.current) return
    swallowClick.current = false
    e.stopPropagation()
    e.preventDefault()
  }

  return (
    <div
      ref={viewportRef}
      className={`sx-paper-viewport${isFullDesktop && tool === 'pan' ? ' is-pan-tool' : ''}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onClickCapture={onClickCapture}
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
              <span className="sx-paper-ai-pill">{aiName}</span>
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
                    isProblem={Boolean(problemPageId && item.page.id === problemPageId)}
                    isSolved={Boolean(solvedIds[item.page.id])}
                    aiLabel={aiName}
                    editMode={isFullDesktop && tool === 'edit'}
                    panMode={isFullDesktop && tool === 'pan'}
                    override={overrides[item.page.id]}
                    onSaveOverride={patch => onSaveOverride(item, idx + 1, patch)}
                    onSolved={() => onSolved(item.page.id)}
                    onFocusBoard={() => onFocusBoard(idx)}
                  />
                </m.div>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
})
