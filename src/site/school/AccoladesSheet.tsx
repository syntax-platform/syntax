import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { ChevronLeft, ChevronRight, Lock } from 'lucide-react'
import { COURSE_HUE_LINE_COLORS } from '../components/courseColors'
import { finishedLessonCount, useSiteCourses, type SiteCourse } from '../courses'
import { useColorMode } from '../core/theme/colorMode'
import { logDebug } from '../core/log'
import { Sheet } from '../ui/sheet'
import { HoloCard } from '../v3/pixelCards/HoloCard'
import { PixelSceneCanvas } from '../v3/pixelCards/PixelSceneCanvas'
import { sceneIdForCourse, sceneMetaForCourse } from '../v3/pixelCards/courseSceneMap'
import type { SyntaxHue } from '../v3/pixelCards/palette'
import { getAllJoinedActiveClasses, useStudentState } from '../v3/studentStore'
import { allCourseIdsOfClass } from '../v3/demoData'
import { AccoladeGlyph } from '../v3/V3Icons'
import './accolades.css'

interface Row {
  id: string
  title: string
  courses: SiteCourse[]
}

const NO_SUBJECT = 'More Lessons'

function isEarned(course: SiteCourse): boolean {
  return course.lessons.length > 0 && finishedLessonCount(course) >= course.lessons.length
}

/**
 * Accolades: wide, calm collector gallery with zero card pouches and zero sparkles.
 * - Each subject or class is one single horizontal row.
 * - Acrylic glass arrows appear ONLY when a row actually overflows sideways.
 * - Every card keeps its lesson's own pixel art and flips cleanly to open.
 */
export function AccoladesSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { resolved } = useColorMode()
  const dark = resolved === 'dark'
  const { allKnown } = useSiteCourses()
  const student = useStudentState()

  const { rows, earnedCount, totalCount } = useMemo(() => {
    const byId = new Map(allKnown.map(course => [course.id, course]))
    const shown = new Set<string>()
    const list: Row[] = []

    if (student.mode === 'school') {
      for (const cls of getAllJoinedActiveClasses(student)) {
        const courses = allCourseIdsOfClass(cls)
          .map(id => byId.get(id))
          .filter((course): course is SiteCourse => course !== undefined)
        if (courses.length === 0) continue
        courses.forEach(course => shown.add(course.id))
        list.push({ id: `class-${cls.id}`, title: cls.name, courses })
      }
    }

    const byTopic = new Map<string, SiteCourse[]>()
    for (const course of allKnown) {
      if (shown.has(course.id)) continue
      const topic = course.subject?.trim() || NO_SUBJECT
      byTopic.set(topic, [...(byTopic.get(topic) ?? []), course])
    }
    for (const [topic, courses] of byTopic) {
      list.push({ id: `topic-${topic.toLowerCase().replace(/\s+/g, '-')}`, title: topic, courses })
    }

    let earned = 0
    for (const c of allKnown) {
      if (isEarned(c)) earned += 1
    }

    return { rows: list, earnedCount: earned, totalCount: allKnown.length }
  }, [allKnown, student])

  const progressPct = totalCount > 0 ? Math.round((earnedCount / totalCount) * 100) : 0

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Accolades"
      description="Finish a lesson to earn its collector card."
      width="gallery"
      testId="accolades-sheet"
    >
      {rows.length === 0 ? (
        <p className="sx-acc-empty" data-testid="accolades-empty">
          Your cards appear here once you add a lesson.
        </p>
      ) : (
        <div className="sx-acc-body">
          <div className="sx-acc-summary" data-testid="accolades-summary">
            <div className="sx-acc-summary-copy">
              <span className="sx-acc-summary-count">
                <AccoladeGlyph size={17} />
                <span>{earnedCount} of {totalCount} Earned</span>
              </span>
              <span className="sx-acc-summary-hint">Click any card to flip</span>
            </div>
            <div className="sx-acc-summary-bar" aria-hidden="true">
              <span className="sx-acc-summary-fill" style={{ width: `${progressPct}%` }} />
            </div>
          </div>

          <div className="sx-acc-rows">
            {rows.map(row => (
              <CardRow key={row.id} row={row} dark={dark} />
            ))}
          </div>
        </div>
      )}
    </Sheet>
  )
}

