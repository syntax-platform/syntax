// Converted line-by-line from (MIT, Copyright (c) ppy Pty Ltd; see ./LICENCE):
//   vendor/osu/osu/osu.Game/Graphics/Carousel/Carousel.cs (refreshAfterSelection, Update, UpdateAfterChildren,
//   GetPanelXOffset, offsetX, visibleHalfHeight top/bottom padding, newly added panel spawn position)
//   vendor/osu/osu/osu.Game/Graphics/Carousel/Carousel.ScrollContainer.cs (OffsetScrollPosition, ApplyCurrentToContent)
//   vendor/osu/osu-framework/osu.Framework/Graphics/Containers/ScrollContainer.cs (through ./physics.ts)
// Mirrored for Syntax: the list runs along the screen's left edge, so the curve pushes panels left, not right.

import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type Ref } from 'react'
import { courseStatus, type CarouselItem } from './BeatmapCarousel'
import type { PanelElements } from './Panel'
import { PanelBeatmap } from './PanelBeatmap'
import { PanelBeatmapSet } from './PanelBeatmapSet'
import { PanelGroup } from './PanelGroup'
import { clampScroll, dampContinuously, DECAY_JUMP, DragTracker, offsetX, scrollTo, stepScroll, wheelTo, type ScrollState } from './physics'

/** Carousel.Update: panels catch up with their Y at this half time (ms). */
const PANEL_HALF_TIME = 50
/** osu-framework's ClickDragDistance: a press that moves farther is a drag. */
const CLICK_DRAG_DISTANCE = 10
/** BeatmapCarousel.DistanceOffscreenToPreload, in pixels. */
const DISTANCE_OFFSCREEN_TO_PRELOAD = 160
/** Extra vertical margin (px) for DOM windowing on long libraries. */
const WINDOW_BUFFER_PX = 480
/** Below this item count, render all panels directly so short libraries never churn DOM nodes. */
const WINDOW_THRESHOLD = 28

export type Selectable = Exclude<CarouselItem, { kind: 'group' }>

export interface CarouselHandle {
  flash: (key: string) => void
}

