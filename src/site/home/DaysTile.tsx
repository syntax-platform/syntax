import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { Island } from '../ui/island'
import './daysTile.css'

/*
 * Days in a row, remade from scratch (owner, 2026-12-08 ~21:40: the old
 * flame tile was "terrible", text-heavy and not interactive). Signed in and
 * demo only; signed out there is no days tile.
 *
 * The week is a string of seven beads on the Thick tab. Finished days are
 * filled and days in a row are threaded together. Little text: the count, a
 * short label, and one caption line that answers whatever is touched.
 *   - Touch, hover or focus a bead: it lifts and the caption names the day
 *     and how many lessons were finished on it.
 *   - Press the count: the beads hop one after another, left to right.
 *   - Today counted: when the tile first comes into view, the thread runs
 *     into today and today's bead fills with a ring that spreads out.
 *   - Today not counted yet: today's bead is an open dashed ring that
 *     breathes slowly, waiting.
 * Arrow keys move between the beads; Escape lets go of a held bead.
 */

const DAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const DAY_MS = 86_400_000

export interface DaysTileDay {
  /** UTC midnight of the local day. */
  utcMs: number
  /** Lessons finished that day. */
  count: number
}

export interface DaysTileProps {
  current: number
  best: number
  /** The last seven days, oldest first, today last. */
  week: readonly DaysTileDay[]
  todayUtcMs: number | null
}

function readReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function lessonsWord(n: number): string {
  return n === 1 ? 'lesson' : 'lessons'
}

