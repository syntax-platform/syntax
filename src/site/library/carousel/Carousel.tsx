// Converted from (MIT, Copyright (c) ppy Pty Ltd; see ./LICENCE):
//   vendor/osu/osu/osu.Game/Graphics/Carousel/Carousel.cs (Update: panel Y damping, GetPanelXOffset and offsetX;
//   refreshAfterSelection: OffsetScrollPosition to keep selection anchored when sets expand/collapse; display range)
//   vendor/osu/osu/osu.Game/Graphics/Carousel/Carousel.ScrollContainer.cs (panels placed by their own Y)
//   vendor/osu/osu-framework/osu.Framework/Graphics/Containers/ScrollContainer.cs (through ./physics.ts)
// Mirrored for Syntax: the list runs along the screen's left edge, so the curve pushes panels left, not right.
// Drawn for the browser: synchronous initial positioning in useLayoutEffect prevents (0,0) flashes, scroll anchoring
// eliminates jumps when courses expand/collapse, windowing keeps DOM count small on long libraries, and the rAF loop
// writes only `transform` and `visibility` with zero layout reads.

import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type Ref } from 'react'
import { courseStatus, HEIGHTS, type CarouselItem } from './BeatmapCarousel'
import type { PanelElements } from './Panel'
import { PanelBeatmap } from './PanelBeatmap'
import { PanelBeatmapSet } from './PanelBeatmapSet'
import { PanelGroup } from './PanelGroup'
import { dampContinuously, DragTracker, offsetX, scrollTo, stepScroll, wheelTo, type ScrollState } from './physics'

/** Carousel.Update: panels catch up with their Y at this half time. */
const PANEL_HALF_TIME = 50
/** osu-framework's ClickDragDistance: a press that moves farther is a drag. */
const CLICK_DRAG_DISTANCE = 10
/** BeatmapCarousel.DistanceOffscreenToPreload, in pixels. */
const DISTANCE_OFFSCREEN_TO_PRELOAD = 160
/** Extra vertical margin (px) for DOM windowing on long libraries. */
const WINDOW_BUFFER_PX = 480
/** Below this item count, render all panels directly so short libraries never churn DOM nodes. */
const WINDOW_THRESHOLD = 24

export type Selectable = Exclude<CarouselItem, { kind: 'group' }>

export interface CarouselHandle {
  flash: (key: string) => void
}

export interface CarouselProps {
  ref?: Ref<CarouselHandle>
  items: readonly CarouselItem[]
  /** Everything above the first item and below the last, in osu!'s units: the list's own height. */
  layoutHeight: number
  selectedKey: string | null
  lastPlayedId: string | null
  /** osu!'s unit in pixels, and whether the screen is a phone's. */
  unit: number
  phone: boolean
  reduced: boolean
  /** Carousel.Activate: a press, or Enter. */
  onActivate: (item: Selectable) => void
}

interface Geometry {
  width: number
  height: number
}

interface WindowRange {
  start: number
  end: number
}

function computeWindow(items: readonly CarouselItem[], scrollY: number, top0: number, viewHeight: number, unit: number): WindowRange {
  if (items.length <= WINDOW_THRESHOLD || viewHeight <= 0) {
    return { start: 0, end: items.length }
  }
  const minY = scrollY - top0 - WINDOW_BUFFER_PX
  const maxY = scrollY - top0 + viewHeight + WINDOW_BUFFER_PX
  let start = 0
  while (start < items.length && (items[start]!.y + items[start]!.height) * unit < minY) start++
  let end = start
  while (end < items.length && items[end]!.y * unit <= maxY) end++
  return { start, end }
}

