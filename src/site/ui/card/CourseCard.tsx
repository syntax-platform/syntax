import {
  forwardRef,
  type HTMLAttributes,
  type MouseEvent,
  type ReactNode,
  type Ref,
} from 'react'
import { CourseCover, type CourseCoverCourse } from '../../components/CourseCover'
import { Part } from '../../slots/Part'
import './card.css'

export interface CourseCardProps extends Omit<HTMLAttributes<HTMLElement>, 'onClick'> {
  course: CourseCoverCourse
  href?: string
  onClick?: (event: MouseEvent<HTMLElement>) => void
  meta?: ReactNode
  ariaLabel?: string
  disabled?: boolean
  isOffline?: boolean
  justAdded?: boolean
  showBadgeSlot?: boolean
  showProgressLine?: boolean
  className?: string
  testId?: string
}

export const CourseCard = forwardRef<HTMLElement, CourseCardProps>(function CourseCard(
  {
    course,
    href,
    onClick,
    meta,
    ariaLabel,
    disabled = false,
    isOffline = false,
    justAdded = false,
    showBadgeSlot = false,
    showProgressLine = true,
    className,
    testId,
    'aria-label': ariaLabelAttr,
    ...rest
  },
  ref,
) {
  const classes = ['sx-card', disabled ? 'is-disabled' : '', className ?? '']
    .filter(Boolean)
    .join(' ')
  const resolvedAriaLabel = ariaLabel ?? ariaLabelAttr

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
          {...rest}
          ref={ref as Ref<HTMLAnchorElement>}
          href={href}
          className={classes}
          aria-label={resolvedAriaLabel}
          data-testid={testId}
          onClick={onClick}
        >
          {content}
        </a>
      ) : onClick ? (
        <button
          {...rest}
          ref={ref as Ref<HTMLButtonElement>}
          type="button"
          className={classes}
          disabled={disabled}
          aria-disabled={disabled || undefined}
          aria-label={resolvedAriaLabel}
          data-testid={testId}
          onClick={disabled ? undefined : onClick}
        >
          {content}
        </button>
      ) : (
        <div
          {...rest}
          ref={ref as Ref<HTMLDivElement>}
          className={classes}
          aria-disabled={disabled || undefined}
          aria-label={resolvedAriaLabel}
          data-testid={testId}
        >
          {content}
        </div>
      )}
    </Part>
  )
})
