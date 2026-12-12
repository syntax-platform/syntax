import { Button } from '../ui/action'
import { LoadingBlock, StateBlock } from '../ui/state'
import { truncateSearchQuote } from './libraryModel'

export function EmptyLibraryState({ onAddCourse }: { onAddCourse: () => void }) {
  return (
    <StateBlock
      art="empty"
      title="No Courses Yet"
      description="Every course you add is kept here."
      primaryAction={{ label: 'Add a Course', onClick: onAddCourse, variant: 'outline' }}
      testId="library-state-empty"
    />
  )
}

export function OfflineEmptyLibraryState({
  onAddCourse,
  onTryAgain,
}: {
  onAddCourse: () => void
  onTryAgain: () => void
}) {
  return (
    <StateBlock
      art="offline"
      title="You're offline"
      description="Finding a course needs a connection. A course in a file can still be added."
      primaryAction={{ label: 'Add a Course', onClick: onAddCourse, variant: 'outline' }}
      secondaryAction={{ label: 'Try Again', onClick: onTryAgain, variant: 'quiet' }}
      testId="library-state-offline-empty"
    />
  )
}

export function FailedLibraryState({
  onTryAgain,
  onGoHome,
}: {
  onTryAgain: () => void
  onGoHome: () => void
}) {
  return (
    <StateBlock
      art="failed"
      title="Your Courses didn't load"
      description="Nothing is lost. They are still saved on this device."
      primaryAction={{ label: 'Try Again', onClick: onTryAgain, variant: 'outline' }}
      secondaryAction={{ label: 'Go Home', onClick: onGoHome, variant: 'quiet' }}
      testId="library-state-failed"
      role="alert"
    />
  )
}

export interface NothingFoundStateProps {
  query: string
  filterLabel: string | null
  otherMatchCount: number
  isOffline: boolean
  onSearchAllOfSyntax: () => void
  onShowAllMatches: () => void
  onClearSearch: () => void
  onShowAllCourses: () => void
  onMakeCourse: () => void
}

export function NothingFoundState({
  query,
  filterLabel,
  otherMatchCount,
  isOffline,
  onSearchAllOfSyntax,
  onShowAllMatches,
  onClearSearch,
  onShowAllCourses,
  onMakeCourse,
}: NothingFoundStateProps) {
  const trimmed = query.trim()

  if (!trimmed) {
    return (
      <StateBlock
        art="search"
        title="No Courses in This View"
        description="Try another state or subject."
        primaryAction={{ label: 'Show All Courses', onClick: onShowAllCourses, variant: 'outline' }}
        testId="library-state-empty-view"
      />
    )
  }

  const quoted = truncateSearchQuote(trimmed, 20)

  if (filterLabel && otherMatchCount > 0) {
    const otherLine =
      otherMatchCount === 1
        ? '1 of your other courses does.'
        : `${otherMatchCount} of your other courses do.`
    return (
      <StateBlock
        art="search"
        title={`Nothing in ${filterLabel} matches "${quoted}"`}
        description={otherLine}
        primaryAction={{ label: 'Show All Matches', onClick: onShowAllMatches, variant: 'outline' }}
        testId="library-state-nothing-found-filtered"
      />
    )
  }

  if (isOffline) {
    return (
      <StateBlock
        art="search"
        title={`No course matches "${quoted}"`}
        description="Check the spelling, or try a shorter word."
        primaryAction={{ label: 'Clear Search', onClick: onClearSearch, variant: 'outline' }}
        testId="library-state-nothing-found-offline"
      />
    )
  }

  return (
    <div className="sx-lib-invite" data-testid="library-state-nothing-found">
      <p className="sx-lib-invite-kicker">No course on this yet</p>
      <h2 className="sx-lib-invite-words">{trimmed}</h2>
      <p className="sx-lib-invite-copy">Make one with the AI you already use.</p>
      <div className="sx-lib-invite-actions">
        <Button variant="primary" onClick={onMakeCourse}>
          Make This Course
        </Button>
        <Button variant="quiet" onClick={onSearchAllOfSyntax}>
          Search All of Syntax
        </Button>
      </div>
    </div>
  )
}

export function LibraryLoadingSkeleton({
  lastKnownCount,
}: {
  lastKnownCount: number | null
}) {
  // Reserve the ready control band unless we know the library has fewer than 5 courses (C53).
  const showControlsSkeleton = lastKnownCount === null || lastKnownCount >= 5
  const cardCount =
    lastKnownCount !== null && lastKnownCount > 0
      ? Math.min(10, lastKnownCount)
      : 5

  return (
    <div data-testid="library-state-loading">
      {showControlsSkeleton ? (
        <div className="sx-lib-controls-row" data-testid="library-loading-controls">
          <LoadingBlock
            height={44}
            className="sx-lib-skel-strip"
            label="Loading filters"
          />
          <span className="sx-lib-count-phone sx-lib-num" aria-hidden="true">
            Loading your courses
          </span>
          <LoadingBlock
            height={40}
            className="sx-lib-skel-order"
            label="Loading order control"
          />
        </div>
      ) : (
        <div className="sx-lib-controls-row is-count-only-phone">
          <span className="sx-lib-count-phone sx-lib-num" aria-hidden="true">
            Loading your courses
          </span>
        </div>
      )}
      <div className="sx-lib-grid" aria-hidden="true">
        {Array.from({ length: cardCount }, (_, idx) => (
          <div key={idx} className="sx-lib-skel-card" data-testid="library-skeleton-card">
            <LoadingBlock height="auto" className="sx-lib-skel-cover" label="Loading course cover" />
            <div className="sx-lib-skel-cap">
              <LoadingBlock height={20} className="sx-lib-skel-title" label="Loading course title" />
              <LoadingBlock height={17} className="sx-lib-skel-meta" label="Loading course progress" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
