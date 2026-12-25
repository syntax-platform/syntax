import { useMemo } from 'react'
import { ProgressDonut } from '../components/ProgressDonut'
import { logInfo } from '../core/log'
import { finishedLessonCount, isOfficial, useSiteCourses } from '../courses'
import { useLearned } from '../courses/learned'
import { lastSevenDayCounts } from '../courses/streak'
import { siteCourseToLibraryCourse } from '../library/libraryData'
import { LessonTile } from '../pixelCards/LessonTile'
import { Island, IslandHeader } from '../ui/island'
import { Lane } from '../ui/lane'
import { StartHere } from '../welcome/StartHere'
import { MadeCoursesIsland } from './MadeCoursesIsland'
import { useSubjectLight } from './subjectLight'

export interface OverviewProps {
  subjects: number
  userId: string
  name: string
  onNavigate: (path: string) => void
}

/** Profile's first tab: the numbers, how it is going, and what is finished and made. */
export function Overview({ subjects, userId, name, onNavigate }: OverviewProps) {
  const { state } = useSiteCourses()
  const { records, stats } = useLearned()
  return (
    <div className="sx-pt-stack">
      {/* Before the first lesson every number is nought, so the way to one stands in their place. */}
      {state === 'here' && stats.lessonsFinished === 0 && records.length === 0 ? (
        <section className="sx-pt-first" aria-labelledby="profile-first-heading" data-testid="profile-first">
          <h2 id="profile-first-heading">Pick Your First Lesson</h2>
          <StartHere onNavigate={onNavigate} />
        </section>
      ) : (
        <>
          <Figures subjects={subjects} />
          <div className="sx-pt-overview">
            <Progress />
            <ThisWeek />
          </div>
          <Finished onNavigate={onNavigate} />
        </>
      )}
      <MadeCoursesIsland userId={userId} isOwner makerName={name} onNavigate={onNavigate} />
    </div>
  )
}

/** Six numbers in a row, each said once on Profile. */
function Figures({ subjects }: { subjects: number }) {
  const { stats, streaks } = useLearned()
  const figures = [
    ['lessonsFinished', stats.lessonsFinished, 'Lesson', 'Lessons'],
    ['coursesFinished', stats.coursesFinished, 'Course', 'Courses'],
    ['subjects', subjects, 'Course Type', 'Course Types'],
    ['daysActive', stats.daysActive, 'Day Learned', 'Days Learned'],
    ['currentStreak', streaks.currentStreak, 'Day in a Row', 'Days in a Row'],
    ['bestStreak', streaks.bestStreak, 'Longest Run', 'Longest Run'],
  ] as const
  return (
    <dl className="sx-pt-figures" aria-label="In Numbers" data-testid="profile-summary-stats">
      {figures.map(([key, value, one, many]) => (
        <div key={key} className="sx-pt-figure">
          <dt>{value === 1 ? one : many}</dt>
          <dd data-testid={`stat-value-${key}`}>{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function Progress() {
  const { donut, totalLessons } = useLearned().stats
  const { sliceId, setSlice } = useSubjectLight()
  return (
    <Island className="sx-profile-progress-island" aria-labelledby="profile-progress-heading" data-testid="profile-stats-island">
      <IslandHeader
        title="Your Progress"
        titleId="profile-progress-heading"
        subtitle={donut.total > 0 ? 'Lessons finished by subject' : 'Lessons Finished'}
      />
      <ProgressDonut donut={donut} lessonsInAll={totalLessons} highlightedSliceId={sliceId} onActiveSliceChange={setSlice} />
    </Island>
  )
}

/** The last seven days, today last: the same seven as Home's days in a row. */
function ThisWeek() {
  const { records, todayKey } = useLearned()
  const counts = useMemo(() => lastSevenDayCounts(records, todayKey), [records, todayKey])
  const total = counts.reduce((sum, count) => sum + count, 0)
  const lessons = (count: number) => `${count} ${count === 1 ? 'lesson' : 'lessons'}`
  const dayName = (ago: number) => {
    const date = new Date(`${todayKey}T12:00`)
    date.setDate(date.getDate() - ago)
    return date.toLocaleDateString('en-US', { weekday: 'long' })
  }
  return (
    <Island className="sx-pt-week-island" aria-labelledby="profile-week-heading" data-testid="profile-week">
      <IslandHeader
        title="This Week"
        titleId="profile-week-heading"
        subtitle={total === 0 ? 'Finish a lesson and the day fills in.' : `+${lessons(total)} in the last 7 days`}
      />
      <ol className="sx-pt-week">
        {counts.map((count, i) => {
          const day = dayName(6 - i)
          return (
            <li key={day} className="sx-pt-day" data-done={count > 0 || undefined} data-today={i === 6 || undefined}>
              <b aria-hidden="true">{count ? `+${count}` : '0'}</b>
              <span aria-hidden="true">{day.slice(0, 3)}</span>
              <span className="sx-sr-only">{`${day}: ${lessons(count)}`}</span>
            </li>
          )
        })}
      </ol>
    </Island>
  )
}

function Finished({ onNavigate }: Pick<OverviewProps, 'onNavigate'>) {
  const { courses } = useSiteCourses()
  const finished = courses.filter(course => course.lessons.length > 0 && finishedLessonCount(course) >= course.lessons.length)
  return (
    <Island className="sx-profile-section" aria-labelledby="profile-finished-heading" data-testid="profile-finished">
      <IslandHeader title="Lessons You Finished" titleId="profile-finished-heading" />
      {finished.length > 0 ? (
        <Lane ariaLabel="Lessons You Finished" size="compact" testId="profile-finished-lane">
          {finished.map(course => {
            const path = `/course/${encodeURIComponent(course.id)}`
            return (
              <div key={course.id} className="sx-profile-lane-item">
                <LessonTile
                  lesson={siteCourseToLibraryCourse(course)}
                  href={path}
                  line={`${course.lessons.length} ${course.lessons.length === 1 ? 'Lesson' : 'Lessons'}`}
                  progress
                  official={isOfficial(course)}
                  onClick={event => {
                    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                    event.preventDefault()
                    logInfo('course', 'course.opened', `Opened course "${course.name}" from Profile.`, {
                      courseId: course.id,
                      courseName: course.name,
                      source: 'profile',
                    })
                    onNavigate(path)
                  }}
                />
              </div>
            )
          })}
        </Lane>
      ) : (
        <p className="sx-pt-none">Finish every lesson in a course and it stands here.</p>
      )}
    </Island>
  )
}