export interface CarouselProps {
  ref?: Ref<CarouselHandle>
  items: readonly CarouselItem[]
  /** Everything above the first item and below the last, in osu!'s units. */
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

function computeWindow(
  items: readonly CarouselItem[],
  scrollY: number,
  halfHeight: number,
  viewHeight: number,
  unit: number,
): WindowRange {
  if (items.length <= WINDOW_THRESHOLD || viewHeight <= 0) {
    return { start: 0, end: items.length }
  }
  const minY = scrollY - halfHeight - WINDOW_BUFFER_PX
  const maxY = scrollY - halfHeight + viewHeight + WINDOW_BUFFER_PX
  let start = 0
  while (start < items.length && (items[start]!.y + items[start]!.height) * unit < minY) start++
  let end = start
  while (end < items.length && items[end]!.y * unit <= maxY) end++
  return { start, end }
}

export function Carousel({ ref, items, layoutHeight, selectedKey, lastPlayedId, unit, phone, reduced, onActivate }: CarouselProps) {
  const frame = useRef({
    scroll: { current: 0, target: 0, decay: DECAY_JUMP, dragging: false } as ScrollState,
    /** DrawYPosition in osu! scroll-space coordinates (matching Carousel.cs: y starts at visibleHalfHeight). */
    drawY: new Map<string, number>(),
    /** Previous layout Y in scroll-space coordinates, used for Carousel.refreshAfterSelection's OffsetScrollPosition. */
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

  // Carousel.cs: visibleHalfHeight = (DrawHeight + BleedBottom + BleedTop) / 2.
  // BleedTop accounts for the floating search bar over the top of the carousel.
  const bleedTopOf = (f: typeof f0) => (f.phone ? 52 : 60) * f.unit
  const halfHeightOf = (f: typeof f0) => (f.size.height + bleedTopOf(f)) / 2
  // Scroll.SetLayoutHeight(yPos + visibleHalfHeight) -> AvailableContent = 2 * visibleHalfHeight + layoutHeight * unit.
  // ScrollableExtent = AvailableContent - DisplayableContent = layoutHeight * unit + bleedTop.
  const extentOf = (f: typeof f0) => Math.max(0, f.layoutHeight * f.unit + bleedTopOf(f))
  // Every item's layout Y in scroll space starts at visibleHalfHeight, exactly as in Carousel.cs:856.
  const layoutYOf = (item: CarouselItem, f: typeof f0) => halfHeightOf(f) + item.y * f.unit

  /**
   * Applies one frame of transforms to every mounted panel (Carousel.Update + Carousel.ScrollContainer.ApplyCurrentToContent).
   * Called both from rAF and synchronously from useLayoutEffect so newly mounted panels never flash at (0, 0).
   */
  const applyFrame = useCallback((elapsed: number): boolean => {
    const f = frame.current
    if (!f.size.height) return false
    const half = halfHeightOf(f)
    const extent = extentOf(f)
    let moving = false
    if (elapsed > 0) {
      moving = f.reduced ? false : stepScroll(f.scroll, extent, elapsed)
      if (f.reduced) f.scroll.current = f.scroll.target
    } else {
      moving =
        !f.reduced &&
        (Math.abs(f.scroll.current - f.scroll.target) >= 0.01 ||
          f.scroll.current !== clampScroll(f.scroll.current, extent))
    }
    const xScale = f.phone ? 0.32 : 1
    for (const item of f.items) {
      const goal = layoutYOf(item, f)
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
      // Carousel.ScrollContainer.ApplyCurrentToContent: d.Y = DrawYPosition - Current.
      const top = drawY - f.scroll.current
      const height = item.height * f.unit
      // Carousel.GetPanelXOffset: dist = |centreY - visibleHalfHeight| / visibleHalfHeight.
      const dist = Math.abs(top + height / 2 - half) / half
      const x = offsetX(dist, half) * xScale
      panel.root.style.transform = `translate3d(${(-x).toFixed(2)}px, ${top.toFixed(2)}px, 0)`
      panel.counter.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`
      const shown = top < f.size.height + DISTANCE_OFFSCREEN_TO_PRELOAD && top + height > -DISTANCE_OFFSCREEN_TO_PRELOAD
      if (panel.visible !== shown) {
        panel.visible = shown
        panel.root.style.visibility = shown ? 'visible' : 'hidden'
      }
    }
    const nextWin = computeWindow(f.items, f.scroll.current, half, f.size.height, f.unit)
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

  // Carousel.UpdateAfterChildren: Scroll.ScrollTo(scrollTarget - visibleHalfHeight).
  // Because items start at visibleHalfHeight and total height ends with +visibleHalfHeight,
  // goal = (item.y + item.height / 2) * unit is ALWAYS strictly inside [0, extent] -> zero overscroll bounce.
  const scrollToKey = useCallback(
    (target: string | null, immediate = false) => {
      const f = frame.current
      const item = f.items.find(entry => entry.key === target)
      if (!item || !f.size.height) {
        f.pendingKey = target
        f.pendingImmediate = immediate
        return
      }
      const extent = extentOf(f)
      const goal = (item.y + item.height / 2) * f.unit
      scrollTo(f.scroll, goal, extent, DECAY_JUMP, 0)
      if (immediate || f.reduced) f.scroll.current = f.scroll.target
      if (applyFrame(0)) wake()
    },
    [applyFrame, wake],
  )

  // Carousel.refreshAfterSelection + Carousel.ScrollContainer.OffsetScrollPosition:
  // When courses above expand or collapse, shift Scroll.Current, Scroll.Target, and every existing panel's
  // DrawYPosition by the anchor's exact delta so zero panels teleport on frame 0; then smoothly ease the
  // newly selected item to centre in one monotonic curve.
  useLayoutEffect(() => {
    const f = frame.current
    const known = f.drawY
    const prevLayout = f.prevLayoutY
    const hasSize = f.size.height > 0

    if (hasSize && selectedKey && !f.pendingImmediate) {
      // Anchor on the clicked item itself, or on its parent course if a freshly expanded lesson was selected.
      const selectedItem = items.find(item => item.key === selectedKey)
      let anchorKey: string | null = null
      if (selectedItem && prevLayout.has(selectedItem.key)) {
        anchorKey = selectedItem.key
      } else if (selectedItem && selectedItem.kind === 'lesson') {
        const parentKey = `course:${selectedItem.lesson.course.id}`
        if (prevLayout.has(parentKey)) anchorKey = parentKey
      }
      if (anchorKey) {
        const anchorItem = items.find(item => item.key === anchorKey)
        const oldY = prevLayout.get(anchorKey)
        if (anchorItem && oldY !== undefined) {
          const delta = layoutYOf(anchorItem, f) - oldY
          if (Math.abs(delta) > 0.01) {
            // Carousel.ScrollContainer.OffsetScrollPosition(delta)
            f.scroll.current += delta
            f.scroll.target += delta
            for (const [k, y] of known) known.set(k, y + delta)
          }
        }
      }
    }

    // Spawn newly visible panels from the interpolated position of their parent course / previous panel (Carousel.cs:1110-1127).
    let previous: number | null = null
    for (const item of items) {
      const targetY = hasSize ? layoutYOf(item, f) : item.y * f.unit
      if (!known.has(item.key)) {
        if (item.kind === 'lesson') {
          const parentY = known.get(`course:${item.lesson.course.id}`)
          known.set(item.key, parentY ?? previous ?? targetY)
        } else {
          known.set(item.key, f.pendingImmediate ? targetY : previous ?? targetY)
        }
      }
      previous = known.get(item.key)!
    }
    const nextKeys = new Set(items.map(item => item.key))
    for (const stale of [...known.keys()]) if (!nextKeys.has(stale)) known.delete(stale)

    prevLayout.clear()
    if (hasSize) {
      for (const item of items) prevLayout.set(item.key, layoutYOf(item, f))
    }

    f.items = items
    const selectionChanged = selectedKey !== f.prevSelectedKey
    f.prevSelectedKey = selectedKey
    if (selectionChanged || f.pendingImmediate) {
      scrollToKey(selectedKey, f.pendingImmediate)
      if (hasSize) f.pendingImmediate = false
    }
    if (applyFrame(0)) wake()
  }, [items, selectedKey, scrollToKey, applyFrame, wake])

  // On scale or viewport resize, snap every panel to its exact new layout position (Carousel.OnInvalidate).
  const listRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const f = frame.current
    if (!f.size.height) return
    for (const item of f.items) {
      const y = layoutYOf(item, f)
      f.drawY.set(item.key, y)
      f.prevLayoutY.set(item.key, y)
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
      const firstMeasure = f.size.height === 0
      f.size = { width, height }
      if (firstMeasure || height > 0) {
        for (const item of f.items) {
          const y = layoutYOf(item, f)
          f.drawY.set(item.key, y)
          f.prevLayoutY.set(item.key, y)
        }
      }
      const pending = f.pendingKey
      f.pendingKey = null
      f.pendingImmediate = false
      if (pending) scrollToKey(pending, true)
      else if (firstMeasure) scrollToKey(selectedKey, true)
      else if (applyFrame(0)) wake()
    })
    observer.observe(list)
    return () => observer.disconnect()
  }, [scrollToKey, applyFrame, wake, selectedKey])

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

  const registrars = useMemo(() => new Map<string, (elements: PanelElements | null) => void>(), [])
  const registerFor = useCallback(
    (key: string) => {
      let registrar = registrars.get(key)
      if (!registrar) {
        registrar = elements => {
          if (elements) frame.current.panels.set(key, elements)
          else frame.current.panels.delete(key)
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
          reduced,
        }
        if (item.kind === 'group') {
          return (
            <PanelGroup
              key={item.key}
              {...shared}
              testId={`carousel-group-${item.key.slice(6)}`}
              title={item.title}
              expanded
              selected={false}
              keyboardSelected={false}
            />
          )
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