export function Carousel({ ref, items, layoutHeight, selectedKey, lastPlayedId, unit, phone, reduced, onActivate }: CarouselProps) {
  const frame = useRef({
    scroll: { current: 0, target: 0, decay: 0.01, dragging: false } as ScrollState,
    drawY: new Map<string, number>(),
    prevLayoutY: new Map<string, number>(),
    panels: new Map<string, PanelElements>(),
    items: [] as readonly CarouselItem[],
    size: { width: 0, height: 0 } as Geometry,
    unit,
    phone,
    layoutHeight,
    raf: 0,
    last: 0,
    reduced,
    pendingKey: null as string | null,
    pendingImmediate: true,
    prevSelectedKey: null as string | null,
    window: { start: 0, end: items.length } as WindowRange,
  })
  const f0 = frame.current
  f0.unit = unit
  f0.phone = phone
  f0.layoutHeight = layoutHeight
  f0.reduced = reduced

  const [windowRange, setWindowRange] = useState<WindowRange>(() => ({ start: 0, end: Math.min(items.length, WINDOW_THRESHOLD) }))

  useImperativeHandle(
    ref,
    () => ({
      flash: (key: string) => {
        frame.current.panels.get(key)?.flash(frame.current.reduced)
      },
    }),
    [],
  )

  /** The line panels are centred on: osu!'s visibleHalfHeight, which counts the bleed above and below. */
  const centreOf = (f: typeof f0) => (f.phone ? f.size.height * 0.36 : f.size.height / 2 + 25 * f.unit)
  const halfHeightOf = (f: typeof f0) => (f.phone ? f.size.height * 0.64 : (f.size.height + 50 * f.unit) / 2)
  /**
   * Where the first item rests at the top. Starting right under the search bar keeps a short Library
   * grounded with no wasted gap above it, while the last item can still reach the centre.
   */
  const topOf = (f: typeof f0) => (f.phone ? 8 : 64) * f.unit
  /** ScrollContainer's scrollable extent. */
  const extentOf = (f: typeof f0) => Math.max(0, f.layoutHeight * f.unit - (centreOf(f) - topOf(f)) - (HEIGHTS.course * f.unit) / 2)

  /**
   * Applies one frame of transforms to every mounted panel. Called both from rAF and synchronously from
   * useLayoutEffect so newly mounted panels are positioned before the browser ever paints them.
   */
  const applyFrame = useCallback((elapsed: number): boolean => {
    const f = frame.current
    if (!f.size.height) return false
    const centre = centreOf(f)
    const half = halfHeightOf(f)
    const top0 = topOf(f)
    const extent = extentOf(f)
    let moving = false
    if (elapsed > 0) {
      moving = f.reduced ? false : stepScroll(f.scroll, extent, elapsed)
      if (f.reduced) f.scroll.current = f.scroll.target
    } else {
      moving = !f.reduced && (f.scroll.current !== f.scroll.target || f.scroll.current !== Math.max(0, Math.min(f.scroll.current, extent)))
    }
    const xScale = f.phone ? 0.32 : 0.85
    for (const item of f.items) {
      const goal = item.y * f.unit
      let drawY = f.drawY.get(item.key) ?? goal
      if (drawY !== goal) {
        if (elapsed > 0) {
          drawY = f.reduced ? goal : dampContinuously(drawY, goal, PANEL_HALF_TIME, elapsed)
          if (Math.abs(drawY - goal) < 0.05) drawY = goal
          else moving = true
          f.drawY.set(item.key, drawY)
        } else {
          moving = true
        }
      }
      const panel = f.panels.get(item.key)
      if (!panel) continue
      const top = drawY - f.scroll.current + top0
      const height = item.height * f.unit
      const dist = Math.abs(top + height / 2 - centre) / half
      const x = offsetX(dist, half) * xScale
      panel.root.style.transform = `translate3d(${(-x).toFixed(2)}px, ${top.toFixed(2)}px, 0)`
      panel.counter.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`
      const shown = top < f.size.height + DISTANCE_OFFSCREEN_TO_PRELOAD && top + height > -DISTANCE_OFFSCREEN_TO_PRELOAD
      if (panel.visible !== shown) {
        panel.visible = shown
        panel.root.style.visibility = shown ? 'visible' : 'hidden'
      }
    }
    // Update DOM window only when the buffered visible range actually changes.
    const nextWin = computeWindow(f.items, f.scroll.current, top0, f.size.height, f.unit)
    if (nextWin.start !== f.window.start || nextWin.end !== f.window.end) {
      f.window = nextWin
      setWindowRange(nextWin)
    }
    return moving
  }, [])

  const tick = useCallback(
    (now: number) => {
      const f = frame.current
      const elapsed = f.last ? Math.min(64, now - f.last) : 16
      f.last = now
      const moving = applyFrame(elapsed)
      f.raf = moving ? requestAnimationFrame(tick) : 0
      if (!moving) f.last = 0
    },
    [applyFrame],
  )

  const wake = useCallback(() => {
    const f = frame.current
    if (!f.raf) f.raf = requestAnimationFrame(tick)
  }, [tick])

  useEffect(() => {
    const f = frame.current
    return () => {
      cancelAnimationFrame(f.raf)
      f.raf = 0
      f.last = 0
    }
  }, [])

  // Carousel.UpdateAfterChildren: Scroll.ScrollTo(scrollTarget - visibleHalfHeight + BleedTop).
  const scrollToKey = useCallback(
    (target: string | null, immediate = false) => {
      const f = frame.current
      const item = f.items.find(entry => entry.key === target)
      if (!item || !f.size.height) {
        f.pendingKey = target
        f.pendingImmediate = immediate
        return
      }
      const goal = (item.y + item.height / 2) * f.unit - (centreOf(f) - topOf(f))
      scrollTo(f.scroll, goal, extentOf(f))
      if (immediate || f.reduced) f.scroll.current = f.scroll.target
      if (applyFrame(0)) wake()
    },
    [applyFrame, wake],
  )

  // Carousel.refreshAfterSelection: anchor the selected item when courses above expand or collapse,
  // and start newly revealed lesson panels at the course row directly above them.
  useLayoutEffect(() => {
    const f = frame.current
    const known = f.drawY
    const prevLayout = f.prevLayoutY

    // If the selected item existed before and its layout Y shifted because another course collapsed/expanded,
    // absorb only the clamp-safe portion of the delta into scroll + drawY so zero panels jump on frame 0
    // and scroll never gets pushed out of bounds into an unwanted elastic bounce.
    if (selectedKey && !f.pendingImmediate) {
      const nextSelected = items.find(item => item.key === selectedKey)
      const oldY = prevLayout.get(selectedKey)
      if (nextSelected && oldY !== undefined) {
        const rawDelta = nextSelected.y * f.unit - oldY
        if (Math.abs(rawDelta) > 0.01) {
          const extent = extentOf(f)
          const clampedNext = Math.max(0, Math.min(extent, f.scroll.current + rawDelta))
          const clampedDelta = clampedNext - f.scroll.current
          if (Math.abs(clampedDelta) > 0.01) {
            f.scroll.current += clampedDelta
            f.scroll.target += clampedDelta
            for (const [k, y] of known) known.set(k, y + clampedDelta)
          }
        }
      }
    }

    let previous: number | null = null
    for (const item of items) {
      if (!known.has(item.key)) known.set(item.key, previous ?? item.y * f.unit)
      previous = known.get(item.key)!
    }
    const nextKeys = new Set(items.map(item => item.key))
    for (const stale of [...known.keys()]) if (!nextKeys.has(stale)) known.delete(stale)

    prevLayout.clear()
    for (const item of items) prevLayout.set(item.key, item.y * f.unit)

    f.items = items
    const selectionChanged = selectedKey !== f.prevSelectedKey
    f.prevSelectedKey = selectedKey
    if (selectionChanged || f.pendingImmediate) {
      scrollToKey(selectedKey, f.pendingImmediate)
      f.pendingImmediate = false
    }
    if (applyFrame(0)) wake()
  }, [items, selectedKey, scrollToKey, applyFrame, wake])

  // A new scale puts every panel straight at its place, as osu! does when the window is resized.
  const listRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const f = frame.current
    for (const item of f.items) {
      f.drawY.set(item.key, item.y * unit)
      f.prevLayoutY.set(item.key, item.y * unit)
    }
    scrollToKey(f.pendingKey ?? selectedKey, true)
  }, [unit, phone])

  useLayoutEffect(() => {
    const list = listRef.current
    if (!list || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => {
      const f = frame.current
      const { height, width } = entry!.contentRect
      if (height === f.size.height && width === f.size.width) return
      f.size = { width, height }
      const pending = f.pendingKey
      f.pendingKey = null
      if (pending) scrollToKey(pending, true)
      else if (applyFrame(0)) wake()
    })
    observer.observe(list)
    return () => observer.disconnect()
  }, [scrollToKey, applyFrame, wake])

  // Position newly windowed panels synchronously before paint whenever windowRange changes.
  useLayoutEffect(() => {
    if (applyFrame(0)) wake()
  }, [windowRange, applyFrame, wake])

  // ScrollContainer.OnScroll. Not passive, so the page does not scroll under the list.
  useEffect(() => {
    const list = listRef.current
    if (!list) return
    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return
      event.preventDefault()
      const f = frame.current
      wheelTo(f.scroll, event, extentOf(f))
      wake()
    }
    list.addEventListener('wheel', onWheel, { passive: false })
    return () => list.removeEventListener('wheel', onWheel)
  }, [wake])

  // ScrollContainer.OnDrag and OnDragEnd, with a finger or a held mouse, and the fling on release.
  const drag = useRef({ tracker: new DragTracker(), id: -1, startY: 0, lastY: 0, moved: false })
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return
    const d = drag.current
    d.id = event.pointerId
    d.startY = d.lastY = event.clientY
    d.moved = false
    d.tracker.start(event.timeStamp)
  }
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (d.id !== event.pointerId) return
    if (!d.moved && Math.abs(event.clientY - d.startY) > CLICK_DRAG_DISTANCE) {
      d.moved = true
      frame.current.scroll.dragging = true
      event.currentTarget.setPointerCapture(event.pointerId)
    }
    if (!d.moved) return
    const f = frame.current
    d.tracker.move(f.scroll, event.clientY - d.lastY, event.timeStamp, extentOf(f))
    d.lastY = event.clientY
    wake()
  }
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (d.id !== event.pointerId) return
    d.id = -1
    if (!d.moved) return
    const f = frame.current
    d.tracker.end(f.scroll, event.timeStamp, extentOf(f))
    wake()
  }

  // One stable callback per panel, so a render never registers a panel again.
  const registrars = useMemo(() => new Map<string, (elements: PanelElements | null) => void>(), [])
  const registerFor = useCallback(
    (key: string) => {
      let registrar = registrars.get(key)
      if (!registrar) {
        registrar = elements => {
          if (elements) {
            frame.current.panels.set(key, elements)
          } else {
            frame.current.panels.delete(key)
          }
        }
        registrars.set(key, registrar)
      }
      return registrar
    },
    [registrars],
  )

  const onActivateRef = useRef(onActivate)
  onActivateRef.current = onActivate
  const itemByKey = useMemo(() => new Map(items.map(item => [item.key, item])), [items])
  const itemByKeyRef = useRef(itemByKey)
  itemByKeyRef.current = itemByKey

  const clickHandlers = useMemo(() => new Map<string, () => void>(), [])
  const clickFor = useCallback(
    (key: string) => {
      let handler = clickHandlers.get(key)
      if (!handler) {
        handler = () => {
          if (drag.current.moved) return
          const item = itemByKeyRef.current.get(key)
          if (item && item.kind !== 'group') onActivateRef.current(item)
        }
        clickHandlers.set(key, handler)
      }
      return handler
    },
    [clickHandlers],
  )

  const selectedItem = items.find(item => item.key === selectedKey && item.kind !== 'group')
  const expandedCourse = selectedItem && selectedItem.kind !== 'group' ? selectedItem.lesson.course.id : null

  const visibleItems = items.length <= WINDOW_THRESHOLD ? items : items.slice(windowRange.start, windowRange.end)

  return (
    <div
      ref={listRef}
      className="osu-carousel"
      role="listbox"
      tabIndex={0}
      aria-label="Your Courses"
      aria-activedescendant={selectedKey ? `carousel-${selectedKey}` : undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      data-testid="library-carousel"
    >
      {visibleItems.map(item => {
        const shared = {
          id: `carousel-${item.key}`,
          register: registerFor(item.key),
          keyboardSelected: item.key === selectedKey,
        }
        if (item.kind === 'group') {
          return <PanelGroup key={item.key} {...shared} testId={`carousel-group-${item.key.slice(6)}`} title={item.title} expanded selected={false} keyboardSelected={false} />
        }
        if (item.kind === 'course') {
          return (
            <PanelBeatmapSet
              key={item.key}
              {...shared}
              testId={`carousel-course-${item.lesson.course.id}`}
              label={item.lesson.course.name}
              lesson={item.lesson}
              status={courseStatus(item.lesson, lastPlayedId)}
              expanded={item.lesson.course.id === expandedCourse}
              selected={item.key === selectedKey}
              onClick={clickFor(item.key)}
            />
          )
        }
        return (
          <PanelBeatmap
            key={item.key}
            {...shared}
            testId={`carousel-lesson-${item.lessonId}`}
            label={item.lesson.site.lessons[item.lessonIndex]?.name}
            lesson={item.lesson}
            lessonIndex={item.lessonIndex}
            expanded={false}
            selected={item.key === selectedKey}
            onClick={clickFor(item.key)}
          />
        )
      })}
    </div>
  )
}
