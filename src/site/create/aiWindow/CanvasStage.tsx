// Interactive Paper-style camera stage for side-panel (480px+) and full-screen canvas:
// damped camera loop, pinch/wheel zoom, drag pan, and clean neighbour hiding in narrow panels so
// nothing is ever cut off under the left tool rail.
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { m } from 'framer-motion'
import {
  ARTBOARD_GAP,
  ARTBOARD_STEP_X,
  ARTBOARD_W,
  type CanvasTool,
  type PageDraftOverride,
} from './cardHelpers'
import { CourseArtboard } from './CourseArtboard'
import type { CardPage } from './mcpBridge'

export interface CanvasStageHandle {
  focusBoardAt: (index: number) => void
  fitAllBoards: () => void
  nudgeZoom: (multiplier: number) => void
}

export interface CanvasStageProps {
  pages: readonly CardPage[]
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
  const dragRef = useRef({ active: false, startX: 0, startY: 0, camX: 0, camY: 0 })
  const [revealNeighbours, setRevealNeighbours] = useState(false)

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
      if (nextScale < 0.72) setRevealNeighbours(true)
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
    (index: number) => {
      const vp = viewportRef.current
      if (!vp) return
      const vw = vp.clientWidth || 680
      const vh = vp.clientHeight || 640
      const isWide = vw >= 860
      // Reserve clean gutter for the left tool rail (64px) or open desktop sidebar (290px).
      const leftInset = isWide ? (sidebarOpen ? 290 : 68) : 64
      const rightInset = isWide ? 36 : 20
      const availW = Math.max(300, vw - leftInset - rightInset)
      const fitScale = Math.min(0.94, Math.max(0.76, Math.min((vh - 148) / 520, availW / (ARTBOARD_W + 16))))
      const boardCenterX = index * ARTBOARD_STEP_X + ARTBOARD_W / 2
      const centerX = leftInset + availW / 2
      camTarget.current = {
        x: centerX - boardCenterX * fitScale,
        y: Math.max(76, (vh - 460 * fitScale) / 2),
        scale: fitScale,
      }
      // In side panels (<= 760px), keep neighbours hidden while focused on one page so none clip under the tool rail.
      setRevealNeighbours(vw > 760)
      onZoomChange(Math.round(fitScale * 100))
      startCameraLoop()
    },
    [sidebarOpen, onZoomChange, startCameraLoop],
  )

  const fitAllBoards = useCallback(() => {
    const vp = viewportRef.current
    if (!vp) return
    const vw = vp.clientWidth || 680
    const vh = vp.clientHeight || 760
    const isWide = vw >= 860
    const leftInset = isWide ? (sidebarOpen ? 290 : 68) : 64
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
    setRevealNeighbours(true)
    onUnfollow()
    onZoomChange(Math.round(fitScale * 100))
    startCameraLoop()
  }, [pages.length, sidebarOpen, onUnfollow, onZoomChange, startCameraLoop])

  const nudgeZoom = useCallback(
    (multiplier: number) => {
      const vp = viewportRef.current
      if (!vp) return
      onUnfollow()
      const leftInset = vp.clientWidth >= 860 ? (sidebarOpen ? 290 : 68) : 64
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
    focusBoardAt(activeIndex)
  }, [activeIndex, following, focusBoardAt, sidebarOpen])

  useEffect(() => {
    const vp = viewportRef.current
    if (!vp) return
    const ro = new ResizeObserver(() => {
      focusBoardAt(following ? activeIndex : focusedIndex)
    })
    ro.observe(vp)
    return () => ro.disconnect()
  }, [activeIndex, focusedIndex, focusBoardAt, following])

  useEffect(() => {
    const vp = viewportRef.current
    if (!vp) return
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault()
      onUnfollow()
      setRevealNeighbours(true)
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
  }, [onUnfollow, startCameraLoop, zoomAt])

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      camX: camCurrent.current.x,
      camY: camCurrent.current.y,
    }
    e.currentTarget.setPointerCapture(e.pointerId)
    onUnfollow()
    setRevealNeighbours(true)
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

  return (
    <div
      ref={viewportRef}
      className={`sx-paper-viewport${tool === 'pan' ? ' is-pan-tool' : ''}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      data-testid="ai-window-fullscreen-grid"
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
            const isHiddenNeighbour = !revealNeighbours && idx !== focusedIndex
            const slotX = idx * ARTBOARD_STEP_X
            return (
              <div
                key={item.page.id}
                className={`sx-paper-slot${isHiddenNeighbour ? ' is-hidden-neighbour' : ''}`}
                style={{
                  width: ARTBOARD_W,
                  transform: `translate3d(${slotX}px, 0px, 0)`,
                }}
              >
                <m.div
                  initial={{ opacity: 0, scale: still ? 1 : 0.96 }}
                  animate={{ opacity: isHiddenNeighbour ? 0 : 1, scale: 1 }}
                  transition={{ duration: still ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
                >
                  <CourseArtboard
                    item={item}
                    pageNumber={idx + 1}
                    isBuilding={making && idx === activeIndex}
                    isSelected={idx === focusedIndex}
                    isProblem={Boolean(problemPageId && item.page.id === problemPageId)}
                    isSolved={Boolean(solvedIds[item.page.id])}
                    aiLabel={aiName}
                    editMode={tool === 'edit'}
                    panMode={tool === 'pan'}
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
