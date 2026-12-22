// The Library's list. How it moves is converted from osu!'s carousel (MIT, Copyright (c) ppy Pty Ltd; see ./LICENCE):
//   osu.Game/Graphics/Carousel/Carousel.cs and osu.Framework ScrollContainer.cs (through ./physics.ts): rows that catch up
//   with their place, a scroll that glides to the chosen row, and rows that leave behind the ones that stay.
// The curve is osu!'s too; the panels are Syntax's own.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import type { ListItem, MoreAction } from './listLayout'
import { CourseRow, GroupRow, LessonRow, MoreRow, type RowElements } from './rows'
import { clampScroll, dampContinuously, DECAY_JUMP, DECAY_REVEAL, DragTracker, offsetX, scrollTo, stepScroll, wheelTo, type ScrollState } from './physics'

/** Carousel.Update: panels catch up with their Y at this half time (ms). */
const PANEL_HALF_TIME = 50
/** osu-framework's ClickDragDistance: a press that moves farther is a drag. */
const CLICK_DRAG_DISTANCE = 10
/** BeatmapCarousel.DistanceOffscreenToPreload, in pixels. */
const DISTANCE_OFFSCREEN_TO_PRELOAD = 160
/** Carousel.expirePanel: departing panels fade out and slide out behind live panels. */
const EXPIRE_DURATION_MS = 220
/** Extra vertical margin (px) for DOM windowing on very large libraries. */
const WINDOW_BUFFER_PX = 640
/** Keep normal/long libraries (up to 120 items) fully mounted so scrolling never triggers React mount/unmount churn. */
const WINDOW_THRESHOLD = 120

export type Selectable = Exclude<ListItem, { kind: 'group' | 'more' }>

export interface CourseListProps {
  items: readonly ListItem[]
  /** How tall the whole list is, before its scale. */
  layoutHeight: number
  selectedKey: string | null
  lastPlayedId?: string | null
  /** The list's scale, and whether the screen is a phone's. */
  unit: number
  phone: boolean
  reduced: boolean
  /** The panels come off the left edge of the screen: the list curves the other way. */
  mirrored: boolean
  /** Carousel.Activate: a press, or Enter. */
  onActivate: (item: Selectable) => void
  /** BeatmapCarousel.HandleItemActivated for GroupDefinition: toggle a group folder. */
  onToggleGroup?: (state: string) => void
  /** Expand or compact a long course's chunked lesson list. */
  onMoreLessons?: (courseId: string, action: MoreAction) => void
}

interface Geometry {
  width: number
  height: number
}

interface WindowRange {
  start: number
  end: number
}

interface ExitingEntry {
  item: ListItem
  key: string
  drawY: number
  wasSelected: boolean
}

