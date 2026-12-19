import { ChevronDown } from 'lucide-react'
import { useCallback, useId, useRef, useState } from 'react'
import { CourseCover } from '../components/CourseCover'
import { MenuItem, MenuPanel, MenuRadioItem, MenuSeparator } from '../ui/menu'
import { isCourseFinished, type HomeCourseItem } from './homeData'

/** The course picker at the top right: which course Home leads with, and the way to find more. */
export function HomeSwitch({
  courses,
  currentId,
  onChoose,
  onFindMore,
}: {
  courses: readonly HomeCourseItem[]
  currentId: string | null
  onChoose: (courseId: string) => void
  onFindMore: () => void
}) {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const id = useId()
  const current = courses.find(course => course.id === currentId) ?? courses[0]
  const close = useCallback((returnFocus = false) => {
    setOpen(false)
    if (returnFocus) requestAnimationFrame(() => button.current?.focus())
  }, [])
  if (!current) return null

  return (
    <span className="sx-home-switch-host">
      <button
        ref={button}
        type="button"
        className="sx-home-switch"
        aria-label={`Your courses. Showing ${current.name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        data-testid="home-course-switch"
        onClick={() => setOpen(was => !was)}
      >
        <span className="sx-home-switch-cover" aria-hidden="true">
          <CourseCover course={current} showBadgeSlot={false} showProgressLine={false} />
        </span>
        <ChevronDown size={18} strokeWidth={2.25} aria-hidden="true" />
      </button>
      <MenuPanel open={open} onClose={close} id={id} anchorRef={button} ariaLabel="Your Courses" testId="home-course-menu">
        {courses.map(course => (
          <MenuRadioItem
            key={course.id}
            checked={course.id === current.id}
            testId={`home-course-${course.id}`}
            onSelect={() => {
              onChoose(course.id)
              close(true)
            }}
          >
            <span className="sx-home-switch-item">
              <span className="sx-home-switch-name">{course.name}</span>
              <span className="sx-home-switch-meta">
                {isCourseFinished(course) ? 'Finished' : `Lesson ${course.nextLessonNumber} of ${course.totalLessons}`}
              </span>
            </span>
          </MenuRadioItem>
        ))}
        <MenuSeparator />
        <MenuItem
          testId="home-course-find-more"
          onSelect={() => {
            close()
            onFindMore()
          }}
        >
          Find More Lessons
        </MenuItem>
      </MenuPanel>
    </span>
  )
}
