// Converted from (MIT, Copyright (c) ppy Pty Ltd; see ./LICENCE):
//   vendor/osu/osu/osu.Game/Graphics/Carousel/Carousel.cs (Update: panel Y damping, GetPanelXOffset and offsetX;
//   UpdateAfterChildren: scrolling to the selection; the display range; Activate)
//   vendor/osu/osu/osu.Game/Graphics/Carousel/Carousel.ScrollContainer.cs (panels placed by their own Y)
//   vendor/osu/osu-framework/osu.Framework/Graphics/Containers/ScrollContainer.cs (through ./physics.ts)
// Mirrored for Syntax: the list runs along the screen's left edge, so the curve pushes panels left, not right.
// Drawn for the browser: the loop runs only while something moves, writes only `transform`, and reads no layout. The
// carousel's size comes from a ResizeObserver, as osu! lays the carousel out again when its draw size changes.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, type PointerEvent } from 'react'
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
const DISTANCE_OFFSCREEN_TO_PRELOAD = 100

export type Selectable = Exclude<CarouselItem, { kind: 'group' }>

export interface CarouselProps {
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
  /** Counts up on every activation of a key, so that panel flashes. */
  activations: ReadonlyMap<string, number>
}

interface Geometry {
  width: number
  height: number
}

export function Carousel({ items, layoutHeight, selectedKey, lastPlayedId, unit, phone, reduced, onActivate, activations }: CarouselProps) {
  const frame = useRef({
    scroll: { current: 0, target: 0, decay: 0.01, dragging: false } as ScrollState,
    drawY: new Map<string, number>(),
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
  })
  const f0 = frame.current
  f0.unit = unit
  f0.phone = phone
  f0.layoutHeight = layoutHeight
  f0.reduced = reduced

  /** The line panels are centred on: osu!'s visibleHalfHeight, which counts the bleed above and below. */
  const centreOf = (f: typeof f0) => (f.phone ? f.size.height * 0.36 : f.size.height / 2 + 25 * f.unit)
  const halfHeightOf = (f: typeof f0) => (f.phone ? f.size.height * 0.64 : (f.size.height + 50 * f.unit) / 2)
  /**
   * Where the first item rests at the top. osu! lets the first item come down to the centre, which leaves a short
   * Library with half a screen of nothing above it, so here the list starts under the search box instead. The last
   * item can still reach the centre, as in osu!.
   */
  const topOf = (f: typeof f0) => (f.phone ? 8 : 60) * f.unit
  /** ScrollContainer's scrollable extent. */
  const extentOf = (f: typeof f0) => Math.max(0, f.layoutHeight * f.unit - (centreOf(f) - topOf(f)) - (HEIGHTS.course * f.unit) / 2)

  const tick = useCallback((now: number) => {
    const f = frame.current
    const elapsed = f.last ? Math.min(64, now - f.last) : 16
    f.last = now
    const centre = centreOf(f)
    const half = halfHeightOf(f)
    const top0 = topOf(f)
    const extent = extentOf(f)
    let moving = f.reduced ? false : stepScroll(f.scroll, extent, elapsed)
    if (f.reduced) f.scroll.current = f.scroll.target
    // A phone's narrow list curves less, so names keep their room.
    const xScale = f.phone ? 0.35 : 1
    for (const item of f.items) {
      const panel = f.panels.get(item.key)
      if (!panel) continue
      const goal = item.y * f.unit
      let drawY = f.drawY.get(item.key) ?? goal
      if (drawY !== goal) {
        drawY = f.reduced ? goal : dampContinuously(drawY, goal, PANEL_HALF_TIME, elapsed)
        if (Math.abs(drawY - goal) < 0.05) drawY = goal
        else moving = true
        f.drawY.set(item.key, drawY)
      }
      const top = drawY - f.scroll.current + top0
      const height = item.height * f.unit
      // Carousel.GetPanelXOffset
      const dist = Math.abs(top + height / 2 - centre) / half
      const x = offsetX(dist, half) * xScale
      panel.root.style.transform = `translate3d(${(-x).toFixed(2)}px, ${top.toFixed(2)}px, 0)`
      panel.counter.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`
      // Carousel.getDisplayRange: far outside the window a panel is not drawn.
      const shown = top < f.size.height + DISTANCE_OFFSCREEN_TO_PRELOAD && top + height > -DISTANCE_OFFSCREEN_TO_PRELOAD
      panel.root.style.visibility = shown ? 'visible' : 'hidden'
    }
    f.raf = moving ? requestAnimationFrame(tick) : 0
    if (!moving) f.last = 0
  }, [])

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
      wake()
    },
    [wake],
  )

  // New panels start where the panel above them is drawn, so a set's beatmaps slide out from under it.
  useLayoutEffect(() => {
    const f = frame.current
    const known = f.drawY
    let previous: number | null = null
    for (const item of items) {
      if (!known.has(item.key)) known.set(item.key, previous ?? item.y * f.unit)
      previous = known.get(item.key)!
    }
    for (const stale of [...known.keys()]) if (!items.some(item => item.key === stale)) known.delete(stale)
    f.items = items
    wake()
  }, [items, wake])

  useLayoutEffect(() => {
    scrollToKey(selectedKey, frame.current.pendingImmediate)
    frame.current.pendingImmediate = false
  }, [selectedKey, items, scrollToKey])

  // A new scale puts every panel straight at its place, as osu! does when the window is resized.
  const listRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const f = frame.current
    for (const item of f.items) f.drawY.set(item.key, item.y * unit)
    scrollToKey(f.pendingKey ?? selectedKey, true)
    // Only a new scale does this; a new selection scrolls smoothly above.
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
      wake()
    })
    observer.observe(list)
    return () => observer.disconnect()
  }, [scrollToKey, wake])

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
  const registerFor = (key: string) => {
    let registrar = registrars.get(key)
    if (!registrar) {
      registrar = elements => {
        if (elements) {
          frame.current.panels.set(key, elements)
          wake()
        } else frame.current.panels.delete(key)
      }
      registrars.set(key, registrar)
    }
    return registrar
  }

  const press = (item: Selectable) => {
    if (drag.current.moved) return
    onActivate(item)
  }

  const selectedCourseId = items.find(item => item.key === selectedKey && item.kind !== 'group')
  const expandedCourse = selectedCourseId && selectedCourseId.kind !== 'group' ? selectedCourseId.lesson.course.id : null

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
      {items.map(item => {
        const shared = {
          id: `carousel-${item.key}`,
          activations: activations.get(item.key) ?? 0,
          reduced,
          register: registerFor(item.key),
          keyboardSelected: item.key === selectedKey,
        }
        if (item.kind === 'group')
          return <PanelGroup key={item.key} {...shared} testId={`carousel-group-${item.key.slice(6)}`} title={item.title} expanded selected={false} keyboardSelected={false} />
        if (item.kind === 'course')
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
              onClick={() => press(item)}
            />
          )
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
            onClick={() => press(item)}
          />
        )
      })}
    </div>
  )
}
