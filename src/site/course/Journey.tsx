import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { Sema } from '../sema/Sema'
import { lessonLine, type CourseStanding, type LessonReading } from './courseReading'
import { CourseCardFront, LessonPicture, hasCoursePicture, hasLessonPicture } from './pictures'

/**
 * The journey: a gentle wave of raised lesson tiles beside one column of names.
 * Everything is placed by rule, so scripts/verify-in-course.mjs can measure it:
 * - tile i sits at x = middle + A * sin(i * pi / 2) inside a fixed tile zone; the course card is tile n;
 * - every row has the same height (the tallest row's), so the vertical step is even;
 * - every name starts at one left edge and is centred on its tile; names are never cut off.
 */

/** Sideways place of tile i, from -1 to 1. The swing itself (--jr-amp) is set per screen size in coursePage.css. */
export function sway(index: number): number {
  return Math.round(Math.sin((index * Math.PI) / 2))
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
}

/** Where the journey last stood for a course, so the move to the next tile plays once after a lesson. */
const SEEN_KEY = 'syntax.course.journey.seen.v1'
function readSeen(courseId: string): number | null {
  try {
    const raw = sessionStorage.getItem(SEEN_KEY)
    const value = raw ? (JSON.parse(raw) as Record<string, unknown>)[courseId] : null
    return typeof value === 'number' ? value : null
  } catch {
    return null
  }
}
function writeSeen(courseId: string, at: number): void {
  try {
    const raw = sessionStorage.getItem(SEEN_KEY)
    const map = raw ? (JSON.parse(raw) as Record<string, unknown>) : {}
    map[courseId] = at
    sessionStorage.setItem(SEEN_KEY, JSON.stringify(map))
  } catch {
    // A blocked store only means the move is not played.
  }
}

const Tick = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="sx-jr-tick">
    <path d="M5.5 12.5l4.2 4.2L18.5 7.8" />
  </svg>
)

