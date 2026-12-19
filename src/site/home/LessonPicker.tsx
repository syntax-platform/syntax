import { useState } from 'react'
import type { SiteCourse } from '../courses'
import { CourseCard } from '../ui/card'
import { Key } from '../ui/key'
import { CoverGrid } from '../ui/page'
import { Sheet } from '../ui/sheet'
import { siteCourseToHomeItem } from './homeData'

const SHOWN = 6

/** Pick Some Lessons: covers you tick, then Add. */
export function LessonPicker({
  open,
  lessons,
  onClose,
  onAdd,
  onBrowseAll,
}: {
  open: boolean
  lessons: readonly SiteCourse[]
  onClose: () => void
  onAdd: (courseIds: string[]) => void
  onBrowseAll: () => void
}) {
  const [chosen, setChosen] = useState<string[]>([])
  /** Leaves the sheet, and it opens with nothing ticked next time. */
  const leave = (then: () => void) => {
    setChosen([])
    then()
  }
  return (
    <Sheet open={open} onClose={() => leave(onClose)} title="Pick Some Lessons" testId="home-lesson-picker" width="wide">
      <CoverGrid className="sx-home-pick">
        {lessons.slice(0, SHOWN).map(course => {
          const on = chosen.includes(course.id)
          return (
            <CourseCard
              key={course.id}
              course={siteCourseToHomeItem(course, false)}
              meta={course.subject ?? undefined}
              showProgressLine={false}
              aria-pressed={on}
              ariaLabel={course.name}
              testId={`home-pick-${course.id}`}
              onClick={() => setChosen(list => (on ? list.filter(id => id !== course.id) : [...list, course.id]))}
            />
          )
        })}
      </CoverGrid>
      <div className="sx-home-pick-foot">
        <button type="button" className="sx-home-pick-all" data-testid="home-pick-browse-all" onClick={() => leave(onBrowseAll)}>
          Browse All Lessons
        </button>
        <Key
          width="words"
          waiting={chosen.length === 0}
          data-testid="home-pick-add"
          onClick={() => {
            if (chosen.length > 0) leave(() => onAdd(chosen))
          }}
        >
          {chosen.length === 0 ? 'Pick a Lesson' : chosen.length === 1 ? 'Add 1 Lesson' : `Add ${chosen.length} Lessons`}
        </Key>
      </div>
    </Sheet>
  )
}