function computeWindow(
  items: readonly ListItem[],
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

export function CourseList({
  items,
  layoutHeight,
  selectedKey,
  lastPlayedId = null,
  unit,
  phone,
  reduced,
  mirrored,
  onActivate,
  onToggleGroup,
  onMoreLessons,
}: CourseListProps) {
  const frame = useRef({
    scroll: { current: 0, target: 0, decay: DECAY_JUMP, dragging: false } as ScrollState,
    /** DrawYPosition in osu! scroll-space coordinates (matching Carousel.cs: y starts at visibleHalfHeight). */
    drawY: new Map<string, number>(),
    /** Previous layout Y in scroll-space coordinates, used ONLY when the same selection shifts (Carousel.cs:903). */
    prevLayoutY: new Map<string, number>(),
    panels: new Map<string, RowElements>(),
    items: [] as readonly ListItem[],
    exiting: [] as ExitingEntry[],
    size: { width: 0, height: 0 } as Geometry,
    unit,
    phone,
    layoutHeight,
    raf: 0,
    last: 0,
    reduced,
    mirrored,
    selectedKey,
    selectedY: 0,
    pendingKey: null as string | null,
    pendingImmediate: true,
    prevSelectedKey: null as string | null,
    prevExtent: 0,
    prevUnit: unit,
    prevPhone: phone,
    window: { start: 0, end: items.length } as WindowRange,
  })
  const f0 = frame.current
  f0.unit = unit
  f0.phone = phone
  f0.layoutHeight = layoutHeight
  f0.reduced = reduced
  f0.mirrored = mirrored
  f0.selectedKey = selectedKey

  const [windowRange, setWindowRange] = useState<WindowRange>(() => ({ start: 0, end: Math.min(items.length, WINDOW_THRESHOLD) }))
  const [exitingEntries, setExitingEntries] = useState<ExitingEntry[]>([])
  const exitTimersRef = useRef<Set<number>>(new Set())
  const exitSeqRef = useRef(0)

  // A list that fits stands in the middle, and gives a little when it is pulled. A longer one ends with its first or
  // last panel just inside the screen, so there is never an empty stretch to scroll into.
  const restOf = (f: typeof f0) => (f.size.height - f.layoutHeight * f.unit) / 2
  const topPadOf = (f: typeof f0) => (f.phone ? 8 * f.unit : Math.max(12 * f.unit, restOf(f)))
  const bottomPadOf = (f: typeof f0) => (f.phone ? 40 * f.unit : Math.max(28 * f.unit, restOf(f)))
  const centreOf = (f: typeof f0) => f.size.height / 2
  const halfHeightOf = (f: typeof f0) => Math.max(1, f.size.height / 2)
  const extentOf = (f: typeof f0) => Math.max(0, f.layoutHeight * f.unit + topPadOf(f) + bottomPadOf(f) - f.size.height)
  const layoutYOf = (item: ListItem, f: typeof f0) => topPadOf(f) + item.y * f.unit

  /**
   * Applies one frame of transforms to every mounted panel (Carousel.Update + Carousel.ScrollContainer.ApplyCurrentToContent).
   * Called both from rAF and synchronously from useLayoutEffect so newly mounted panels never flash at (0, 0).
   */
  const applyFrame = useCallback((elapsed: number, now?: number): boolean => {
    const f = frame.current
    if (!f.size.height) return false
    const half = halfHeightOf(f)
    const extent = extentOf(f)
    let moving = false
    const prevCurrent = f.scroll.current
    if (elapsed > 0) {
      moving = f.reduced ? false : stepScroll(f.scroll, extent, elapsed, now)
      if (f.reduced) f.scroll.current = f.scroll.target
    } else {
      moving =
        !f.reduced &&
        (Math.abs(f.scroll.current - f.scroll.target) >= 0.01 ||
          f.scroll.current !== clampScroll(f.scroll.current, extent))
    }
    const fastScroll = f.scroll.dragging || (elapsed > 0 && Math.abs(f.scroll.current - prevCurrent) / elapsed > 0.04)
    listRef.current?.toggleAttribute('data-moving', fastScroll)
    // Carousel.offsetX: the panels in the middle stand out and the ones above and below fall back, as on a wheel.
    const middle = f.size.height / 2
    const bend = (f.mirrored ? -1 : 1) * (f.phone ? 0.35 : 0.6)
    const curveOf = (centre: number) => (middle > 0 ? bend * offsetX(Math.min(0.92, Math.abs(centre - middle) / middle), middle) : 0)
    // Carousel.cs:992-993 ChangeChildDepth: groups above courses above lessons, closer to the selected Y in front.
    const selectedY = f.selectedY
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
      const layerBase = item.kind === 'group' ? 800 : item.kind === 'course' ? 500 : 200
      const z = layerBase - Math.min(250, Math.round(Math.abs(selectedY - item.y) / 10))
      if (panel.lastZ !== z) {
        panel.lastZ = z
        panel.root.style.zIndex = String(z)
      }
      // Carousel.ScrollContainer.ApplyCurrentToContent: d.Y = DrawYPosition - Current.
      const top = drawY - f.scroll.current
      const height = item.height * f.unit
      const shown = top < f.size.height + DISTANCE_OFFSCREEN_TO_PRELOAD && top + height > -DISTANCE_OFFSCREEN_TO_PRELOAD
      if (panel.visible !== shown) {
        panel.visible = shown
        panel.root.style.visibility = shown ? 'visible' : 'hidden'
      }
      if (
        shown &&
        (!Number.isFinite(panel.lastY) || Math.abs(top - panel.lastY) >= 0.05)
      ) {
        panel.lastY = top
        panel.root.style.transform = `translate3d(${curveOf(top + height / 2).toFixed(2)}px, ${top.toFixed(2)}px, 0)`
      }
    }
    // Keep departing (expiring) panels visible and tracking scroll smoothly as they fade and slide away (Carousel.cs:1132).
    for (const entry of f.exiting) {
      const panel = f.panels.get(entry.key)
      if (!panel) continue
      if (panel.lastZ !== 1) {
        panel.lastZ = 1
        panel.root.style.zIndex = '1'
      }
      const top = entry.drawY - f.scroll.current
      const height = entry.item.height * f.unit
      const shown = top < f.size.height + DISTANCE_OFFSCREEN_TO_PRELOAD && top + height > -DISTANCE_OFFSCREEN_TO_PRELOAD
      if (panel.visible !== shown) {
        panel.visible = shown
        panel.root.style.visibility = shown ? 'visible' : 'hidden'
      }
      if (shown && (!Number.isFinite(panel.lastY) || Math.abs(top - panel.lastY) >= 0.05)) {
        panel.lastY = top
        panel.root.style.transform = `translate3d(${curveOf(top + height / 2).toFixed(2)}px, ${top.toFixed(2)}px, 0)`
      }
    }
    const nextWin = computeWindow(f.items, f.scroll.current, half, f.size.height, f.unit)
    if (nextWin.start !== f.window.start || nextWin.end !== f.window.end) {
      f.window = nextWin
      setWindowRange(nextWin)
    }
    return moving
  }, [])

  const listRef = useRef<HTMLDivElement>(null)
  const tick = useCallback(
    (now: number) => {
      const f = frame.current
      const elapsed = f.last ? Math.min(64, now - f.last) : 16
      f.last = now
      const moving = applyFrame(elapsed, now)
      f.raf = moving ? requestAnimationFrame(tick) : 0
      if (!moving) {
        f.last = 0
        listRef.current?.removeAttribute('data-moving')
      }
    },
    [applyFrame],
  )

  const wake = useCallback(() => {
    const f = frame.current
    if (!f.raf) f.raf = requestAnimationFrame(tick)
  }, [tick])

  useEffect(() => {
    const f = frame.current
    const timers = exitTimersRef.current
    return () => {
      cancelAnimationFrame(f.raf)
      f.raf = 0
      f.last = 0
      for (const id of timers) window.clearTimeout(id)
      timers.clear()
    }
  }, [])

  // Carousel.UpdateAfterChildren: scroll to centre the selected item, strictly clamped inside [0, extent]
  // (extension = 0) so selection never overshoots into negative scroll or bounces back.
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
      const goal = layoutYOf(item, f) + (item.height * f.unit) / 2 - centreOf(f)
      scrollTo(f.scroll, goal, extent, DECAY_JUMP, 0)
      if (immediate || f.reduced) f.scroll.current = f.scroll.target
      if (applyFrame(0)) wake()
    },
    [applyFrame, wake],
  )

  // Exact port of Carousel.refreshAfterSelection (Carousel.cs:856-904) + updateDisplayedRange / expirePanel (Carousel.cs:1110-1145):
  // - OffsetScrollPosition runs ONLY when the SAME item stays selected while layout above it changes (Carousel.cs:903).
  //   When switching to a new course/lesson, Scroll.Current stays untouched while panels damp smoothly to their new Y
  //   and ScrollToSelection glides to the newly selected item in one calm monotonic curve.
  // - Collapsing lesson or course panels expire smoothly (fade out 150ms, slide left 100u behind live panels) instead of popping away.
  useLayoutEffect(() => {
    const f = frame.current
    const known = f.drawY
    const prevLayout = f.prevLayoutY
    const hasSize = f.size.height > 0
    const selectionChanged = selectedKey !== f.prevSelectedKey
    const newExtent = extentOf(f)

    const wasFolded = new Set(f.items.flatMap(item => (item.kind === 'group' && !item.expanded ? [item.key] : [])))
    const opened = items.find(item => item.kind === 'group' && item.expanded && wasFolded.has(item.key))

    // Carousel.cs:903: offset scroll position to keep the anchor (newly opened group, or unchanged selection)
    // at its exact visual spot on frame 0 when layout above it collapses/expands, then glide smoothly to its new home.
    if (hasSize && !f.pendingImmediate) {
      const anchorKey = opened ? opened.key : selectedKey && !selectionChanged ? selectedKey : null
      if (anchorKey) {
        const anchorItem = items.find(item => item.key === anchorKey)
        const oldY = prevLayout.get(anchorKey)
        if (anchorItem && oldY !== undefined) {
          const delta = layoutYOf(anchorItem, f) - oldY
          if (Math.abs(delta) > 0.01) {
            f.scroll.current += delta
            f.scroll.target = clampScroll(f.scroll.target + delta, newExtent, 0)
            for (const [k, y] of known) known.set(k, y + delta)
            for (const entry of f.exiting) entry.drawY += delta
          }
        } else if (!anchorItem) {
          // The group containing the selected course was collapsed: smoothly clamp scroll into the new extent.
          scrollTo(f.scroll, f.scroll.target, newExtent, DECAY_JUMP, 0)
        }
      }
    }

    const nextKeys = new Set(items.map(item => item.key))

    // Carousel.expirePanel: keep departing course/lesson panels alive briefly from their exact prior visual state
    // so they slide smoothly out from where they sat instead of teleporting on frame 0.
    if (hasSize && !f.reduced && !f.pendingImmediate && f.items.length > 0) {
      const departing: ExitingEntry[] = []
      for (const prevItem of f.items) {
        if (prevItem.kind === 'group' || prevItem.kind === 'more' || nextKeys.has(prevItem.key)) continue
        const lastY = known.get(prevItem.key)
        if (lastY === undefined) continue
        const wasSelected = prevItem.key === f.prevSelectedKey
        departing.push({
          item: prevItem,
          key: `exit:${++exitSeqRef.current}:${prevItem.key}`,
          drawY: lastY,
          wasSelected,
        })
      }
      if (departing.length > 0) {
        f.exiting = [...f.exiting, ...departing]
        setExitingEntries(current => [...current, ...departing])
        const departingKeys = new Set(departing.map(entry => entry.key))
        const timerId = window.setTimeout(() => {
          exitTimersRef.current.delete(timerId)
          frame.current.exiting = frame.current.exiting.filter(entry => !departingKeys.has(entry.key))
          setExitingEntries(current => current.filter(entry => !departingKeys.has(entry.key)))
        }, EXPIRE_DURATION_MS)
        exitTimersRef.current.add(timerId)
      }
    }

    // Spawn newly visible panels from the interpolated position of their parent course/group (Carousel.cs:1110-1127).
    // When chunked lessons unfurl below existing ones, start them right from the previous lesson row for a smooth unfurl.
    let previous: number | null = null
    let previousCourseId: string | null = null
    for (const item of items) {
      const targetY = hasSize ? layoutYOf(item, f) : item.y * f.unit
      if (!known.has(item.key)) {
        if (item.kind === 'lesson') {
          const courseId = item.lesson.course.id
          const parentY = known.get(`course:${courseId}`)
          const anchorY = previousCourseId === courseId && previous !== null ? previous : parentY
          known.set(item.key, anchorY ?? previous ?? targetY)
        } else if (item.kind === 'more') {
          const parentY = known.get(`course:${item.courseId}`)
          const anchorY = previousCourseId === item.courseId && previous !== null ? previous : parentY
          known.set(item.key, anchorY ?? previous ?? targetY)
        } else if (item.kind === 'course') {
          const groupY = known.get(`group:${item.group}`)
          known.set(item.key, f.pendingImmediate ? targetY : groupY ?? previous ?? targetY)
        } else {
          known.set(item.key, f.pendingImmediate ? targetY : previous ?? targetY)
        }
      }
      previous = known.get(item.key)!
      previousCourseId =
        item.kind === 'course'
          ? item.lesson.course.id
          : item.kind === 'lesson'
            ? item.lesson.course.id
            : item.kind === 'more'
              ? item.courseId
              : null
    }
    for (const stale of [...known.keys()]) if (!nextKeys.has(stale)) known.delete(stale)

    // Detect when chunked lessons grew downward so we keep the newly revealed rows / Show More row comfortably in view.
    const prevLessonKeys = new Set(f.items.filter(item => item.kind === 'lesson').map(item => item.key))
    const revealedMoreRow =
      hasSize &&
      !selectionChanged &&
      !opened &&
      items.some(item => item.kind === 'lesson' && !prevLessonKeys.has(item.key))
        ? items.find(item => item.kind === 'more' && (item.action === 'after' || item.action === 'all' || item.action === 'fewer'))
        : undefined
    const addedLessonsCount = items.filter(item => item.kind === 'lesson' && !prevLessonKeys.has(item.key)).length

    prevLayout.clear()
    if (hasSize) {
      for (const item of items) prevLayout.set(item.key, layoutYOf(item, f))
    }

    f.items = items
    const sel = items.find(entry => entry.key === selectedKey && entry.kind !== 'group' && entry.kind !== 'more')
    f.selectedY = sel?.y ?? 0
    f.prevSelectedKey = selectedKey
    f.prevExtent = newExtent
    if (selectionChanged || f.pendingImmediate) {
      scrollToKey(selectedKey, f.pendingImmediate)
      if (hasSize) f.pendingImmediate = false
    } else if (hasSize && opened) {
      // Carousel.cs:1022: centre the opened section in the viewport (clamped to [0, extent]), so collapsed headers above
      // stay visible instead of scrolling off-screen while the opened section's courses fan out right beneath it.
      const activeInOpened = selectedKey ? items.find(item => item.key === selectedKey) : null
      const focusItem = activeInOpened ?? opened
      const goal = layoutYOf(focusItem, f) + (focusItem.height * f.unit) / 2 - centreOf(f)
      scrollTo(f.scroll, goal, newExtent, DECAY_REVEAL, 0)
      if (f.reduced) f.scroll.current = f.scroll.target
    } else if (hasSize && revealedMoreRow && addedLessonsCount > 0 && addedLessonsCount <= 4) {
      // Gently bring the newly revealed chunk and its Show More row into view when they extend past the bottom edge.
      const bottomEdge = layoutYOf(revealedMoreRow, f) + revealedMoreRow.height * f.unit + 20 * f.unit
      if (bottomEdge - f.scroll.target > f.size.height) {
        scrollTo(f.scroll, bottomEdge - f.size.height, newExtent, DECAY_REVEAL, 0)
        if (f.reduced) f.scroll.current = f.scroll.target
      }
    } else if (hasSize && f.scroll.target > newExtent) {
      scrollTo(f.scroll, newExtent, newExtent, DECAY_JUMP, 0)
    }
    if (applyFrame(0)) wake()
  }, [items, selectedKey, scrollToKey, applyFrame, wake])

  // The other side bends the other way.
  useLayoutEffect(() => {
    for (const panel of frame.current.panels.values()) panel.lastY = Number.NaN
    if (applyFrame(0)) wake()
  }, [mirrored, applyFrame, wake])

  // Position newly mounted departing panels before paint.
  useLayoutEffect(() => {
    if (exitingEntries.length > 0 && applyFrame(0)) wake()
  }, [exitingEntries, applyFrame, wake])

  // Smoothly re-anchor scroll ratio & panel layout on scale/viewport resize (zero jarring teleports).
  const reanchorForResize = useCallback(
    (switchedMode: boolean) => {
      const f = frame.current
      if (!f.size.height) return
      const newExtent = extentOf(f)
      const ratio = f.prevExtent > 0 ? clampScroll(f.scroll.current / f.prevExtent, 1, 0) : 0
      for (const item of f.items) {
        const y = layoutYOf(item, f)
        f.drawY.set(item.key, y)
        f.prevLayoutY.set(item.key, y)
      }
      if (switchedMode) {
        scrollToKey(f.pendingKey ?? f.selectedKey, true)
      } else {
        const anchored = clampScroll(ratio * newExtent, newExtent, 0)
        f.scroll.current = anchored
        f.scroll.target = anchored
        if (applyFrame(0)) wake()
      }
      f.prevExtent = newExtent
    },
    [scrollToKey, applyFrame, wake],
  )

  useLayoutEffect(() => {
    const f = frame.current
    if (!f.size.height) return
    if (unit === f.prevUnit && phone === f.prevPhone) return
    const switchedMode = phone !== f.prevPhone
    f.prevUnit = unit
    f.prevPhone = phone
    reanchorForResize(switchedMode)
  }, [unit, phone, reanchorForResize])

  useLayoutEffect(() => {
    const list = listRef.current
    if (!list || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => {
      const f = frame.current
      const width = Math.round(entry!.contentRect.width)
      const height = Math.round(entry!.contentRect.height)
      if (height === f.size.height && width === f.size.width) return
      const firstMeasure = f.size.height === 0
      f.size = { width, height }
      if (firstMeasure) {
        for (const item of f.items) {
          const y = layoutYOf(item, f)
          f.drawY.set(item.key, y)
          f.prevLayoutY.set(item.key, y)
        }
        const pending = f.pendingKey
        f.pendingKey = null
        f.pendingImmediate = false
        f.prevExtent = extentOf(f)
        scrollToKey(pending ?? f.selectedKey, true)
      } else if (height > 0) {
        reanchorForResize(false)
      }
    })
    observer.observe(list)
    return () => observer.disconnect()
  }, [scrollToKey, reanchorForResize])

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
      wheelTo(f.scroll, event, extentOf(f), f.reduced ? 0 : undefined)
      wake()
    }
    list.addEventListener('wheel', onWheel, { passive: false })
    return () => list.removeEventListener('wheel', onWheel)
  }, [wake])

  // ScrollContainer.OnDrag and OnDragEnd, with a finger or a held mouse, and the fling on release.
  const drag = useRef({ tracker: new DragTracker(), id: -1, startY: 0, lastY: 0, moved: false })
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return
    const f = frame.current
    // ScrollContainer.OnMouseDown: pressing on a moving list catches it cleanly under the finger or pointer.
    if (Math.abs(f.scroll.target - f.scroll.current) > 4) f.scroll.target = f.scroll.current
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

  const registrars = useMemo(() => new Map<string, (elements: RowElements | null) => void>(), [])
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
  const onToggleGroupRef = useRef(onToggleGroup)
  onToggleGroupRef.current = onToggleGroup
  const onMoreLessonsRef = useRef(onMoreLessons)
  onMoreLessonsRef.current = onMoreLessons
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
          if (!item) return
          // Panel.activationFlash: the press is answered at once, before anything has moved.
          const f = frame.current
          if (!f.reduced) f.panels.get(key)?.root.querySelector('.sx-cl-row-light')?.animate?.([{ opacity: 0.45 }, { opacity: 0 }], { duration: 800, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' })
          if (item.kind === 'group') onToggleGroupRef.current?.(item.state)
          else if (item.kind === 'more') onMoreLessonsRef.current?.(item.courseId, item.action)
          else onActivateRef.current(item)
        }
        clickHandlers.set(key, handler)
      }
      return handler
    },
    [clickHandlers],
  )

  const visibleItems = items.length <= WINDOW_THRESHOLD ? items : items.slice(windowRange.start, windowRange.end)

  return (
    <div
      ref={listRef}
      className="sx-cl"
      role="listbox"
      tabIndex={0}
      aria-label="Your Courses"
      aria-activedescendant={selectedKey ? `list-${selectedKey}` : undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      data-testid="library-carousel"
    >
      {exitingEntries.map(entry => {
        if (entry.item.kind === 'group' || entry.item.kind === 'more') return null
        const shared = { id: `list-${entry.key}`, register: registerFor(entry.key), chosen: entry.wasSelected, exiting: true }
        return entry.item.kind === 'course' ? (
          <CourseRow key={entry.key} {...shared} item={entry.item} lastPlayed={entry.item.lesson.course.id === lastPlayedId} />
        ) : (
          <LessonRow key={entry.key} {...shared} item={entry.item} />
        )
      })}
      {visibleItems.map(item => {
        const shared = { id: `list-${item.key}`, register: registerFor(item.key), chosen: item.key === selectedKey, onClick: clickFor(item.key) }
        if (item.kind === 'group') return <GroupRow key={item.key} {...shared} item={item} />
        if (item.kind === 'course') return <CourseRow key={item.key} {...shared} item={item} lastPlayed={item.lesson.course.id === lastPlayedId} />
        if (item.kind === 'more') return <MoreRow key={item.key} {...shared} item={item} />
        return <LessonRow key={item.key} {...shared} item={item} />
      })}
    </div>
  )
}