/** One horizontal row of collector cards; acrylic arrows appear ONLY when the row overflows. */
function CardRow({ row, dark }: { row: Row; dark: boolean }) {
  const trackRef = useRef<HTMLDivElement>(null)
  const [overflow, setOverflow] = useState({ hasOverflow: false, canLeft: false, canRight: false })

  const syncOverflow = useCallback(() => {
    const track = trackRef.current
    if (!track) return
    const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth)
    const hasOverflow = maxScroll > 4
    const canLeft = hasOverflow && track.scrollLeft > 4
    const canRight = hasOverflow && track.scrollLeft < maxScroll - 4
    setOverflow(prev =>
      prev.hasOverflow === hasOverflow && prev.canLeft === canLeft && prev.canRight === canRight
        ? prev
        : { hasOverflow, canLeft, canRight },
    )
  }, [])

  useEffect(() => {
    const track = trackRef.current
    if (!track) return
    syncOverflow()
    const raf = requestAnimationFrame(syncOverflow)
    track.addEventListener('scroll', syncOverflow, { passive: true })
    let ro: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(syncOverflow)
      ro.observe(track)
    }
    window.addEventListener('resize', syncOverflow)
    return () => {
      cancelAnimationFrame(raf)
      track.removeEventListener('scroll', syncOverflow)
      window.removeEventListener('resize', syncOverflow)
      ro?.disconnect()
    }
  }, [syncOverflow, row.courses.length])

  const scrollBy = (direction: 1 | -1) => {
    const track = trackRef.current
    if (!track) return
    track.scrollBy({ left: direction * Math.max(220, track.clientWidth * 0.72), behavior: 'smooth' })
  }

  const earnedInRow = row.courses.filter(isEarned).length

  return (
    <section className="sx-acc-row" aria-label={row.title} data-testid={`accolades-row-${row.id}`}>
      <div className="sx-acc-row-head">
        <div className="sx-acc-row-meta">
          <h3 className="sx-acc-row-title">{row.title}</h3>
          <span className="sx-acc-row-tally">
            {earnedInRow}/{row.courses.length}
          </span>
        </div>
      </div>

      <div
        className="sx-acc-track-wrap"
        data-can-left={overflow.canLeft ? 'true' : undefined}
        data-can-right={overflow.canRight ? 'true' : undefined}
      >
        {overflow.hasOverflow && (
          <div className="sx-acc-arrows-layer" data-testid={`accolades-arrows-${row.id}`}>
            <button
              type="button"
              className="sx-acc-glass-arrow is-left"
              data-visible={overflow.canLeft ? 'true' : undefined}
              aria-label={`Scroll ${row.title} left`}
              disabled={!overflow.canLeft}
              onClick={() => scrollBy(-1)}
            >
              <ChevronLeft size={18} strokeWidth={2.4} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="sx-acc-glass-arrow is-right"
              data-visible={overflow.canRight ? 'true' : undefined}
              aria-label={`Scroll ${row.title} right`}
              disabled={!overflow.canRight}
              onClick={() => scrollBy(1)}
            >
              <ChevronRight size={18} strokeWidth={2.4} aria-hidden="true" />
            </button>
          </div>
        )}

        <div ref={trackRef} className="sx-acc-track">
          {row.courses.map(course => (
            <AccoladeCard key={course.id} course={course} dark={dark} />
          ))}
        </div>
      </div>
    </section>
  )
}

/** A clean collector card showing its lesson's own pixel artwork, flipping over to open. */
function AccoladeCard({ course, dark }: { course: SiteCourse; dark: boolean }) {
  const [opened, setOpened] = useState(false)
  const earned = isEarned(course)
  const meta = useMemo(
    () => sceneMetaForCourse(course.id, { title: course.name, subject: course.subject, hue: course.cover.hue, unlocked: earned }),
    [course, earned],
  )
  const colour = COURSE_HUE_LINE_COLORS[course.cover.hue]

  const toggle = () => {
    setOpened(was => !was)
    logDebug('accolades', 'accolades.card_flipped', `${opened ? 'Closed' : 'Opened'} the card for "${course.name}".`, {
      courseId: course.id,
      earned,
    })
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      toggle()
    }
  }

  return (
    <div
      role="button"
      tabIndex={0}
      className="sx-acc-card"
      data-opened={opened || undefined}
      data-earned={earned || undefined}
      data-testid={`accolades-card-${course.id}`}
      aria-pressed={opened}
      aria-label={`${course.name}, ${earned ? 'Earned' : 'Not Earned Yet'}`}
      style={{ '--acc-l': colour.light, '--acc-d': colour.dark } as CSSProperties}
      onClick={toggle}
      onKeyDown={onKeyDown}
    >
      <div className="sx-acc-rotator">
        <div className="sx-acc-face is-closed" aria-hidden={opened}>
          <div className="sx-acc-frame">
            <div className="sx-acc-back-art">
              <PixelSceneCanvas
                scene={sceneIdForCourse(course.id)}
                hue={course.cover.hue as SyntaxHue}
                dark={dark}
                portrait={true}
                staticOnly={true}
              />
              {!earned && (
                <span className="sx-acc-back-lock" aria-hidden="true">
                  <Lock size={16} strokeWidth={2.4} />
                </span>
              )}
            </div>
            <div className="sx-acc-back-band">
              <span className="sx-acc-back-name">{course.name}</span>
              <span className="sx-acc-back-state">
                {earned ? 'Earned' : 'Finish to Earn'}
              </span>
            </div>
          </div>
        </div>
        <div className="sx-acc-face is-open" aria-hidden={!opened}>
          <HoloCard
            meta={meta}
            dark={dark}
            compact={true}
            forceUnlocked={true}
            staticOnly={!opened}
            paused={!opened}
            maxTilt={opened ? 8 : 0}
          />
          {!earned && (
            <span className="sx-acc-back-lock is-front" aria-hidden="true">
              <Lock size={16} strokeWidth={2.4} />
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
