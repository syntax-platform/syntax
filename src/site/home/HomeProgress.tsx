import { useMemo } from 'react'
import { ProgressDonut } from '../components/ProgressDonut'
import { useSiteCourses } from '../courses'
import { computeLearningStats, siteCoursesToStatInputs } from '../courses/stats'

/** The Profile's ring of finished lessons by subject. A new account sees it empty, and it fills in lesson by lesson. */
export function HomeProgress({ onOpenProfile }: { onOpenProfile: () => void }) {
  const { courses } = useSiteCourses()
  const stats = useMemo(() => computeLearningStats({ courses: siteCoursesToStatInputs(courses), groupBy: 'subject' }), [courses])
  const empty = stats.lessonsFinished === 0
  return (
    <section className="sx-home-progress" aria-labelledby="home-progress-title" data-testid="home-progress" data-empty={empty || undefined}>
      <header className="sx-home-head">
        <h2 id="home-progress-title">Your Progress</h2>
        <button type="button" data-testid="home-progress-profile" onClick={onOpenProfile}><span data-line="words">Profile</span></button>
      </header>
      <ProgressDonut donut={stats.donut} state={empty ? 'empty' : 'ready'} everything={stats.subjects} />
    </section>
  )
}
