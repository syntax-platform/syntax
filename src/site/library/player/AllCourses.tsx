import { ArrowUpRight } from 'lucide-react'
import { Key } from '../../ui/key'
import { SearchBox } from '../../ui/searchBox'
import { Sheet } from '../../ui/sheet'
import { getCourseState, matchesSearch } from '../libraryModel'
import { NothingFound } from '../LibraryStates'
import type { YourLesson } from '../yours'
import type { CourseGroup } from './CourseWorlds'
import { CourseTile } from './CourseTile'

export interface AllCoursesProps {
  open: boolean
  groups: readonly CourseGroup[]
  hereId: string
  query: string
  onQuery: (next: string) => void
  onClose: () => void
  onPick: (lesson: YourLesson) => void
  onFindMore: () => void
}

/** Every world at once, by how far along each is, with a search over them. Pressing one flies there. */
export function AllCourses({ open, groups, hereId, query, onQuery, onClose, onPick, onFindMore }: AllCoursesProps) {
  const found = groups
    .map(group => ({ ...group, lessons: group.lessons.filter(lesson => matchesSearch(lesson.course, query)) }))
    .filter(group => group.lessons.length > 0)
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="All Courses"
      width="wide"
      testId="library-all"
      footer={
        <Key tone="quiet" size="small" width="words" onClick={onFindMore} data-testid="library-browse-all">
          Find More <ArrowUpRight size={16} strokeWidth={2.2} aria-hidden="true" />
        </Key>
      }
    >
      <SearchBox value={query} onChange={onQuery} label="Search Your Courses" testId="library-search" />
      {found.map(group => (
        <section key={group.state} className="sx-all-group" aria-label={group.title}>
          <h3>
            {group.title} <span>{group.lessons.length}</span>
          </h3>
          <ul>
            {group.lessons.map(lesson => (
              <li key={lesson.course.id}>
                <button type="button" className="sx-all-world" aria-current={lesson.course.id === hereId || undefined} data-testid={`all-${lesson.course.id}`} onClick={() => onPick(lesson)}>
                  <CourseTile lesson={lesson} />
                  <span className="sx-all-words">
                    <strong>{lesson.course.name}</strong>
                    <span>{lineOf(lesson)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {found.length === 0 && <NothingFound query={query} onClear={() => onQuery('')} />}
    </Sheet>
  )
}

function lineOf({ course }: YourLesson): string {
  const lessons = course.totalLessons === 1 ? '1 Lesson' : `${course.totalLessons} Lessons`
  return getCourseState(course) === 'in-progress' ? `${course.completedLessons} of ${lessons} Done` : lessons
}
