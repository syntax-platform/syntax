import { useId, useRef, useState } from 'react'
import { MoreHorizontal } from 'lucide-react'
import { CourseCover, type CourseCoverCourse } from '../components/CourseCover'
import { MenuItem, MenuPanel } from '../ui/menu'
import { CoursePicture, hasCoursePicture } from './pictures'
import { factsLine, progressLine, type CourseReading } from './courseReading'
import { PrimaryKey, type PrimaryAction } from './lessonParts'

/**
 * How the panel stands on the page. `panel`: the tall card beside the lessons (Map, Board), folded
 * into a short head on a phone. `head`: across the page, picture beside the words (Shelf).
 * `short-head`: a short row, picture, name, facts and progress, no description (Next Lesson).
 */
export type AboutLook = 'panel' | 'head' | 'short-head'

export interface CourseAboutProps {
  courseId: string
  name: string
  description: string
  cover: CourseCoverCourse
  reading: CourseReading
  owned: boolean
  look: AboutLook
  /** The page's one button when this layout keeps it in the panel; null when it is elsewhere. */
  primary: PrimaryAction | null
  onAgain: () => void
  onBackToLibrary: () => void
  onAddToLibrary: () => void
  onRemove: () => void
}

/** The word on the panel's one button, per standing (plan 3.1). Null means no button. */
export function primaryWord(reading: CourseReading): string | null {
  switch (reading.standing) {
    case 'not-added':
    case 'not-started':
    case 'part-way':
      return reading.next?.word ?? null
    case 'finished':
      return 'See Your Card'
    case 'turned-off':
      return 'Turn On'
    case 'no-lessons':
      return null
  }
}

/** The panel: the course's picture, its name, what it is, how far you are, and one button. */
export function CourseAbout({
  courseId,
  name,
  description,
  cover,
  reading,
  owned,
  look,
  primary,
  onAgain,
  onBackToLibrary,
  onAddToLibrary,
  onRemove,
}: CourseAboutProps) {
  const [moreOpen, setMoreOpen] = useState(false)
  const moreRef = useRef<HTMLButtonElement>(null)
  const menuId = useId()
  const nextLesson = reading.next ? reading.lessons.find(item => item.id === reading.next?.lessonId) ?? null : null
  const showSteps = reading.lessons.length > 0 && reading.standing !== 'turned-off'

  return (
    <section className={`sx-cp-about is-${look}`} aria-labelledby="course-title" data-testid="course-about" data-look={look}>
      <div className="sx-cp-cover">
        {hasCoursePicture(courseId) ? (
          <div className="sx-cp-cover-render" aria-hidden="true">
            <CoursePicture courseId={courseId} />
          </div>
        ) : (
          <div className="sx-cp-cover-art" aria-hidden="true">
            <CourseCover course={cover} size="lead" showBadgeSlot={false} showProgressLine={false} />
          </div>
        )}
        {/* The menu hangs from the dots, so both sit in one small box of their own. */}
        <div className="sx-cp-more-spot">
          <button
            ref={moreRef}
            type="button"
            className="sx-icon-btn sx-cp-more"
            aria-label="More"
            aria-haspopup="menu"
            aria-expanded={moreOpen}
            aria-controls={moreOpen ? menuId : undefined}
            data-testid="course-more"
            onClick={() => setMoreOpen(open => !open)}
          >
            <MoreHorizontal size={20} strokeWidth={2} aria-hidden="true" />
          </button>
          <MenuPanel
            open={moreOpen}
            onClose={restoreFocus => {
              setMoreOpen(false)
              if (restoreFocus) requestAnimationFrame(() => moreRef.current?.focus())
            }}
            id={menuId}
            ariaLabel={`${name} menu`}
            align="end"
            anchorRef={moreRef}
            testId="course-more-menu"
          >
            {owned ? (
              <MenuItem
                onSelect={() => {
                  setMoreOpen(false)
                  onRemove()
                }}
                testId="course-remove-from-library"
              >
                Remove from Library
              </MenuItem>
            ) : (
              <MenuItem
                onSelect={() => {
                  setMoreOpen(false)
                  onAddToLibrary()
                }}
                testId="course-add-to-library"
              >
                Add to Library
              </MenuItem>
            )}
          </MenuPanel>
        </div>
      </div>
      <div className="sx-cp-body">
        <h1 id="course-title" className="sx-cp-title" data-testid="course-title">
          {name}
        </h1>
        {description && look !== 'short-head' ? <p className="sx-cp-lead">{description}</p> : null}
        <p className="sx-cp-facts" data-testid="course-subject-author">
          {factsLine(reading)}
        </p>
        <div className="sx-cp-next">
          {showSteps && (
            <div className="sx-cp-steps" aria-hidden="true">
              {reading.lessons.map(lesson => (
                <i
                  key={lesson.id}
                  style={{ '--p': `${lesson.pages > 0 ? Math.round((lesson.pagesDone / lesson.pages) * 100) : 0}%` } as React.CSSProperties}
                />
              ))}
            </div>
          )}
          <p className="sx-cp-count" data-testid="course-progress-line">
            {progressLine(reading)}
          </p>
          {primary && nextLesson && reading.standing !== 'turned-off' ? (
            <h2 className="sx-cp-next-name" data-testid="course-next-name">
              {nextLesson.name}
            </h2>
          ) : null}
          {primary ? <PrimaryKey primary={primary} /> : null}
          {reading.standing === 'finished' ? (
            <button type="button" className="sx-cp-quiet" data-testid="course-again" onClick={onAgain}>
              Go Through It Again
            </button>
          ) : null}
          {reading.standing === 'no-lessons' ? (
            <button type="button" className="sx-cp-quiet" data-testid="course-empty-back" onClick={onBackToLibrary}>
              Back to Library
            </button>
          ) : null}
        </div>
      </div>
    </section>
  )
}
