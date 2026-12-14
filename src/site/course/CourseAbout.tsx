import { useId, useRef, useState, type CSSProperties } from 'react'
import {
  ArrowLeft,
  BookmarkPlus,
  Compass,
  Eye,
  EyeOff,
  MoreHorizontal,
  RotateCcw,
  Trash2,
} from 'lucide-react'
import { CourseCover, type CourseCoverCourse } from '../components/CourseCover'
import { dipKey, Key } from '../ui/key'
import { MenuItem, MenuPanel, MenuSeparator } from '../ui/menu'
import { coursePatternUrl } from './coursePattern'
import { CourseObject, CoursePicture, hasCourseObject, hasCoursePicture } from './pictures'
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
  enabled: boolean
  canToggleEnabled?: boolean
  look: AboutLook
  /** The page's one button when this layout keeps it in the panel; null when it is elsewhere. */
  primary: PrimaryAction | null
  onJumpToCurrent: () => void
  onAgain: () => void
  onBackToLibrary: () => void
  onAddToLibrary: () => void
  onToggleEnabled: (next: boolean) => void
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

/** The panel: the course's picture, its name, what it is, how far you are, and its 3D tools. */
export function CourseAbout({
  courseId,
  name,
  description,
  cover,
  reading,
  owned,
  enabled,
  canToggleEnabled = false,
  look,
  primary,
  onJumpToCurrent,
  onAgain,
  onBackToLibrary,
  onAddToLibrary,
  onToggleEnabled,
  onRemove,
}: CourseAboutProps) {
  const [moreOpen, setMoreOpen] = useState(false)
  const moreRef = useRef<HTMLButtonElement>(null)
  const menuId = useId()
  const nextLesson = reading.next ? reading.lessons.find(item => item.id === reading.next?.lessonId) ?? null : null
  const showSteps = reading.lessons.length > 0 && reading.standing !== 'turned-off'
  const hasObj = hasCourseObject(courseId)
  const pattern = coursePatternUrl(courseId)
  const canJump = showSteps && reading.standing !== 'finished' && Boolean(nextLesson)

  return (
    <section
      className={`sx-cp-about is-${look}${hasObj ? ' has-object' : ''}`}
      aria-labelledby="course-title"
      data-testid="course-about"
      data-look={look}
    >
      <div className="sx-cp-cover">
        {hasObj ? (
          <div className="sx-cp-cover-stage" aria-hidden="true">
            <span
              className="sx-cp-cover-ground"
              style={pattern ? ({ '--pattern': pattern } as CSSProperties) : undefined}
            />
            <CourseObject courseId={courseId} className="sx-cp-cover-object" />
          </div>
        ) : hasCoursePicture(courseId) ? (
          <div className="sx-cp-cover-render" aria-hidden="true">
            <CoursePicture courseId={courseId} />
          </div>
        ) : (
          <div className="sx-cp-cover-art" aria-hidden="true">
            <CourseCover course={cover} size="lead" showBadgeSlot={false} showProgressLine={false} />
          </div>
        )}

        {/* The menu hangs from the raised 3D dots key, so both sit in one small box of their own. */}
        <div className="sx-cp-more-spot">
          <button
            ref={moreRef}
            type="button"
            className="sx-key-tool sx-cp-more"
            aria-label="More"
            aria-haspopup="menu"
            aria-expanded={moreOpen}
            aria-controls={moreOpen ? menuId : undefined}
            data-testid="course-more"
            onKeyDown={event => {
              if (event.key === 'Enter' && !event.repeat) dipKey(event.currentTarget)
            }}
            onClick={() => setMoreOpen(open => !open)}
          >
            <span>
              <MoreHorizontal size={20} strokeWidth={2.2} aria-hidden="true" />
            </span>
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
            className="sx-cp-more-menu"
            testId="course-more-menu"
          >
            {canJump && (
              <MenuItem
                icon={<Compass size={16} strokeWidth={2} />}
                onSelect={() => {
                  setMoreOpen(false)
                  onJumpToCurrent()
                }}
                testId="course-menu-jump-current"
              >
                Jump to Current Lesson
              </MenuItem>
            )}
            {reading.standing === 'finished' && (
              <MenuItem
                icon={<RotateCcw size={16} strokeWidth={2} />}
                onSelect={() => {
                  setMoreOpen(false)
                  onAgain()
                }}
                testId="course-menu-again"
              >
                Go Through It Again
              </MenuItem>
            )}
            {owned ? (
              <>
                {canToggleEnabled && (
                  <MenuItem
                    icon={enabled ? <EyeOff size={16} strokeWidth={2} /> : <Eye size={16} strokeWidth={2} />}
                    onSelect={() => {
                      setMoreOpen(false)
                      onToggleEnabled(!enabled)
                    }}
                    testId="course-menu-toggle-enabled"
                  >
                    {enabled ? 'Turn Off Course' : 'Turn On Course'}
                  </MenuItem>
                )}
                {(canJump || reading.standing === 'finished' || canToggleEnabled) && <MenuSeparator />}
                <MenuItem
                  icon={<Trash2 size={16} strokeWidth={2} />}
                  onSelect={() => {
                    setMoreOpen(false)
                    onRemove()
                  }}
                  testId="course-remove-from-library"
                >
                  Remove from Library
                </MenuItem>
              </>
            ) : (
              <>
                {canJump && <MenuSeparator />}
                <MenuItem
                  icon={<BookmarkPlus size={16} strokeWidth={2} />}
                  onSelect={() => {
                    setMoreOpen(false)
                    onAddToLibrary()
                  }}
                  testId="course-add-to-library"
                >
                  Add to Library
                </MenuItem>
              </>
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
                  style={{ '--p': `${lesson.pages > 0 ? Math.round((lesson.pagesDone / lesson.pages) * 100) : 0}%` } as CSSProperties}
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

          <div className="sx-cp-tools">
            {primary ? <PrimaryKey primary={primary} /> : null}

            {!owned && reading.standing !== 'no-lessons' ? (
              <Key
                tone="quiet"
                size="small"
                width="full"
                data-testid="course-add-quick"
                onClick={onAddToLibrary}
              >
                <BookmarkPlus size={16} strokeWidth={2} aria-hidden="true" />
                Add to Library
              </Key>
            ) : null}

            {owned && reading.standing === 'part-way' && look === 'panel' ? (
              <Key
                tone="quiet"
                size="small"
                width="full"
                data-testid="course-jump-current"
                onClick={onJumpToCurrent}
              >
                <Compass size={16} strokeWidth={2} aria-hidden="true" />
                Jump to Current Lesson
              </Key>
            ) : null}

            {reading.standing === 'finished' ? (
              <Key
                tone="quiet"
                size="small"
                width="full"
                data-testid="course-again"
                onClick={onAgain}
              >
                <RotateCcw size={16} strokeWidth={2} aria-hidden="true" />
                Go Through It Again
              </Key>
            ) : null}

            {reading.standing === 'no-lessons' ? (
              <Key
                tone="quiet"
                size="small"
                width="full"
                data-testid="course-empty-back"
                onClick={onBackToLibrary}
              >
                <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" />
                Back to Library
              </Key>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  )
}
