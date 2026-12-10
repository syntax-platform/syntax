import { forwardRef, type CSSProperties } from 'react'
import { ArrowRight } from 'lucide-react'
import { CourseCover, type CourseCoverCourse } from '../components/CourseCover'

/**
 * What a planet's card shows (owner, 2026-12-09 19:10: "the pop-up that
 * happens, extremely high quality"): the subject, how much of it is done,
 * the course to carry on with (its art and progress) and one clear action.
 */
export interface PlanetCardData {
  categoryId: string
  /** Subject name, e.g. "Math". */
  name: string
  /** Lessons finished in this subject. */
  lessons: number
  /** Courses in this subject with at least one lesson finished. */
  courseCount: number
  /** The course to carry on with: the last opened, else the furthest along that is not finished. */
  lead: {
    id: string
    name: string
    done: number
    total: number
    cover: CourseCoverCourse
    /** Where the action goes. */
    path: string
  } | null
}

/** The action's words for a course: start, carry on, or look back over it. */
export function planetCardAction(lead: PlanetCardData['lead']): string {
  if (!lead) return 'Open Library'
  if (lead.total > 0 && lead.done >= lead.total) return 'Review Course'
  if (lead.done === 0) return 'Start Course'
  return 'Continue'
}

export interface ProfilePlanetCardProps {
  data: PlanetCardData | null
  open: boolean
  /** Subject colour (the planet's), for the progress fill and the dot. */
  color: string
  onOpen: (data: PlanetCardData) => void
  onPointerEnter: () => void
  onPointerLeave: () => void
}

/**
 * The card itself. It stays mounted, so it can fade and scale out from the
 * planet as smoothly as it came in; ProfileOrbitStage places the outer box
 * beside the planet every frame (above it, or below near the top edge,
 * kept inside the hero's width) and sets the caret under the planet.
 */
export const ProfilePlanetCard = forwardRef<HTMLDivElement, ProfilePlanetCardProps>(function ProfilePlanetCard(
  { data, open, color, onOpen, onPointerEnter, onPointerLeave },
  ref,
) {
  const lead = data?.lead ?? null
  const pct = lead && lead.total > 0 ? Math.round((lead.done / lead.total) * 100) : 0
  const lessonWord = data?.lessons === 1 ? 'lesson' : 'lessons'
  const courseWord = data?.courseCount === 1 ? 'course' : 'courses'
  return (
    <div
      ref={ref}
      className="sx-orbit-card-pos"
      data-open={open ? 'true' : 'false'}
      data-testid="profile-planet-card"
      data-category-id={data?.categoryId ?? ''}
      aria-hidden={open ? undefined : 'true'}
    >
      <div
        className="sx-orbit-card"
        role="dialog"
        aria-label={data ? `${data.name}: ${data.lessons} ${lessonWord}` : undefined}
        style={{ '--sx-orbit-card-color': color } as CSSProperties}
        onPointerEnter={event => {
          if (event.pointerType === 'mouse') onPointerEnter()
        }}
        onPointerLeave={event => {
          if (event.pointerType === 'mouse') onPointerLeave()
        }}
      >
        {data && (
          <>
            <div className="sx-orbit-card-head">
              <span className="sx-orbit-card-dot" aria-hidden="true" />
              <span className="sx-orbit-card-title" data-testid="profile-planet-card-title">
                {data.name}
              </span>
              <span className="sx-orbit-card-count">
                {data.lessons} {lessonWord}
              </span>
            </div>
            {lead ? (
              <div className="sx-orbit-card-course">
                <div className="sx-orbit-card-cover" aria-hidden="true">
                  <CourseCover course={lead.cover} showBadgeSlot={false} showProgressLine={false} />
                </div>
                <div className="sx-orbit-card-course-text">
                  <span className="sx-orbit-card-course-name">{lead.name}</span>
                  <span className="sx-orbit-card-meta">
                    {lead.done} of {lead.total} {lead.total === 1 ? 'lesson' : 'lessons'}
                  </span>
                  <span
                    className="sx-orbit-card-bar"
                    role="progressbar"
                    aria-label={`${lead.name} progress`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={pct}
                  >
                    <span className="sx-orbit-card-bar-fill" style={{ width: `${pct}%` }} />
                  </span>
                </div>
              </div>
            ) : null}
            <div className="sx-orbit-card-foot">
              <span className="sx-orbit-card-meta">
                {data.courseCount} {courseWord}
              </span>
              <button
                type="button"
                className="sx-orbit-card-action"
                data-testid="profile-planet-card-action"
                tabIndex={open ? 0 : -1}
                onClick={() => onOpen(data)}
              >
                <span>{planetCardAction(lead)}</span>
                <ArrowRight size={14} strokeWidth={2.2} aria-hidden="true" />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
})
