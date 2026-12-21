// Ported from osu! (MIT, Copyright (c) 2025 ppy Pty Ltd; see ./LICENCE):
//   osu.Game/Graphics/Carousel/Carousel.cs (Update: panel Y damping and the curve; ScrollToSelection; keyboard
//   traversal by item, by set and by page)
//   osu.Game/Graphics/Carousel/Carousel.ScrollContainer.cs (panels placed by their own Y, not by layout)
//   osu.Game/Screens/Select/Panel.cs (rest, selected and keyboard-selected offsets; hover and selection layers)
//   osu.Game/Screens/Select/PanelBeatmapSet.cs, PanelBeatmap.cs, PanelGroup.cs (what each panel shows)
// Drawn for the browser: the loop runs only while something moves, writes only `transform`, and reads no layout. The
// carousel's height comes from a ResizeObserver, as osu! re-lays the carousel when its draw size changes.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { Check, ChevronDown, ChevronRight } from 'lucide-react'
import { courseColorVars } from '../../home/HomeDecor'
import { usePrefersReducedMotion } from '../../ui/useMedia'
import { PixelSceneCanvas } from '../../pixelCards/PixelSceneCanvas'
import { sceneForLesson } from '../../pixelCards/courseSceneMap'
import { useShownTheme } from '../../core/theme/colorMode'
import { getCourseState } from '../libraryModel'
import type { YourLesson } from '../yours'
import { choosable, HEIGHTS, layOut, PANEL_X_OFFSET, type CarouselGroup, type CarouselItem } from './layout'
import { dampContinuously, DragTracker, offsetX, scrollTo, stepScroll, wheelTo, type ScrollState } from './physics'
import { CourseWedge } from './CourseWedge'
import './carousel.css'

/** Panel.CORNER_RADIUS and Panel.active_x_offset, in osu!'s units. */
const CORNER_RADIUS = 10
const ACTIVE_X_OFFSET = 25
/** Carousel.Update: panels catch up with their places at this half time. */
const PANEL_HALF_TIME = 50
/** A press that moves farther than this is a drag, not a press (osu-framework's ClickDragDistance). */
const CLICK_DRAG_DISTANCE = 10

/** The course chosen last, kept while Syntax is open, so coming back to the Library finds it again. */
let rememberedKey: string | null = null

export interface CourseCarouselProps {
  groups: readonly CarouselGroup[]
  lastPlayedId: string | null
  onOpen: (lesson: YourLesson, lessonId?: string) => void
  onDetails: (lesson: YourLesson) => void
  /** The search tools show above, so there is less room below them on a phone. */
  withTools?: boolean
}

type Choosable = ReturnType<typeof choosable>[number]

function firstChoice(groups: readonly CarouselGroup[], lastPlayedId: string | null): string | null {
  const all = groups.flatMap(group => group.lessons)
  // Just Made comes first in the list and is chosen first; otherwise what was played last.
  const pick = groups[0]?.state === 'just-made' ? all[0] : all.find(lesson => lesson.course.id === lastPlayedId) ?? all[0]
  return pick ? `course:${pick.course.id}` : null
}

function courseIdOf(key: string | null): string | null {
  if (!key) return null
  const [, id] = key.split(':')
  return id ?? null
}

