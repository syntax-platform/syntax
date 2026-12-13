import { useId } from 'react'
import { ChevronRight } from 'lucide-react'
import { ProgressDonut, type ProgressStatsState } from '../components/ProgressDonut'
import type { LearningStatsSummary } from '../courses/stats'
import { Island } from '../ui/island'

/*
 * Your Progress on Home: the Profile's ring of lessons finished by subject. Pressing the middle of
 * the ring shows every lesson in the Library, the part still to do pale (owner, 2026-12-13).
 */
export function HomeProgress({
  stats,
  state,
  onRetry,
  onOpenProfile,
}: {
  stats: LearningStatsSummary
  state: ProgressStatsState
  onRetry?: () => void
  onOpenProfile?: () => void
}) {
  const headingId = useId()
  return (
    <Island className="sx-stats-island sx-hp" aria-labelledby={headingId} data-testid="home-stats-island" data-stats-state={state}>
      <div className="sx-hp-head">
        <div>
          <h2 id={headingId} className="sx-hp-heading">Your Progress</h2>
          <p className="sx-hp-sub">Lessons finished by subject</p>
        </div>
        {onOpenProfile && (
          <a
            href="#/profile"
            className="sx-hp-profile sx-pressable"
            data-testid="home-stats-island-profile-link"
            onClick={event => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
              event.preventDefault()
              onOpenProfile()
            }}
          >
            Profile
            <ChevronRight size={16} strokeWidth={2.25} aria-hidden="true" />
          </a>
        )}
      </div>
      <div className="sx-hp-body" data-testid="home-stats-island-grid">
        <ProgressDonut donut={stats.donut} state={state} onRetry={onRetry} everything={stats.subjects} />
      </div>
    </Island>
  )
}
