import type { MouseEvent, ReactNode } from 'react'
import { CourseCover, type CourseCoverCourse } from '../../components/CourseCover'
import { Part } from '../../slots/Part'
import './card.css'

export interface CourseCardProps {
  course: CourseCoverCourse
  href?: string
  onClick?: (event: MouseEvent<HTMLElement>) => void
  meta?: ReactNode
  disabled?: boolean
  isOffline?: boolean
  justAdded?: boolean
  showBadgeSlot?: boolean
  showProgressLine?: boolean
  className?: string
  testId?: string
}

export function CourseCard({
  course,
  href,
  onClick,
  meta,
  disabled = false,
  isOffline = false,
  justAdded = false,
  showBadgeSlot = false,
  showProgressLine = true,
  className,
  testId,
}: CourseCardProps) {
  const classes = ['sx-card', disabled ? 'is-disabled' : '', className ?? '']
    .filter(Boolean)
    .join(' ')

  const content = (
    <>
      <CourseCover
        course={course}
        isOffline={isOffline}
        justAdded={justAdded}
        showBadgeSlot={showBadgeSlot}
        showProgressLine={showProgressLine}
      />
      <div className="sx-card-caption">
        <span className="sx-card-title">{course.name}</span>
        {meta !== undefined && <span className="sx-card-meta">{meta}</span>}
      </div>
    </>
  )

  return (
    <Part id="ui.card@1" model={{ courseId: course.id, disabled }}>
      {href && !disabled ? (
        <a
          href={href}
          className={classes}
          data-testid={testId}
          onClick={onClick}
        >
          {content}
        </a>
      ) : onClick ? (
        <button
          type="button"
          className={classes}
          disabled={disabled}
          aria-disabled={disabled || undefined}
          data-testid={testId}
          onClick={disabled ? undefined : onClick}
        >
          {content}
        </button>
      ) : (
        <div
          className={classes}
          aria-disabled={disabled || undefined}
          data-testid={testId}
        >
          {content}
        </div>
      )}
    </Part>
  )
}
