import './activity.css'

export interface ActivityPlaceholderProps {
  loading?: boolean
}

/**
 * Quiet reserved-height placeholder for the Learning activity region on Home.
 * Per the orchestrator's 2026-12-07 update, the v2 timeline is held back while
 * v3 is being designed, and this region holds its final height and left edge.
 */
export function ActivityPlaceholder({ loading = false }: ActivityPlaceholderProps) {
  return (
    <section
      className="sx-activity-region"
      aria-labelledby="sx-learning-activity-heading"
      data-testid="activity-placeholder"
      data-loading={loading ? 'true' : undefined}
    >
      <div className="sx-activity-header">
        {loading ? (
          <div className="sx-activity-loading-shape sx-activity-loading-heading" aria-hidden="true" />
        ) : (
          <>
            <h2 id="sx-learning-activity-heading" className="sx-activity-title">
              Learning activity
            </h2>
            <span className="sx-activity-range">Last 365 days</span>
          </>
        )}
      </div>

      <div className="sx-activity-reserved-body">
        {loading ? (
          <>
            <span className="sx-sr-only" role="status" aria-live="polite">
              Loading learning activity
            </span>
            <div className="sx-activity-loading-shape sx-activity-loading-grid" aria-hidden="true" />
            <div className="sx-activity-loading-shape sx-activity-loading-line" aria-hidden="true" />
            <div className="sx-activity-loading-shape sx-activity-loading-chart" aria-hidden="true" />
          </>
        ) : (
          <p className="sx-activity-placeholder-copy">
            Your learning activity timeline will appear here in the next update.
          </p>
        )}
      </div>
    </section>
  )
}