export function CourseCarousel({ groups, lastPlayedId, onOpen, onDetails, withTools = false }: CourseCarouselProps) {
  const reduced = usePrefersReducedMotion()
  const dark = useShownTheme() === 'dark'

  const allIds = useMemo(() => new Set(groups.flatMap(group => group.lessons.map(lesson => lesson.course.id))), [groups])
  const [chosenKey, setChosenKey] = useState<string | null>(() =>
    rememberedKey && allIds.has(courseIdOf(rememberedKey) ?? '') ? rememberedKey : firstChoice(groups, lastPlayedId),
  )
  // A course that left the list (removed, or filtered out) gives way to the first one there is.
  const key = chosenKey && allIds.has(courseIdOf(chosenKey) ?? '') ? chosenKey : firstChoice(groups, lastPlayedId)
  const expandedId = courseIdOf(key)
  useEffect(() => {
    rememberedKey = key
  }, [key])

  const { items, height: listHeight } = useMemo(() => layOut(groups, expandedId), [groups, expandedId])
  const choices = useMemo(() => choosable(items), [items])
  const chosen = choices.find(item => item.key === key) ?? null
  const chosenCourse = chosen?.lesson ?? null

  // Everything the frame loop needs, kept out of React so a frame never renders.
  const frame = useRef({
    scroll: { current: 0, target: 0, decay: 0.01, dragging: false } as ScrollState,
    drawY: new Map<string, number>(),
    panels: new Map<string, HTMLElement>(),
    items: [] as CarouselItem[],
    height: 0,
    unit: 1,
    xScale: 1,
    anchor: 0.5,
    raf: 0,
    last: 0,
    reduced,
    pendingKey: null as string | null,
    pendingImmediate: true,
  })
  const listRef = useRef<HTMLDivElement>(null)
  const [unit, setUnit] = useState(1)
  // A narrow list (a phone) curves and steps aside less, so names keep their room.
  const [xScale, setXScale] = useState(1)

  const listHeightRef = useRef(listHeight)
  listHeightRef.current = listHeight

  const tick = useCallback(
    (now: number) => {
      const f = frame.current
      const elapsed = f.last ? Math.min(64, now - f.last) : 16
      f.last = now
      const half = f.height / 2
      // The list can bring its first and last course to the middle, as osu!'s does; on a phone, a third of the way down.
      const pad = f.height * f.anchor - (HEIGHTS.course * f.unit) / 2
      const ext = Math.max(0, listHeightRef.current * f.unit - HEIGHTS.course * f.unit)
      let moving = f.reduced ? false : stepScroll(f.scroll, ext, elapsed)
      if (f.reduced) f.scroll.current = f.scroll.target
      for (const item of f.items) {
        const el = f.panels.get(item.key)
        if (!el) continue
        const goal = item.y * f.unit
        let drawY = f.drawY.get(item.key) ?? goal
        if (drawY !== goal) {
          drawY = f.reduced ? goal : dampContinuously(drawY, goal, PANEL_HALF_TIME, elapsed)
          if (Math.abs(drawY - goal) < 0.05) drawY = goal
          else moving = true
          f.drawY.set(item.key, drawY)
        }
        const top = drawY - f.scroll.current + pad
        const centre = top + (item.height * f.unit) / 2
        const dist = Math.abs(centre - f.height * f.anchor) / half
        const x = offsetX(dist, half) * f.xScale
        el.style.transform = `translate3d(${x.toFixed(2)}px, ${top.toFixed(2)}px, 0)`
        // Far outside the window a panel is not drawn at all (Carousel's display range).
        el.style.visibility = top > f.height + 200 || top + item.height * f.unit < -200 ? 'hidden' : 'visible'
      }
      f.raf = moving ? requestAnimationFrame(tick) : 0
      if (!moving) f.last = 0
    },
    [],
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
  useEffect(() => {
    frame.current.reduced = reduced
  }, [reduced])

  // Carousel.ScrollToSelection: the chosen panel comes to the middle.
  const scrollToKey = useCallback(
    (target: string | null, immediate = false) => {
      const f = frame.current
      const item = f.items.find(entry => entry.key === target)
      if (!item || !f.height) {
        f.pendingKey = target
        f.pendingImmediate = immediate
        return
      }
      const ext = Math.max(0, listHeightRef.current * f.unit - HEIGHTS.course * f.unit)
      const goal = (item.y + item.height / 2 - HEIGHTS.course / 2) * f.unit
      scrollTo(f.scroll, goal, ext)
      if (immediate || f.reduced) f.scroll.current = f.scroll.target
      wake()
    },
    [wake],
  )

  // New panels start where the panel above them is drawn, so a course's lessons slide out from under it.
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
    scrollToKey(key, frame.current.pendingImmediate)
    frame.current.pendingImmediate = false
  }, [key, items, scrollToKey])

  // The carousel's own height sets its scale, as osu! fits its interface to the window's height.
  useLayoutEffect(() => {
    const list = listRef.current
    if (!list || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => {
      const f = frame.current
      const { height, width } = entry!.contentRect
      const nextUnit = Math.min(1.3, Math.max(1, height / 600))
      const nextXScale = Math.min(1, Math.max(0.4, width / 560))
      const nextAnchor = width < 560 ? 0.3 : 0.5
      if (nextXScale !== f.xScale || nextAnchor !== f.anchor) {
        f.anchor = nextAnchor
        f.xScale = nextXScale
        setXScale(nextXScale)
        wake()
      }
      if (height === f.height && nextUnit === f.unit) return
      f.height = height
      f.unit = nextUnit
      for (const item of f.items) f.drawY.set(item.key, item.y * nextUnit)
      setUnit(nextUnit)
      const pending = f.pendingKey
      f.pendingKey = null
      scrollToKey(pending ?? rememberedKey, true)
    })
    observer.observe(list)
    return () => observer.disconnect()
  }, [scrollToKey, wake])

  // Wheel (ScrollContainer.OnScroll). Not passive, so the page itself does not scroll under the list.
  useEffect(() => {
    const list = listRef.current
    if (!list) return
    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return
      event.preventDefault()
      const f = frame.current
      wheelTo(f.scroll, event, Math.max(0, listHeightRef.current * f.unit - HEIGHTS.course * f.unit))
      wake()
    }
    list.addEventListener('wheel', onWheel, { passive: false })
    return () => list.removeEventListener('wheel', onWheel)
  }, [wake])

  // Dragging with a finger or a held mouse (ScrollContainer.OnDrag), and the fling on release.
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
    d.tracker.move(f.scroll, event.clientY - d.lastY, event.timeStamp, Math.max(0, listHeightRef.current * f.unit - HEIGHTS.course * f.unit))
    d.lastY = event.clientY
    wake()
  }
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (d.id !== event.pointerId) return
    d.id = -1
    if (!d.moved) return
    const f = frame.current
    d.tracker.end(f.scroll, event.timeStamp, Math.max(0, listHeightRef.current * f.unit - HEIGHTS.course * f.unit))
    wake()
  }

  const open = (item: Choosable) => (item.kind === 'lesson' ? onOpen(item.lesson, item.lessonId) : onOpen(item.lesson))

  // A press chooses; a press on what is already chosen opens it, as in osu!'s song select.
  const press = (item: Choosable) => {
    if (drag.current.moved) return
    if (item.key === key) open(item)
    else setChosenKey(item.key)
  }

  // Carousel's keyboard traversal: up and down by panel, left and right by course, a page at a time, or to an end.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = choices.findIndex(item => item.key === key)
    const courses = choices.filter(item => item.kind === 'course')
    const courseIndex = courses.findIndex(item => item.lesson.course.id === expandedId)
    const choose = (next: Choosable | undefined) => {
      if (!next) return
      event.preventDefault()
      setChosenKey(next.key)
    }
    const page = Math.max(1, Math.floor(frame.current.height / (HEIGHTS.course * frame.current.unit) / 2))
    switch (event.key) {
      case 'ArrowDown':
        return choose(choices[Math.min(choices.length - 1, index + 1)])
      case 'ArrowUp':
        return choose(choices[Math.max(0, index - 1)])
      case 'ArrowRight':
        return choose(courses[Math.min(courses.length - 1, courseIndex + 1)])
      case 'ArrowLeft':
        return choose(courses[Math.max(0, courseIndex - 1)])
      case 'PageDown':
        return choose(choices[Math.min(choices.length - 1, index + page)])
      case 'PageUp':
        return choose(choices[Math.max(0, index - page)])
      case 'Home':
        return choose(choices[0])
      case 'End':
        return choose(choices.at(-1))
      case 'Enter':
        if (chosen) {
          event.preventDefault()
          open(chosen)
        }
        return
    }
  }

  const panelStyle = (item: CarouselItem): CSSProperties => {
    const selected = item.kind === 'course' ? item.expanded : item.key === key
    const keyboard = item.key === key
    // Panel.updateXOffset: a panel at rest sits further right than the chosen one, and further still from the cursor.
    let x = PANEL_X_OFFSET[item.kind] + CORNER_RADIUS
    if (item.kind !== 'group' && !selected) x += ACTIVE_X_OFFSET * (item.kind === 'lesson' ? 2 : 4)
    if (item.kind !== 'group' && !keyboard) x += ACTIVE_X_OFFSET
    return {
      height: item.height * unit,
      '--carousel-x': `${x * unit}px`,
      ...(item.kind !== 'group' ? courseColorVars(item.lesson.course.hue) : {}),
    } as CSSProperties
  }

  return (
    <div className="sx-carousel" style={{ '--carousel-unit': unit, '--carousel-x-scale': xScale } as CSSProperties} data-tools={withTools || undefined} data-testid="library-carousel">
      {chosenCourse && (
        <CourseWedge
          lesson={chosenCourse}
          lastPlayed={chosenCourse.course.id === lastPlayedId}
          dark={dark}
          onOpen={() => (chosen ? open(chosen) : onOpen(chosenCourse))}
          openLabel={chosen?.kind === 'lesson' ? chosenCourse.site.lessons[chosen.lessonIndex]?.name : undefined}
          onDetails={() => onDetails(chosenCourse)}
        />
      )}
      <div
        ref={listRef}
        className="sx-carousel-list"
        role="listbox"
        tabIndex={0}
        aria-label="Your Courses"
        aria-activedescendant={key ? `carousel-${key}` : undefined}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {items.map(item => (
          <div
            key={item.key}
            ref={el => {
              if (el) frame.current.panels.set(item.key, el)
              else frame.current.panels.delete(item.key)
            }}
            id={`carousel-${item.key}`}
            className="sx-carousel-panel"
            data-kind={item.kind}
            data-selected={(item.kind === 'course' ? item.expanded : item.key === key) || undefined}
            data-keyboard={item.key === key || undefined}
            role={item.kind === 'group' ? 'presentation' : 'option'}
            aria-selected={item.kind === 'group' ? undefined : item.key === key}
            style={panelStyle(item)}
            onClick={item.kind === 'group' ? undefined : () => press(item)}
            data-testid={item.kind === 'course' ? `carousel-course-${item.lesson.course.id}` : item.kind === 'lesson' ? `carousel-lesson-${item.lessonId}` : `carousel-group-${item.key.slice(6)}`}
          >
            <div className="sx-carousel-face">
              {item.kind === 'group' && <GroupFace title={item.title} />}
              {item.kind === 'course' && <CourseFace lesson={item.lesson} expanded={item.expanded} lastPlayed={item.lesson.course.id === lastPlayedId} dark={dark} />}
              {item.kind === 'lesson' && <LessonFace lesson={item.lesson} index={item.lessonIndex} />}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/** PanelGroup: the section's name and a chevron. Never a count (the owner disliked counts beside titles). */
function GroupFace({ title }: { title: string }) {
  return (
    <>
      <ChevronDown className="sx-carousel-group-chevron" size={14} strokeWidth={3} aria-hidden="true" />
      <span className="sx-carousel-group-title">{title}</span>
    </>
  )
}

/** PanelBeatmapSet: the course's picture to the right under a shade, its name, its line, and how far along it is. */
function CourseFace({ lesson, expanded, lastPlayed, dark }: { lesson: YourLesson; expanded: boolean; lastPlayed: boolean; dark: boolean }) {
  const { course, madeWithAi } = lesson
  const state = getCourseState(course)
  const pill = lastPlayed ? 'Last Played' : madeWithAi && !course.hasOpenedLesson ? 'Just Made' : state === 'finished' ? 'Finished' : null
  return (
    <>
      <span className="sx-carousel-set-art" aria-hidden="true">
        <PixelSceneCanvas scene={sceneForLesson(course.id, course.art)} hue={course.hue} dark={dark} still />
      </span>
      <span className="sx-carousel-set-shade" aria-hidden="true" />
      <span className="sx-carousel-chevron" data-open={expanded || undefined} aria-hidden="true">
        <ChevronRight size={10} strokeWidth={3.5} />
      </span>
      <span className="sx-carousel-set-words" data-open={expanded || undefined}>
        <span className="sx-carousel-set-name">{course.name}</span>
        <span className="sx-carousel-set-line">{madeWithAi ? 'Made With AI' : course.subject ?? course.author}</span>
        <span className="sx-carousel-set-foot">
          {pill && <span className="sx-carousel-pill">{pill}</span>}
          <span className="sx-carousel-spread" aria-label={`${course.completedLessons} of ${course.totalLessons} lessons finished`}>
            {Array.from({ length: course.totalLessons }, (_, index) => (
              <span key={index} data-done={index < course.completedLessons || undefined} />
            ))}
          </span>
        </span>
      </span>
    </>
  )
}

/** PanelBeatmap: one lesson of the open course, its number, its name, and a tick once it is done. */
function LessonFace({ lesson, index }: { lesson: YourLesson; index: number }) {
  const step = lesson.site.lessons[index]!
  const done = lesson.site.progress.completedLessonIds.includes(step.id)
  return (
    <>
      <span className="sx-carousel-lesson-number">{index + 1}</span>
      <span className="sx-carousel-lesson-name">{step.name}</span>
      {done && <Check className="sx-carousel-lesson-done" size={16} strokeWidth={3} aria-label="Finished" />}
    </>
  )
}
