import { useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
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
import './accolades.css'

interface Row {
  id: string
  title: string
  courses: SiteCourse[]
}

const NO_SUBJECT = 'More Courses'

/**
 * Accolades (owner, 12-13): the one home of the collector cards, opened from the Accolades button
 * in both modes. Cards sit in rows you scroll sideways: with a school, one row per class first, then
 * one row per topic for the rest; on your own, one row per topic. Every card starts closed, showing
 * its course's own picture, and opening it flips it over to show the full card. A card is earned by finishing its course.
 */
export function AccoladesSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { resolved } = useColorMode()
  const dark = resolved === 'dark'
  const { allKnown } = useSiteCourses()
  const student = useStudentState()

  const rows = useMemo<Row[]>(() => {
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
    return list
  }, [allKnown, student])

  return (
    <Sheet open={open} onClose={onClose} title="Accolades" description="Finish a course to earn its card." width="wide" testId="accolades-sheet">
      {rows.length === 0 ? (
        <p className="sx-acc-empty" data-testid="accolades-empty">
          Your cards appear here once you add a course.
        </p>
      ) : (
        <div className="sx-acc-rows">
          {rows.map(row => (
            <CardRow key={row.id} row={row} dark={dark} />
          ))}
        </div>
      )}
    </Sheet>
  )
}

/** One sideways row of cards, with arrows on a desk and a swipe on a phone. */
function CardRow({ row, dark }: { row: Row; dark: boolean }) {
  const trackRef = useRef<HTMLDivElement>(null)
  const scrollBy = (direction: 1 | -1) => {
    const track = trackRef.current
    if (!track) return
    track.scrollBy({ left: direction * track.clientWidth * 0.8, behavior: 'smooth' })
  }
  return (
    <section className="sx-acc-row" aria-label={row.title} data-testid={`accolades-row-${row.id}`}>
      <div className="sx-acc-row-head">
        <h3 className="sx-acc-row-title">{row.title}</h3>
        {row.courses.length > 2 && (
          <div className="sx-acc-row-arrows">
            <button type="button" className="sx-key-tool sx-acc-arrow" aria-label={`Back in ${row.title}`} onClick={() => scrollBy(-1)}>
              <span>
                <ChevronLeft size={16} strokeWidth={2.4} aria-hidden="true" />
              </span>
            </button>
            <button type="button" className="sx-key-tool sx-acc-arrow" aria-label={`More in ${row.title}`} onClick={() => scrollBy(1)}>
              <span>
                <ChevronRight size={16} strokeWidth={2.4} aria-hidden="true" />
              </span>
            </button>
          </div>
        )}
      </div>
      <div ref={trackRef} className="sx-acc-track">
        {row.courses.map(course => (
          <AccoladeCard key={course.id} course={course} dark={dark} />
        ))}
      </div>
    </section>
  )
}

/** A card that starts closed, showing its back, and flips over when opened. */
function AccoladeCard({ course, dark }: { course: SiteCourse; dark: boolean }) {
  const [opened, setOpened] = useState(false)
  const earned = course.lessons.length > 0 && finishedLessonCount(course) >= course.lessons.length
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
          {/* The course's own picture, so every card is its course's; an unearned one is dimmed with a lock. */}
          <div className="sx-acc-back-art">
            <PixelSceneCanvas scene={sceneIdForCourse(course.id)} hue={course.cover.hue as SyntaxHue} dark={dark} portrait={true} staticOnly={true} />
            {!earned && (
              <span className="sx-acc-back-lock" aria-hidden="true">
                <Lock size={18} strokeWidth={2.4} />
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
        <div className="sx-acc-face is-open" aria-hidden={!opened}>
          {/* An unearned card shows what it will be, dimmed, with its lock. */}
          <HoloCard meta={meta} dark={dark} compact={true} forceUnlocked={true} staticOnly={!opened} paused={!opened} maxTilt={opened ? 8 : 0} />
          {!earned && (
            <span className="sx-acc-back-lock is-front" aria-hidden="true">
              <Lock size={18} strokeWidth={2.4} />
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
