import { useId, useRef, useState } from 'react'
import { MoreHorizontal } from 'lucide-react'
import { CourseCover, type CourseCoverCourse } from '../components/CourseCover'
import { MenuItem, MenuPanel } from '../ui/menu'
import { CoursePicture, hasCoursePicture } from './pictures'
import { factsLine, progressLine, type CourseReading } from './courseReading'

export interface CourseAboutProps {
  courseId: string
  name: string
  description: string
  cover: CourseCoverCourse
  reading: CourseReading
  owned: boolean
  onPrimary: () => void
  /** Where the button goes when it opens a lesson, so it is a real link (a new tab works). */
  primaryHref: string | null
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
  onPrimary,
  primaryHref,
  onAgain,
  onBackToLibrary,
  onAddToLibrary,
  onRemove,
}: CourseAboutProps) {
  const [moreOpen, setMoreOpen] = useState(false)
  const moreRef = useRef<HTMLButtonElement>(null)
  const menuId = useId()
  const word = primaryWord(reading)
  const nextLesson = reading.next ? reading.lessons.find(item => item.id === reading.next?.lessonId) ?? null : null
  const showSteps = reading.lessons.length > 0 && reading.standing !== 'turned-off'

  return (
    <section className="sx-cp-about" aria-labelledby="course-title" data-testid="course-about">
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
        <button
          ref={moreRef}
          type="button"
          className="sx-cp-more"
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
      <div className="sx-cp-body">
        <h1 id="course-title" className="sx-cp-title" data-testid="course-title">
          {name}
        </h1>
        {description ? <p className="sx-cp-lead">{description}</p> : null}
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
          {nextLesson && reading.standing !== 'turned-off' ? (
            <h2 className="sx-cp-next-name" data-testid="course-next-name">
              {nextLesson.name}
            </h2>
          ) : null}
          {word && primaryHref ? (
            <a
              href={primaryHref}
              className="sx-cp-key"
              data-testid="course-primary-action"
              data-lead-word={word}
              aria-label={nextLesson ? `${word}, ${nextLesson.name}` : word}
              onClick={event => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                event.preventDefault()
                onPrimary()
              }}
            >
              <span>{word}</span>
            </a>
          ) : word ? (
            <button
              type="button"
              className="sx-cp-key"
              data-testid="course-primary-action"
              data-lead-word={word}
              onClick={onPrimary}
            >
              <span>{word}</span>
            </button>
          ) : null}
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
