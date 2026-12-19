import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { ArrowLeft, ChevronLeft, ChevronRight, Lock, RotateCw } from 'lucide-react'
import { COURSE_HUE_LINE_COLORS } from '../components/courseColors'
import { logDebug } from '../core/log'
import type { SiteCourse } from '../courses'
import { Button } from '../ui/action'
import { Key } from '../ui/key'
import { sceneIdForCourse } from '../student/pixelCards/courseSceneMap'
import { HoloCard } from '../student/pixelCards/HoloCard'
import type { SyntaxHue } from '../student/pixelCards/palette'
import { PixelSceneCanvas } from '../student/pixelCards/PixelSceneCanvas'
import { isEarned, type AccoladePocket } from './accoladePockets'

/** A finger that moves this far sideways turns to the next card. */
const SWIPE_PX = 42

function earnedLabel(finishedAt: number | null): string {
  if (!finishedAt) return 'Earned'
  return `Earned ${new Date(finishedAt).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}`
}

/**
 * An open pocket: one card in the middle and its neighbours beside it. A card you have turns over.
 * One you do not have yet leads to its lessons. Arrow keys move, Enter turns or opens, Escape goes
 * back to the pockets.
 */
export function AccoladeCarousel({
  pocket,
  startId,
  dark,
  onBack,
  onOpenCourse,
}: {
  pocket: AccoladePocket
  /** The card to start on; otherwise the first, which is one you have when you have any. */
  startId: string | null
  dark: boolean
  onBack: () => void
  onOpenCourse: (course: SiteCourse) => void
}) {
  const { courses } = pocket
  const [index, setIndex] = useState(() => Math.max(0, courses.findIndex(course => course.id === startId)))
  const [flipped, setFlipped] = useState(false)
  const [rattle, setRattle] = useState(0)
  const action = useRef<HTMLButtonElement>(null)
  const swipe = useRef<{ x: number; y: number } | null>(null)
  const active = courses[index] ?? courses[0]!
  const earned = isEarned(active)

  const go = useCallback((to: number) => {
    setIndex(to)
    setFlipped(false)
  }, [])
  const step = useCallback((by: 1 | -1) => go((index + by + courses.length) % courses.length), [courses.length, go, index])

  const pressCard = useCallback(() => {
    if (!earned) {
      setRattle(n => n + 1)
      return
    }
    logDebug('accolades', 'accolades.card_flipped', `${flipped ? 'Returned' : 'Flipped'} the card for "${active.name}".`, { courseId: active.id })
    setFlipped(!flipped)
  }, [active, earned, flipped])

  // Opening a pocket takes the button that was pressed away, so the keyboard moves to this one's main button.
  useEffect(() => action.current?.focus({ preventScroll: true }), [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // Before the sheet hears it, so Escape closes the pocket and not the sheet.
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        onBack()
      } else if ((event.key === 'ArrowLeft' || event.key === 'ArrowRight') && courses.length > 1) {
        event.preventDefault()
        step(event.key === 'ArrowLeft' ? -1 : 1)
      } else if (event.key === 'Enter' && !(event.target instanceof Element && event.target.closest('button'))) {
        event.preventDefault()
        if (earned) pressCard()
        else onOpenCourse(active)
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [active, courses.length, earned, onBack, onOpenCourse, pressCard, step])

  const endSwipe = (event: PointerEvent<HTMLDivElement>) => {
    const from = swipe.current
    swipe.current = null
    if (!from || courses.length < 2) return
    const dx = event.clientX - from.x
    if (Math.abs(dx) >= SWIPE_PX && Math.abs(dx) > Math.abs(event.clientY - from.y) * 1.2) step(dx < 0 ? 1 : -1)
  }

  /** How far a card is from the middle, going round the end when there are enough to go round. */
  const placeOf = (at: number) => {
    const away = at - index
    if (courses.length <= 2) return away
    if (away > courses.length / 2) return away - courses.length
    if (away < -courses.length / 2) return away + courses.length
    return away
  }

  return (
    <div className="sx-acc-open" data-testid="accolades-carousel" data-pocket-id={pocket.id}>
      <div className="sx-acc-open-bar">
        <Button variant="quiet" className="sx-acc-back" data-testid="accolades-back" onClick={onBack}>
          <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
          All Cards
        </Button>
        {courses.length > 1 && (
          <span className="sx-acc-place" aria-live="polite" data-testid="accolades-carousel-pos">
            {index + 1} of {courses.length}
          </span>
        )}
      </div>

      <div
        className="sx-acc-stage"
        onPointerDown={event => {
          swipe.current = { x: event.clientX, y: event.clientY }
        }}
        onPointerUp={endSwipe}
        onPointerCancel={() => {
          swipe.current = null
        }}
      >
        {courses.map((course, at) => {
          const place = placeOf(at)
          if (Math.abs(place) > 1) return null
          const middle = place === 0
          return (
            <div
              key={course.id}
              className="sx-acc-slot"
              data-place={middle ? 'middle' : place < 0 ? 'left' : 'right'}
              data-testid={`accolades-${middle ? 'active' : 'side'}-card-${course.id}`}
              data-earned={isEarned(course) || undefined}
              data-flipped={(middle && flipped) || undefined}
              onClick={middle ? pressCard : () => go(at)}
            >
              <AccoladeCard
                course={course}
                pocket={pocket}
                dark={dark}
                middle={middle}
                flipped={middle && flipped}
                rattle={middle ? rattle : 0}
              />
            </div>
          )
        })}
        {courses.length > 3 && (
          <>
            <button type="button" className="sx-acc-arrow is-left" aria-label="Previous Card" data-testid="accolades-prev" onClick={() => step(-1)}>
              <ChevronLeft size={20} strokeWidth={2.4} aria-hidden="true" />
            </button>
            <button type="button" className="sx-acc-arrow is-right" aria-label="Next Card" data-testid="accolades-next" onClick={() => step(1)}>
              <ChevronRight size={20} strokeWidth={2.4} aria-hidden="true" />
            </button>
          </>
        )}
      </div>

      {earned ? (
        <Key ref={action} size="small" width="words" tone="quiet" data-testid="accolades-flip-btn" onClick={pressCard}>
          <RotateCw size={16} strokeWidth={2.2} aria-hidden="true" />
          {flipped ? 'Show Front' : 'Flip Card'}
        </Key>
      ) : (
        <Key ref={action} size="small" width="words" data-testid="accolades-open-lesson" onClick={() => onOpenCourse(active)}>
          Open Lessons
        </Key>
      )}
    </div>
  )
}

function AccoladeCard({
  course,
  pocket,
  dark,
  middle,
  flipped,
  rattle,
}: {
  course: SiteCourse
  pocket: AccoladePocket
  dark: boolean
  middle: boolean
  flipped: boolean
  rattle: number
}) {
  const className = pocket.kind === 'class' || pocket.kind === 'past' ? pocket.title : null
  if (!isEarned(course)) return <LockedCard key={rattle} course={course} dark={dark} rattling={rattle > 0} />
  return (
    <HoloCard
      scene={sceneIdForCourse(course.id)}
      title={course.name}
      subject={course.subject ?? 'General'}
      facts={course.doc.facts ?? []}
      earnedDate={earnedLabel(course.progress.finishedAt)}
      classLabel={className}
      teacher={pocket.teacher ? { name: pocket.teacher.name, avatar: pocket.teacher.avatar } : null}
      official={
        pocket.officialSchool
          ? { kind: 'school', schoolName: pocket.officialSchool.name, schoolMark: pocket.officialSchool.mark }
          : course.isSample
      }
      foil={false}
      unlocked={true}
      hue={course.cover.hue as SyntaxHue}
      dark={dark}
      hero={middle}
      compact={!middle}
      flipped={flipped}
      staticOnly={!middle}
      paused={!middle}
      maxTilt={middle ? 10 : 0}
    />
  )
}

/** A card not earned yet: the course's own picture, dimmed, behind a lock. Pressing it rattles the lock. */
function LockedCard({ course, dark, rattling }: { course: SiteCourse; dark: boolean; rattling: boolean }) {
  return (
    <div
      className="sx-acc-locked-card"
      data-rattling={rattling || undefined}
      data-testid={`accolades-locked-card-${course.id}`}
      style={{ '--lck-l': COURSE_HUE_LINE_COLORS[course.cover.hue].light } as CSSProperties}
    >
      <span className="sx-acc-locked-title">{course.name}</span>
      <div className="sx-acc-locked-window">
        <PixelSceneCanvas
          scene={sceneIdForCourse(course.id)}
          hue={course.cover.hue as SyntaxHue}
          dark={dark}
          portrait={false}
          staticOnly={true}
        />
        <span className="sx-acc-locked-badge">
          <Lock size={24} strokeWidth={2.2} aria-hidden="true" />
        </span>
      </div>
      <span className="sx-acc-locked-foot">Finish It to Earn This Card</span>
    </div>
  )
}
