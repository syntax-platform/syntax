import { ProgressDonut } from '../components/ProgressDonut'
import { useLearned } from '../courses/learned'

/** The Profile's ring of finished lessons by subject. A new account sees it empty, and it fills in lesson by lesson. */
export function HomeProgress({ onOpenProfile }: { onOpenProfile: () => void }) {
  const { stats } = useLearned()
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
