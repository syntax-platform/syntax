import { useId, useMemo } from 'react'
import { ChevronRight } from 'lucide-react'
import { ProgressDonut } from '../components/ProgressDonut'
import { useSiteCourses } from '../courses'
import { computeLearningStats, siteCoursesToStatInputs } from '../courses/stats'
import { Island } from '../ui/island'

/**
 * Your Progress on Home: the Profile's ring of lessons finished by subject (the Board, owner 2026-12-13). A new
 * account sees it empty, and it fills in lesson by lesson (owner, 2026-12-19).
 */
export function HomeProgress({ samples, onOpenProfile }: { samples?: boolean; onOpenProfile: () => void }) {
  const headingId = useId()
  const { courses } = useSiteCourses({ samples })
  const stats = useMemo(() => computeLearningStats({ courses: siteCoursesToStatInputs(courses), groupBy: 'subject' }), [courses])
  const empty = stats.lessonsFinished === 0

  return (
    <Island className="sx-home-progress" aria-labelledby={headingId} data-testid="home-progress" data-empty={empty || undefined}>
      <div className="sx-home-progress-head">
        <div>
          <h2 id={headingId} className="sx-home-progress-title">Your Progress</h2>
          <p className="sx-home-progress-sub">Lessons finished by subject</p>
        </div>
        <a
          href="#/profile"
          className="sx-home-progress-profile"
          aria-label="Profile"
          data-testid="home-progress-profile"
          onClick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            event.preventDefault()
            onOpenProfile()
          }}
        >
          <span className="sx-home-progress-profile-word">Profile</span>
          <ChevronRight size={16} strokeWidth={2.25} aria-hidden="true" />
        </a>
      </div>
      <div className="sx-home-progress-body">
        <ProgressDonut donut={stats.donut} state={empty ? 'empty' : 'ready'} everything={stats.subjects} />
      </div>
    </Island>
  )
}
