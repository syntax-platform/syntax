import { ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { startTransition, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useShownTheme } from '../../core/theme/colorMode'
import { lessonToFinishFirst } from '../../course/courseReading'
import { getNextLessonForCourse } from '../../courses'
import { courseColorVars } from '../../home/HomeDecor'
import { usePageVisible } from '../../frame/pageVisibility'
import { getCourseState } from '../libraryModel'
import type { YourLesson } from '../yours'
import { AllCourses } from './AllCourses'
import { CourseTile } from './CourseTile'
import { layOutStage } from './stageLayout'
import { useTurn } from './useTurn'
import { World, type GroundGrip, type WorldParts } from './World'
import { WorldPanel } from './WorldPanel'
import './worlds.css'

export interface CourseGroup {
  state: string
  title: string
  lessons: readonly YourLesson[]
}

export interface CourseWorldsProps {
  groups: readonly CourseGroup[]
  lastPlayedId: string | null
  initialCourseId?: string | null
  initialLessonId?: string | null
  query: string
  onQuery: (next: string) => void
  onOpen: (lesson: YourLesson, lessonId?: string) => void
  onDetails: (lesson: YourLesson) => void
  onSeeCard?: (lesson: YourLesson) => void
  onFindMore: () => void
}

/** Where you were last, kept while Syntax is open, so coming back to the Library finds you there. */
let remembered: { courseId: string; lessonId: string | null } | null = null

export function forgetWorldForTest(): void {
  remembered = null
}

/** From this many, the worlds go all the way round the sky and there is no last one. */
const FULL_CIRCLE = 5

const mod = (value: number, count: number) => ((value % count) + count) % count

/** What needs your eye first: Just Made, then Continue with the last played course at its head. */
function inOrder(groups: readonly CourseGroup[], lastPlayedId: string | null): YourLesson[] {
  const rank = (group: CourseGroup) => (group.state === 'just-made' ? 0 : group.state === 'in-progress' ? 1 : 2)
  return [...groups]
    .sort((a, b) => rank(a) - rank(b))
    .flatMap(group => [...group.lessons].sort((a, b) => Number(b.course.id === lastPlayedId) - Number(a.course.id === lastPlayedId)))
}

/** The lesson a course goes on with, or its first once it is finished. */
function lessonToStandAt({ site, course }: YourLesson): number {
  if (getCourseState(course) === 'finished') return 0
  return Math.max(0, site.lessons.findIndex(step => step.id === getNextLessonForCourse(site).lessonId))
}

/** The number nearest `from` that means the course at `want`, so the sky always turns the short way. */
function nearestTurn(from: number, want: number, count: number): number {
  if (count < FULL_CIRCLE) return want
  const ahead = mod(want - from, count)
  return from + (ahead > count / 2 ? ahead - count : ahead)
}

/**
 * Your courses in the order they had as you came, so nothing moves under your feet as you learn. One that is new since then
 * comes in right after the one you are on.
 */
function useSteadyOrder(groups: readonly CourseGroup[], lastPlayedId: string | null, hereId: string | null): YourLesson[] {
  const sorted = useMemo(() => inOrder(groups, lastPlayedId), [groups, lastPlayedId])
  const [order, setOrder] = useState(() => sorted.map(item => item.course.id))
  const byId = new Map(sorted.map(item => [item.course.id, item]))
  const kept = order.filter(id => byId.has(id))
  const fresh = sorted.map(item => item.course.id).filter(id => !order.includes(id))
  const next = [...kept]
  next.splice(kept.indexOf(hereId ?? '') + 1, 0, ...fresh)
  if (fresh.length > 0 || kept.length !== order.length) setOrder(next)
  const key = next.join(' ')
  return useMemo(() => key.split(' ').flatMap(id => sorted.find(item => item.course.id === id) ?? []), [key, sorted])
}

/** A flight past other worlds straight to a further one: which two are seen, and how much of the way was already gone. */
interface Leap {
  from: number
  to: number
  since: number
  gone: number
}

/** How long after another world is reached the ones beside it are made ready, so nothing is built while anything moves. */
const READY_MS = 420

/**
 * The Library: every course is a world of its own, and you are standing on one. Its lessons are keys on the ground, which
 * turns under you with a finger, the wheel or Left and Right. The sky carries you to another course the same way, by its
 * picture or by the small worlds at the top, or with Up and Down: the land under you drops away as the next one rolls up,
 * and it goes exactly as far as your finger does. A world starts as bare stone, and what you finish grows on it.
 */
export function CourseWorlds({
  groups,
  lastPlayedId,
  initialCourseId,
  initialLessonId,
  query,
  onQuery,
  onOpen,
  onDetails,
  onSeeCard,
  onFindMore,
}: CourseWorldsProps) {
  const dark = useShownTheme() === 'dark'
  const stage = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState(() => ({ width: window.innerWidth, height: window.innerHeight }))
  useLayoutEffect(() => {
    const node = stage.current
    if (!node || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => {
      const width = Math.round(entry!.contentRect.width)
      const height = Math.round(entry!.contentRect.height)
      // Hidden behind another page it has no size; it keeps the last one, so nothing is drawn again on the way back.
      if (width > 0 && height > 0) setSize(now => (now.width === width && now.height === height ? now : { width, height }))
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  const at = useMemo(() => layOutStage(size.width, size.height), [size])

  const [all, setAll] = useState(query.trim() !== '')
  const [hereId, setHereId] = useState<string | null>(null)
  const courses = useSteadyOrder(groups, lastPlayedId, hereId)
  const [chosen, setChosen] = useState(() => {
    const asked = initialCourseId ? { courseId: initialCourseId, lessonId: initialLessonId ?? null } : remembered
    const lesson = courses.find(item => item.course.id === asked?.courseId) ?? courses[0]!
    const index = asked?.lessonId ? lesson.site.lessons.findIndex(step => step.id === asked.lessonId) : -1
    return { courseId: lesson.course.id, index: index >= 0 ? index : lessonToStandAt(lesson) }
  })
  // A course that was removed gives way to the first there is.
  const place = Math.max(0, courses.findIndex(item => item.course.id === chosen.courseId))
  const lesson = courses[place]!
  const index = Math.min(lesson.course.id === chosen.courseId ? chosen.index : lessonToStandAt(lesson), lesson.site.lessons.length - 1)
  const step = lesson.site.lessons[index]
  if (hereId !== lesson.course.id) setHereId(lesson.course.id)

  const count = courses.length
  const round = count >= FULL_CIRCLE
  /** The place on the ring of worlds you are on, and the one before it. Round and round, it only ever counts on. */
  const [turned, setTurned] = useState({ to: place, before: place })
  const turnTo = (to: number) => setTurned(now => (now.to === to ? now : { to, before: now.to }))
  if (mod(turned.to, count) !== place || (!round && turned.to !== place)) turnTo(nearestTurn(turned.to, place, count))

  useEffect(() => {
    remembered = { courseId: lesson.course.id, lessonId: step?.id ?? null }
  }, [lesson.course.id, step?.id])

  const goTo = useCallback((next: YourLesson | undefined) => {
    if (next) setChosen(now => (now.courseId === next.course.id ? now : { courseId: next.course.id, index: lessonToStandAt(next) }))
  }, [])
  const standAt = useCallback((next: number) => setChosen(now => ({ ...now, index: next })), [])

  // A lesson finished since you were here has grown something. You see that, and then the ground turns to the next one.
  const visible = usePageVisible()
  const done = lesson.course.completedLessons
  const [grownTo, setGrownTo] = useState({ id: lesson.course.id, done })
  if (grownTo.id !== lesson.course.id) setGrownTo({ id: lesson.course.id, done })
  useEffect(() => {
    if (!visible || grownTo.id !== lesson.course.id || grownTo.done === done) return
    const timer = window.setTimeout(() => {
      setGrownTo({ id: lesson.course.id, done })
      if (done > grownTo.done && getCourseState(lesson.course) !== 'finished') standAt(lessonToStandAt(lesson))
    }, 1500)
    return () => window.clearTimeout(timer)
  }, [visible, grownTo, done, lesson, standAt])

  const tiles = useRef(new Map<number, HTMLElement>())
  const worlds = useRef(new Map<number, WorldParts>())
  const leap = useRef<Leap | null>(null)
  const front = useRef(place)
  const drawSky = useCallback((now: number) => {
    front.current = now
    for (const [i, tile] of tiles.current) {
      let rel = i - now
      if (count >= FULL_CIRCLE) rel = mod(rel + count / 2, count) - count / 2
      const x = rel * at.row.spacing
      const near = Math.max(0, 1 - Math.abs(rel))
      const seam = Math.min(1, count >= FULL_CIRCLE ? (count / 2 - Math.abs(rel)) * 2.5 : 1, 1 + (at.row.half - Math.abs(x)) / 40)
      const shown = seam > 0
      tile.style.visibility = shown ? '' : 'hidden'
      if (!shown) continue
      tile.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0) scale(${(0.8 + near * 0.2).toFixed(3)})`
      tile.style.opacity = seam.toFixed(2)
    }
    const past = leap.current
    const way = past && Math.sign(past.to - past.from)
    const gone = past ? past.gone + (1 - past.gone) * ((now - past.since) / (past.to - past.since || 1)) : 0
    if (past && Math.abs(1 - gone) < 0.002) leap.current = null
    let under = false
    for (const [i, { sky, body }] of [...worlds.current].sort((a, b) => a[0] - b[0])) {
      const rel = past ? (i === past.to ? way! * (1 - gone) : i === past.from ? -way! * gone : 1) : i - now
      const far = Math.abs(rel)
      const shown = far < 0.998
      sky.style.visibility = body.style.visibility = shown ? 'visible' : 'hidden'
      if (!shown) continue
      // Of the two skies the lower one is always whole, so nothing behind them ever shows through.
      sky.style.opacity = under ? (1 - far).toFixed(3) : '1'
      under = true
      body.style.transform = `translate3d(${(rel * at.apart).toFixed(1)}px, ${(rel * rel * at.sink).toFixed(1)}px, 0)`
    }
  }, [count, at])
  const skyTurn = useTurn({
    index: turned.to,
    first: round ? -Infinity : 0,
    last: round ? Infinity : count - 1,
    draw: drawSky,
    onIndex: next => {
      turnTo(next)
      goTo(courses[mod(next, count)])
    },
    // Taken hold of in the middle of a flight past others, the world you were flying to is the one in your hand.
    onGrab: now => {
      const past = leap.current
      if (!past) return now
      leap.current = null
      const gone = past.gone + (1 - past.gone) * ((now - past.since) / (past.to - past.since || 1))
      return past.to - Math.sign(past.to - past.from) * (1 - gone)
    },
  })
  const { grip, wheel: turnSky } = skyTurn
  const holdAir = useMemo(() => grip(at.apart, 1), [grip, at])
  const holdTiles = useMemo(() => grip(at.row.spacing, 6, way => way === 'down' && setAll(true)), [grip, at])

  // Further than the next world: fly straight there, past the ones between. This runs before the ring is drawn again.
  const [flown, setFlown] = useState(turned)
  if (flown !== turned) {
    setFlown(turned)
    if (Math.abs(turned.to - front.current) > 1.01) {
      const past = leap.current
      const now = front.current
      let from = Math.round(now)
      let off = now - from
      if (past) {
        const gone = past.gone + (1 - past.gone) * ((now - past.since) / (past.to - past.since || 1))
        from = gone > 0.5 ? past.to : past.from
        off = Math.sign(past.to - past.from) * (gone > 0.5 ? gone - 1 : gone)
      }
      leap.current = { from, to: turned.to, since: now, gone: off * Math.sign(turned.to - from) }
    }
  }

  /** The worlds that are drawn: yours, the one you came from, and the two beside, made ready once you have come to rest. */
  const [ready, setReady] = useState<number | null>(null)
  useEffect(() => {
    if (!visible || ready === turned.to) return
    const timer = window.setTimeout(() => startTransition(() => setReady(turned.to)), READY_MS)
    return () => window.clearTimeout(timer)
  }, [visible, turned, ready])
  const drawn = [...new Set([...(ready === null ? [] : [ready - 1, ready, ready + 1]), ...(ready === turned.to ? [] : [turned.before]), turned.to])]
    .filter(i => (count >= 2 || i === turned.to) && (round || (i >= 0 && i < count)))
    .sort((a, b) => a - b)
  const onParts = useCallback((i: number, parts: WorldParts | null) => {
    if (parts) worlds.current.set(i, parts)
    else worlds.current.delete(i)
  }, [])
  const drawnKey = drawn.join(' ')
  useLayoutEffect(() => drawSky(front.current), [drawnKey, drawSky])

  const lockedBy = step ? lessonToFinishFirst(lesson.site, step.id) : null
  // Before a locked lesson there is one to finish, and its key takes you there.
  const start = () => {
    if (lockedBy) standAt(lockedBy.number - 1)
    else if (step) onOpen(lesson, step.id)
  }

  const [asked, setAsked] = useState(query)
  // Words typed over another page are looked for as the Library comes back.
  if (asked !== query) {
    setAsked(query)
    if (query.trim() && !all) setAll(true)
  }
  const closeAll = () => {
    setAll(false)
    onQuery('')
  }

  const ground = useRef<GroundGrip | null>(null)
  const fly = (by: number) => goTo(courses[round ? mod(place + by, count) : place + by])
  const now = { index, lesson, all, start, fly, onQuery, onDetails, at, turnSky }
  const latest = useRef(now)
  latest.current = now
  const startNow = useCallback(() => latest.current.start(), [])
  const detailsNow = useCallback(() => latest.current.onDetails(latest.current.lesson), [])

  useEffect(() => {
    const node = stage.current
    if (!node) return
    let lastNotch = 0
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey) return
      event.preventDefault()
      const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY
      const notch = event.deltaMode !== 0 || (event.deltaX === 0 && Math.abs(event.deltaY) >= 100)
      if (notch && event.timeStamp - lastNotch < 90) return
      if (notch) lastNotch = event.timeStamp
      const over = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-sky]')?.dataset.sky : undefined
      const { at, turnSky } = latest.current
      if (over) turnSky(delta, notch, over === 'tiles' ? at.row.spacing : at.apart * 0.6)
      else ground.current?.wheel(delta, notch)
    }
    node.addEventListener('wheel', onWheel, { passive: false })
    return () => node.removeEventListener('wheel', onWheel)
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const node = stage.current
      const { index, lesson, all, start, fly, onQuery } = latest.current
      if (!node || all || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      if (typeof node.checkVisibility === 'function' && !node.checkVisibility()) return
      const target = event.target as HTMLElement
      // Keys belong to the Library only when nothing else, such as a sheet or the menu, holds the focus.
      if (target !== document.body && !node.contains(target)) return
      if (document.querySelector('[data-testid="lesson-cover"], [role="dialog"], [role="menu"]')) return
      const count = lesson.site.lessons.length
      const walk = (to: number) => {
        event.preventDefault()
        standAt(Math.min(count - 1, Math.max(0, to)))
      }
      switch (event.key) {
        case 'ArrowRight': return walk(index + 1)
        case 'ArrowLeft': return walk(index - 1)
        case 'Home': return walk(0)
        case 'End': return walk(count - 1)
        case 'ArrowDown':
        case 'PageDown':
          event.preventDefault()
          return fly(1)
        case 'ArrowUp':
        case 'PageUp':
          event.preventDefault()
          return fly(-1)
        case 'Enter':
          if (target.closest('button, a')) return
          event.preventDefault()
          return start()
        case ' ':
          if (target.closest('button, a')) return
          event.preventDefault()
          return start()
      }
      if (event.key.length === 1 && event.key !== ' ') {
        event.preventDefault()
        onQuery(event.key)
        setAll(true)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [standAt])

  return (
    <div
      ref={stage}
      className="sx-player sx-worlds"
      data-tight={at.tight || undefined}
      data-short={at.short || undefined}
      style={{ '--key': `${at.key}px` } as CSSProperties}
      data-testid="course-player"
    >
      {drawn.map(i => {
        const shown = courses[mod(i, count)]!
        const here = i === turned.to
        return (
          <World
            key={`${i} ${shown.course.id}`}
            place={i}
            onParts={onParts}
            lesson={shown}
            at={at}
            dark={dark}
            here={here}
            index={here ? index : lessonToStandAt(shown)}
            onIndex={standAt}
            onStart={startNow}
            ground={ground}
            onDetails={detailsNow}
          />
        )
      })}

      <div className="sx-worlds-air" data-sky="air" style={{ height: at.rim + at.keyDepth - at.key * 0.66 - 8 }} {...holdAir}>
        <span className="sx-worlds-side-sky" onClick={() => fly(-1)} />
        <span className="sx-worlds-side-sky" onClick={() => fly(1)} />
        <span className="sx-worlds-thing" style={{ width: at.object.width * 0.72, height: at.object.height * 0.8 }} onClick={start} data-testid="world-picture" />
      </div>

      <div className="sx-worlds-sky" data-sky="tiles" style={{ height: at.row.height }} {...holdTiles}>
        <nav className="sx-worlds-row" aria-label="Your Courses" style={{ top: at.row.y }}>
          {courses.map((item, i) => (
            <button
              key={item.course.id}
              ref={node => {
                if (node) tiles.current.set(i, node)
                else tiles.current.delete(i)
              }}
              type="button"
              className="sx-worlds-tile"
              style={{ width: at.row.tile, height: at.row.tile, margin: -at.row.tile / 2 }}
              data-here={i === place || undefined}
              data-new={(item.madeWithAi && !item.course.hasOpenedLesson) || undefined}
              aria-current={i === place || undefined}
              aria-label={item.course.name}
              data-testid={`world-${item.course.id}`}
              onClick={() => goTo(item)}
            >
              <CourseTile lesson={item} />
              {!at.tight && <span className="sx-worlds-tile-name">{item.course.name}</span>}
            </button>
          ))}
        </nav>
      </div>

      {!at.tight &&
        ([[-1, 'Previous Course', ChevronLeft], [1, 'Next Course', ChevronRight]] as const).map(([by, label, Arrow]) =>
          round || courses[place + by] ? (
            <button key={by} type="button" className="sx-worlds-arrow" data-by={by} style={{ top: at.rim - at.object.height * 0.5 }} aria-label={label} onClick={() => fly(by)}>
              <Arrow strokeWidth={2.6} aria-hidden="true" />
            </button>
          ) : null,
        )}

      <button type="button" className="sx-worlds-all" onClick={() => setAll(true)} data-testid="library-all-courses" aria-label="All Courses">
        <Search strokeWidth={2.3} aria-hidden="true" />
        <span>All Courses</span>
      </button>

      <WorldPanel lesson={lesson} index={index} lockedBy={lockedBy?.number ?? null} ground={ground} onStart={start} onDetails={detailsNow} onSeeCard={onSeeCard && (() => onSeeCard(lesson))} />

      <AllCourses
        open={all}
        groups={groups}
        hereId={lesson.course.id}
        query={query}
        onQuery={onQuery}
        onClose={closeAll}
        onPick={next => {
          closeAll()
          goTo(next)
        }}
        onFindMore={onFindMore}
      />
    </div>
  )
}
