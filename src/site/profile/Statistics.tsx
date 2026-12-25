import { useMemo, useState } from 'react'
import { resolveCourseChartColor } from '../components/courseColors'
import { logInfo, logWarn } from '../core/log'
import { deleteCourseProgress, finishedLessonCount, readAllCourseProgress, readLeftLibrary, useSiteCourses, type SiteCourse } from '../courses'
import { ConfirmDialog } from '../ui/dialog'
import { Island, IslandHeader } from '../ui/island'
import { Key } from '../ui/key/Key'
import { LearningCalendar } from './activity/LearningCalendar'
import { colorVars, LessonsByWeekday, LessonsOverTime } from './activity/LessonBars'

export interface StatisticsProps {
  onNavigate: (path: string) => void
  onNotice?: (message: string) => void
}

/** Profile's second tab: the charts, each course, and the progress that is saved. */
export function Statistics(props: StatisticsProps) {
  return (
    <div className="sx-pt-stack">
      <LearningCalendar />
      <div className="sx-profile-chart-pair" data-testid="profile-chart-pair">
        <LessonsOverTime />
        <LessonsByWeekday />
      </div>
      <ByCourse />
      <SavedProgress {...props} />
    </div>
  )
}

/** How far into each course it is, furthest first. Overview's ring already compares the subjects with each other. */
function ByCourse() {
  const { courses } = useSiteCourses()
  const rows = useMemo(
    () =>
      courses
        .map(course => ({ course, done: finishedLessonCount(course), all: course.lessons.length }))
        .filter(row => row.done > 0)
        .sort((a, b) => b.done / b.all - a.done / a.all),
    [courses],
  )
  return (
    <Island aria-labelledby="profile-by-course-heading" data-testid="profile-by-course">
      <IslandHeader title="Progress by Course" titleId="profile-by-course-heading" />
      {rows.length > 0 ? (
        <ol className="sx-pt-courses">
          {rows.map(({ course, done, all }) => (
            <li key={course.id} className="sx-pt-course" style={colorVars(resolveCourseChartColor({ courseId: course.id, hue: course.cover.hue }))}>
              <span className="sx-pt-course-name">{course.name}</span>
              <span className="sx-pt-course-count">
                {`${done} of ${all}`}
                <span className="sx-sr-only"> lessons finished</span>
              </span>
              <span className="sx-pt-course-bar" aria-hidden="true">
                <span style={{ transform: `scaleX(${done / all})` }} />
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="sx-pt-none">Finish a lesson to see it here.</p>
      )}
    </Island>
  )
}

/** Every course with progress on this device, and those taken out of the Library. */
function savedRows(courses: readonly SiteCourse[], allKnown: readonly SiteCourse[]) {
  // Nothing on this device is this person's yet, so nothing of it is listed either.
  if (allKnown.length === 0) return []
  const progress = readAllCourseProgress()
  const left = readLeftLibrary()
  return [...new Set([...Object.keys(progress), ...left])].flatMap(id => {
    const entry = progress[id]
    const course = allKnown.find(known => known.id === id)
    const saved = Boolean(entry && (entry.completedLessonIds.length > 0 || entry.lastOpenedAt !== null))
    if (!saved && !(course && left.has(id))) return []
    const total = course?.lessons.length ?? 0
    const done = course ? finishedLessonCount({ lessons: course.lessons, progress: entry ?? course.progress }) : entry!.completedLessonIds.length
    const count = total > 0 ? `${done} of ${total} ${total === 1 ? 'lesson' : 'lessons'} finished` : done > 0 ? `${done} ${done === 1 ? 'lesson' : 'lessons'} finished` : ''
    const out = left.has(id) || !courses.some(added => added.id === id)
    return [{
      id,
      name: course?.name ?? id,
      words: out ? `Not in your Library yet. ${count}`.trim() : count || 'Opened on this device',
      saved,
      path: out && course ? `/course/${encodeURIComponent(id)}` : null,
    }]
  })
}

/** Each course's progress, kept when the course leaves the Library, and deleted here. */
function SavedProgress({ onNavigate, onNotice }: StatisticsProps) {
  const { courses, allKnown } = useSiteCourses()
  const rows = useMemo(() => savedRows(courses, allKnown), [courses, allKnown])
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const deleting = rows.find(row => row.id === deletingId)

  const deleteProgress = () => {
    if (!deleting) return
    const { id: courseId, name } = deleting
    setDeletingId(null)
    if (!deleteCourseProgress(courseId)) {
      const message = 'Could not delete your progress. Check your browser settings and try again.'
      logWarn('course', 'course.progress_delete_failed', message, { courseId })
      onNotice?.(message)
      return
    }
    logInfo('course', 'course.progress_cleared', `Deleted saved progress for "${name}".`, { courseId, courseName: name, source: 'profile' })
    onNotice?.(`Deleted progress for ${name}`)
  }

  return (
    <Island aria-labelledby="profile-saved-heading" data-testid="profile-saved">
      <div className="sx-pt-head">
        <IslandHeader
          title="Saved Progress"
          titleId="profile-saved-heading"
          subtitle="Removing a course from your Library keeps its progress. Delete it here."
        />
        <Key size="small" width="words" tone="quiet" data-testid="profile-open-extensions" onClick={() => onNavigate('/settings/courses')}>
          Your Courses
        </Key>
      </div>
      {rows.length > 0 ? (
        <div className="sx-profile-rows">
          {rows.map(row => {
            const words = (
              <>
                <span className="sx-profile-row-title">{row.name}</span>
                <span className="sx-profile-row-meta">{row.words}</span>
              </>
            )
            return (
              <div key={row.id} className="sx-profile-row" data-testid={`profile-saved-course-${row.id}`}>
                {row.path ? (
                  <a
                    href={row.path}
                    className="sx-profile-row-copy"
                    data-testid={`profile-saved-open-${row.id}`}
                    onClick={event => {
                      event.preventDefault()
                      onNavigate(row.path!)
                    }}
                  >
                    {words}
                  </a>
                ) : (
                  <div className="sx-profile-row-copy">{words}</div>
                )}
                {row.saved && (
                  <Key
                    size="small"
                    width="words"
                    tone="quiet"
                    aria-label={`Delete saved progress for ${row.name}`}
                    data-testid={`profile-delete-${row.id}`}
                    onClick={() => setDeletingId(row.id)}
                  >
                    Delete
                  </Key>
                )}
              </div>
            )
          })}
        </div>
      ) : (
        <p className="sx-pt-none">Nothing saved yet. Open a lesson and it shows up here.</p>
      )}
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete progress?"
        body={deleting ? `Saved progress for ${deleting.name} is deleted for good.` : ''}
        confirmLabel="Delete Progress"
        confirmTone="danger"
        onConfirm={deleteProgress}
        onCancel={() => setDeletingId(null)}
        testId="profile-delete-progress-dialog"
      />
    </Island>
  )
}
