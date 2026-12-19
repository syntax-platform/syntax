import { useState } from 'react'
import type { SiteCourse } from '../courses'
import { CourseCard } from '../ui/card'
import { Key } from '../ui/key'
import { CoverGrid } from '../ui/page'
import { Sheet } from '../ui/sheet'
import { siteCourseToHomeItem } from './homeData'

const SHOWN = 6

/** Pick Some Lessons in a sheet, opened from Home's first step while School is on. */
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
  return (
    <Sheet open={open} onClose={onClose} title="Pick Some Lessons" testId="home-lesson-picker" width="wide">
      {/* A new key each time it opens, so nothing is ticked from last time. */}
      {open && <PickLessons lessons={lessons} onAdd={onAdd} onBrowseAll={onBrowseAll} />}
    </Sheet>
  )
}

/** Covers you tick, then one key adds them. On Home itself for a new account, or inside the sheet above. */
export function PickLessons({
  lessons,
  onAdd,
  onBrowseAll,
}: {
  lessons: readonly SiteCourse[]
  onAdd: (courseIds: string[]) => void
  onBrowseAll: () => void
}) {
  const [chosen, setChosen] = useState<string[]>([])
  return (
    <div className="sx-home-pick-host" data-testid="home-pick">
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
        <button type="button" className="sx-home-pick-all" data-testid="home-pick-browse-all" onClick={onBrowseAll}>
          Browse All Lessons
        </button>
        <Key
          width="words"
          waiting={chosen.length === 0}
          data-testid="home-pick-add"
          onClick={() => {
            if (chosen.length === 0) return
            onAdd(chosen)
            setChosen([])
          }}
        >
          {chosen.length === 0 ? 'Pick a Lesson' : chosen.length === 1 ? 'Add 1 Lesson' : `Add ${chosen.length} Lessons`}
        </Key>
      </div>
    </div>
  )
}