export function DaysTile({ current, best, week, todayUtcMs }: DaysTileProps) {
  const days: DaysTileDay[] = Array.from({ length: 7 }, (_, i) => {
    const day = week[i]
    if (day) return day
    const utcMs = todayUtcMs === null ? NaN : todayUtcMs - (6 - i) * DAY_MS
    return { utcMs, count: 0 }
  })
  const todayDone = (days[6]?.count ?? 0) > 0

  const [hovered, setHovered] = useState<number | null>(null)
  const [focused, setFocused] = useState<number | null>(null)
  const [held, setHeld] = useState<number | null>(null)
  const [hopRun, setHopRun] = useState(0)
  // Today counted: hold the start pose from the first frame ('pending'), play
  // once the tile is seen ('run'), then rest ('idle').
  const [arrive, setArrive] = useState<'idle' | 'pending' | 'run'>(() =>
    todayDone && !readReducedMotion() ? 'pending' : 'idle',
  )
  const tileRef = useRef<HTMLDivElement>(null)
  const beadRefs = useRef<(HTMLButtonElement | null)[]>([])

  useEffect(() => {
    if (arrive !== 'pending') return
    const el = tileRef.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setArrive('run')
      return
    }
    const io = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setArrive('run')
        io.disconnect()
      }
    })
    io.observe(el)
    return () => io.disconnect()
  }, [arrive])

  useEffect(() => {
    if (arrive !== 'run') return
    const timer = window.setTimeout(() => setArrive('idle'), 1300)
    return () => window.clearTimeout(timer)
  }, [arrive])

  useEffect(() => {
    if (hopRun === 0) return
    const timer = window.setTimeout(() => setHopRun(0), 900)
    return () => window.clearTimeout(timer)
  }, [hopRun])

  const active = hovered ?? focused ?? held

  const weekday = (i: number): number | null => {
    const ms = days[i]?.utcMs
    return typeof ms === 'number' && Number.isFinite(ms) ? new Date(ms).getUTCDay() : null
  }
  const dayName = (i: number): string => {
    if (i === 6) return 'Today'
    if (i === 5) return 'Yesterday'
    const idx = weekday(i)
    return idx === null ? `Day ${i + 1}` : DAY_NAMES[idx]!
  }

  const caption = (() => {
    if (active !== null) {
      const n = days[active]?.count ?? 0
      return n > 0 ? `${dayName(active)}, ${n} ${lessonsWord(n)}` : `${dayName(active)}, none yet`
    }
    if (todayDone) return 'Today is counted'
    if (current > 0) return 'Finish a lesson to keep it going'
    return 'Finish a lesson to start one'
  })()

  const onBeadKey = (event: KeyboardEvent<HTMLButtonElement>, i: number) => {
    if (event.key === 'Escape') {
      setHeld(null)
      return
    }
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (step === 0) return
    event.preventDefault()
    const next = Math.max(0, Math.min(6, i + step))
    beadRefs.current[next]?.focus()
  }

  return (
    <Island
      className="sx-home-days"
      data-testid="home-days"
      data-today-done={todayDone || undefined}
      data-arrive={arrive === 'idle' ? undefined : arrive}
      data-hop={hopRun > 0 ? hopRun : undefined}
      aria-label={`${current} ${current === 1 ? 'day' : 'days'} in a row. Best ${best}.`}
    >
      <div className="sx-home-days-head">
        <button
          type="button"
          className="sx-home-days-count"
          data-testid="home-days-count"
          aria-label={`${current} ${current === 1 ? 'day' : 'days'} in a row`}
          onClick={() => setHopRun(n => n + 1)}
        >
          <span key={current} className="sx-home-days-num">
            {current}
          </span>
          <span className="sx-home-days-label">{current === 1 ? 'day in a row' : 'days in a row'}</span>
        </button>
        {best > 0 && (
          <span className="sx-home-days-best" data-testid="home-days-best">
            Best {best}
          </span>
        )}
      </div>

      <div className="sx-home-days-string" ref={tileRef} role="group" aria-label="Last 7 days">
        {days.map((day, i) => {
          const done = day.count > 0
          const isToday = i === 6
          const linkLeft = done && i > 0 && (days[i - 1]?.count ?? 0) > 0
          const idx = weekday(i)
          return (
            <button
              key={i}
              ref={node => {
                beadRefs.current[i] = node
              }}
              type="button"
              className="sx-home-days-bead"
              data-done={done || undefined}
              data-today={isToday || undefined}
              data-link-left={linkLeft || undefined}
              data-active={active === i || undefined}
              aria-pressed={held === i}
              aria-label={`${dayName(i)}: ${day.count} ${lessonsWord(day.count)}`}
              data-testid={`home-days-bead-${i}`}
              style={{ ['--i' as string]: i } as CSSProperties}
              onPointerEnter={event => {
                if (event.pointerType === 'mouse') setHovered(i)
              }}
              onPointerLeave={event => {
                if (event.pointerType === 'mouse') setHovered(prev => (prev === i ? null : prev))
              }}
              onFocus={() => setFocused(i)}
              onBlur={() => setFocused(prev => (prev === i ? null : prev))}
              onKeyDown={event => onBeadKey(event, i)}
              onClick={() => setHeld(prev => (prev === i ? null : i))}
            >
              <span className="sx-home-days-link" aria-hidden="true" />
              <span className="sx-home-days-dot" aria-hidden="true">
                <span className="sx-home-days-ripple" />
              </span>
              <span className="sx-home-days-letter" aria-hidden="true">
                {idx === null ? '' : DAY_LETTERS[idx]}
              </span>
            </button>
          )
        })}
      </div>

      <p className="sx-home-days-caption" data-testid="home-days-caption" aria-live="polite">
        {caption}
      </p>
    </Island>
  )
}

export function DaysTileSkeleton() {
  return (
    <Island className="sx-home-days sx-home-days-skeleton" aria-hidden="true">
      <div className="sx-home-days-head">
        <span className="sx-home-skeleton-bar sx-home-days-skel-count" />
      </div>
      <div className="sx-home-days-string">
        {[0, 1, 2, 3, 4, 5, 6].map(i => (
          <span key={i} className="sx-home-days-bead">
            <span className="sx-home-days-dot" />
          </span>
        ))}
      </div>
    </Island>
  )
}
