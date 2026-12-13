import { forwardRef, useRef, type CSSProperties, type PointerEvent } from 'react'
import { Check } from 'lucide-react'
import { getCourseState, HUE_HEX, type CourseItem } from './dataset'

export interface GatherCardProps {
  course: CourseItem
  /** True when gathered behind a class pocket (picture only, name hidden). */
  inPocket: boolean
  /** True when gathered inside the Hide Finished pile (picture only, name hidden). */
  inPile: boolean
  /** Second line ONLY in a class ("Tomorrow") or school library ordered by Name/Newest ("Math 9, Teacher A"). */
  secondLine?: string
  onOpen: (course: CourseItem) => void
}

/**
 * Album Card built to look-1.md Section 3:
 * - 204 wide desk (173 phone); picture is 0.8 * width high (163px desk / 138px phone), corner 18.
 * - 5px darker raised side under the picture; 1.5px crisp white inner rim (35%, rising to 55% when finished).
 * - Course object stands at 78% height, 9% from top, centered on radial-lit course ground.
 * - Name in --sx-ink (15px / 500, max 2 lines) 14px BELOW the picture; zero name on the colour!
 * - Progress bar (5px, 12px inset) ONLY once started.
 * - Finished: 26px white disc (12px from top-right) with 14px tick in the course's colour + soft-light
 *   gold/ice-blue/pink foil at 115 deg drifting over 9s and tracking the pointer on hover.
 * - Fine pointer tilt: max 4 deg (perspective 700), object shifts up to 10px X and 8px Y more than ground!
 */
export const GatherCard = forwardRef<HTMLDivElement, GatherCardProps>(function GatherCard(
  { course, inPocket, inPile, secondLine, onOpen },
  outerRef,
) {
  const pictureRef = useRef<HTMLDivElement>(null)
  const rafRef = useRef<number>(0)

  const state = getCourseState(course)
  const isFinished = state === 'finished'
  const showProgress = state === 'in-progress'
  const pct = course.lessons > 0 ? Math.round((course.finishedLessons / course.lessons) * 100) : 0
  const colorPair = HUE_HEX[course.hue] ?? HUE_HEX.blue

  const interactive = !inPocket && !inPile

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!interactive || e.pointerType !== 'mouse') return
    const el = pictureRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const nx = Math.max(-0.5, Math.min(0.5, (e.clientX - rect.left) / rect.width - 0.5))
    const ny = Math.max(-0.5, Math.min(0.5, (e.clientY - rect.top) / rect.height - 0.5))

    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    rafRef.current = requestAnimationFrame(() => {
      // Max 4 deg tilt toward pointer; object shifts up to 10px across and 8px down further than ground
      el.style.setProperty('--rx', `${(ny * 8).toFixed(2)}deg`)
      el.style.setProperty('--ry', `${(-nx * 8).toFixed(2)}deg`)
      el.style.setProperty('--ox', `${(nx * 20).toFixed(2)}px`)
      el.style.setProperty('--oy', `${(ny * 16).toFixed(2)}px`)
      el.style.setProperty('--fx', `${((nx + 0.5) * 100).toFixed(1)}%`)
      el.style.setProperty('--hover', '1')
    })
  }

  const handlePointerLeave = () => {
    const el = pictureRef.current
    if (!el) return
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    el.style.setProperty('--rx', '0deg')
    el.style.setProperty('--ry', '0deg')
    el.style.setProperty('--ox', '0px')
    el.style.setProperty('--oy', '0px')
    el.style.setProperty('--hover', '0')
  }

  return (
    <div
      ref={outerRef}
      className={`pg-card-wrap${inPocket ? ' is-in-pocket' : ''}${inPile ? ' is-in-pile' : ''}${isFinished ? ' is-finished' : ''}`}
      data-course-id={course.id}
      style={
        {
          ['--course-l' as string]: colorPair.light,
          ['--course-d' as string]: colorPair.dark,
        } as CSSProperties
      }
    >
      <div
        className="pg-card-btn"
        role={interactive ? 'button' : undefined}
        tabIndex={interactive ? 0 : -1}
        aria-label={
          interactive
            ? `${course.name}. ${isFinished ? 'Finished.' : showProgress ? `${course.finishedLessons} of ${course.lessons} lessons.` : 'Not started.'}`
            : undefined
        }
        onClick={() => {
          if (interactive) onOpen(course)
        }}
        onKeyDown={e => {
          if (!interactive) return
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onOpen(course)
          }
        }}
      >
        <div
          ref={pictureRef}
          className="pg-card-pic-shell"
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
        >
          <div className="pg-card-pic">
            <div className="pg-card-ground" aria-hidden="true" />

            <img
              src={course.objectImg}
              alt=""
              className="pg-card-obj"
              draggable={false}
              decoding="async"
            />

            {isFinished && <div className="pg-card-foil" aria-hidden="true" />}

            {/* Finished: 26px white disc, 12px from top-right, 14px tick in the course's colour */}
            {isFinished && interactive && (
              <span className="pg-card-done-disc" aria-hidden="true">
                <Check size={14} strokeWidth={3} />
              </span>
            )}

            {/* Progress bar: ONLY once started (and not finished), 5px high, 12px inset */}
            {showProgress && interactive && (
              <div className="pg-card-bar" aria-hidden="true">
                <span
                  className="pg-card-bar-fill"
                  style={{ transform: `scaleX(${Math.max(0.08, pct / 100)})` }}
                />
              </div>
            )}
          </div>
        </div>

        {/* Name in ink 14px below the picture (hidden while inside pocket or pile!) */}
        <div className="pg-card-caption">
          <span className="pg-card-title">{course.name}</span>
          {secondLine && <span className="pg-card-second">{secondLine}</span>}
        </div>
      </div>
    </div>
  )
})