/** Sema's height on the current tile: 60 on a desk, 50 on a phone, 46 under 360 (3.2). */
function semaFor(width: number): { sema: number } {
  return { sema: width < 360 ? 46 : width < 992 ? 50 : 60 }
}
function useSemaSize(): { sema: number } {
  const [width, setWidth] = useState(() => (typeof window === 'undefined' ? 1440 : window.innerWidth))
  useEffect(() => {
    const onResize = () => setWidth(window.innerWidth)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  return semaFor(width)
}

export interface JourneyProps {
  courseId: string
  lessons: readonly LessonReading[]
  standing: CourseStanding
  /** Where each lesson opens. */
  hrefOf: (lessonId: string) => string
  onOpen: (lessonId: string) => void
  onCard: () => void
  /** Bring the current tile into view on a phone, once, after the page is drawn. */
  centreCurrent: boolean
  showSema: boolean
}

export function Journey({ courseId, lessons, standing, hrefOf, onOpen, onCard, centreCurrent, showSema }: JourneyProps) {
  const listRef = useRef<HTMLOListElement>(null)
  const semaRef = useRef<HTMLSpanElement>(null)
  const count = lessons.length
  const size = useSemaSize()
  const allDone = count > 0 && lessons.every(item => item.standing === 'finished')
  const nowIndex = allDone ? count : lessons.findIndex(item => item.standing === 'current')

  // The move after a finished lesson: Sema hops from the tile she stood on to the new one.
  const [moveFrom] = useState(() => {
    const seen = readSeen(courseId)
    return seen !== null && seen >= 0 && nowIndex > seen && !prefersReducedMotion() ? seen : null
  })
  useEffect(() => {
    if (nowIndex >= 0) writeSeen(courseId, nowIndex)
  }, [courseId, nowIndex])

  useLayoutEffect(() => {
    const list = listRef.current
    const sema = semaRef.current
    if (moveFrom === null || !list || !sema || typeof sema.animate !== 'function') return
    const tiles = list.querySelectorAll<HTMLElement>('[data-tile]')
    const from = tiles[moveFrom]?.getBoundingClientRect()
    const to = tiles[nowIndex]?.getBoundingClientRect()
    if (!from || !to) return
    const dx = from.left - to.left
    const dy = from.top - to.top
    // The tick lands first (300 ms), then one 500 ms arc, and the face dips 4 px under her.
    const face = tiles[nowIndex]?.querySelector<HTMLElement>('.sx-jr-face')
    face?.animate(
      [{ transform: 'translateY(0)' }, { transform: 'translateY(4px)', offset: 0.5 }, { transform: 'translateY(0)' }],
      { duration: 220, delay: 800, easing: 'ease-out' },
    )
    tiles[moveFrom]?.querySelector('.sx-jr-badge')?.animate(
      [{ transform: 'scale(0)', opacity: 0 }, { transform: 'scale(1.2)', opacity: 1, offset: 0.7 }, { transform: 'scale(1)', opacity: 1 }],
      { duration: 300, easing: 'cubic-bezier(.2,1.4,.4,1)', fill: 'backwards' },
    )
    tiles[nowIndex]?.querySelector('.sx-jr-halo')?.animate([{ opacity: 0 }, { opacity: 0, offset: 0.8 }, { opacity: 1 }], {
      duration: 1000,
      fill: 'backwards',
    })
    sema.animate(
      [
        { transform: `translate(${dx}px, ${dy}px)` },
        { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 48}px)`, easing: 'ease-in' },
        { transform: 'translate(0, 0)' },
      ],
      { duration: 500, delay: 300, easing: 'ease-out', fill: 'backwards' },
    )
  }, [moveFrom, nowIndex])

  // Phone: the current tile in the middle of the room above the tab bar, once.
  const centred = useRef(false)
  useEffect(() => {
    if (!centreCurrent || centred.current || nowIndex < 0 || window.innerWidth >= 992) return
    const tile = listRef.current?.querySelectorAll<HTMLElement>('[data-tile]')[nowIndex]
    if (!tile) return
    centred.current = true
    const bar = document.querySelector('.sx-phone-bottom-bar')
    const room = bar ? bar.getBoundingClientRect().top : window.innerHeight
    const box = tile.getBoundingClientRect()
    const target = Math.round(window.scrollY + box.top + box.height / 2 - room / 2)
    if (target > window.scrollY) window.scrollTo({ top: target, behavior: 'instant' as ScrollBehavior })
  }, [centreCurrent, nowIndex])

  const onKeyDown = (event: KeyboardEvent<HTMLOListElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    const links = [...event.currentTarget.querySelectorAll<HTMLElement>('[data-stop]:not([disabled])')]
    const at = links.indexOf(document.activeElement as HTMLElement)
    if (at < 0) return
    const next = links[at + (event.key === 'ArrowDown' ? 1 : -1)]
    if (!next) return
    event.preventDefault()
    next.focus()
  }

  const place = (index: number) => ({ '--jr-sway': sway(index) }) as CSSProperties
  const sema = (size: number) => (
    <span ref={semaRef} className="sx-jr-sema" aria-hidden="true">
      <Sema size={size} state="idle" interactive={false} followCursor={false} decorative />
    </span>
  )

  return (
    <ol ref={listRef} className="sx-jr" aria-label="Lessons" data-testid="course-journey" onKeyDown={onKeyDown}>
      {lessons.map((lesson, index) => {
        const now = index === nowIndex
        const line = lessonLine(lesson)
        const warm = now || lesson.standing === 'finished'
        return (
          <li key={lesson.id} className={`sx-jr-row${now ? ' is-now' : ''}`}>
            <a
              href={hrefOf(lesson.id)}
              className={`sx-jr-link is-${lesson.standing}${now ? ' is-now' : ''}${warm ? ' is-warm' : ''}`}
              aria-label={`Lesson ${lesson.number}, ${lesson.name}, ${line.toLowerCase()}`}
              aria-current={now ? 'step' : undefined}
              data-stop={lesson.id}
              data-testid={`course-lesson-${lesson.id}`}
              data-standing={lesson.standing}
              onClick={event => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                event.preventDefault()
                onOpen(lesson.id)
              }}
            >
              <span className="sx-jr-zone" aria-hidden="true">
                <span className="sx-jr-plate" data-tile={index} style={place(index)}>
                  {now && <span className="sx-jr-halo" />}
                  <span className="sx-jr-face">
                    {hasLessonPicture(lesson.id) ? (
                      <LessonPicture lessonId={lesson.id} />
                    ) : (
                      <span className="sx-jr-number">{lesson.number}</span>
                    )}
                  </span>
                  {lesson.standing === 'finished' && (
                    <span className="sx-jr-badge">
                      <Tick />
                    </span>
                  )}
                  {now && showSema && sema(size.sema)}
                </span>
              </span>
              <span className="sx-jr-words">
                <span className="sx-jr-eyebrow">Lesson {lesson.number}</span>
                <strong className="sx-jr-name">{lesson.name}</strong>
                {now && lesson.pages > 0 && (
                  <span className="sx-jr-pages" aria-hidden="true">
                    {Array.from({ length: lesson.pages }, (_, page) => (
                      <i key={page} className={page < lesson.pagesDone ? 'is-done' : undefined} />
                    ))}
                  </span>
                )}
                <span className="sx-jr-state">
                  {lesson.standing === 'finished' && <Tick />}
                  {line}
                </span>
              </span>
            </a>
          </li>
        )
      })}
      <li className="sx-jr-row is-prize">
        <button
          type="button"
          className={`sx-jr-link sx-jr-prize${allDone ? ' is-earned' : ''}`}
          data-stop="card"
          data-testid="course-journey-card"
          aria-label={allDone ? 'Your Course Card, earned. Press to turn it over' : `Your Course Card, finish all ${count} lessons to earn it`}
          aria-disabled={!allDone}
          onClick={() => {
            if (allDone) onCard()
          }}
        >
          <span className="sx-jr-zone" aria-hidden="true">
            <span className="sx-jr-plate" data-tile={count} style={place(count)}>
              <span className="sx-jr-card">
                {allDone && hasCoursePicture(courseId) ? (
                  <CourseCardFront courseId={courseId} />
                ) : allDone ? (
                  <span className="sx-jr-card-front">
                    <Tick />
                  </span>
                ) : (
                  <span className="sx-jr-card-back">
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <rect x="5" y="11" width="14" height="10" rx="3" />
                      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
                    </svg>
                  </span>
                )}
              </span>
              {allDone && showSema && nowIndex === count && sema(size.sema)}
            </span>
          </span>
          <span className="sx-jr-words">
            <span className="sx-jr-eyebrow">At the End</span>
            <strong className="sx-jr-name">Your Course Card</strong>
            <span className="sx-jr-state">
              {allDone ? 'Earned. Press to turn it over' : `Finish all ${count} ${count === 1 ? 'lesson' : 'lessons'} to earn it`}
            </span>
          </span>
        </button>
      </li>
    </ol>
  )
}
