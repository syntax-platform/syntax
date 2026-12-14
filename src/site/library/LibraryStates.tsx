import { Plus } from 'lucide-react'
import { Key } from '../ui/key'
import { LoadingBlock, StateArt } from '../ui/state'
import { truncateSearchQuote } from './libraryModel'

/**
 * Empty Library state for a new account (0 courses and 0 classes):
 * Shows Add a Class and Add Course side by side as raised 3D buttons.
 */
export function EmptyLibraryState({
  onAddCourse,
  onAddClass,
}: {
  onAddCourse: () => void
  onAddClass?: () => void
}) {
  return (
    <div className="sx-lib-empty-state" data-testid="library-state-empty">
      <StateArt kind="empty" />
      <h2 className="sx-lib-empty-title">No Courses Yet</h2>
      <p className="sx-lib-empty-desc">Every course you add is kept here.</p>
      <div className="sx-lib-empty-actions" data-testid="empty-library-actions">
        {onAddClass && (
          <Key
            size="small"
            width="words"
            tone="ink"
            data-testid="empty-add-class"
            onClick={onAddClass}
          >
            <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
            <span>Add a Class</span>
          </Key>
        )}
        <Key
          size="small"
          width="words"
          tone={onAddClass ? 'quiet' : 'ink'}
          data-testid="empty-add-course"
          onClick={onAddCourse}
        >
          <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
          <span>Add Course</span>
        </Key>
      </div>
    </div>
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
    <div className="sx-lib-empty-state" data-testid="library-state-offline-empty">
      <StateArt kind="offline" />
      <h2 className="sx-lib-empty-title">You&apos;re Offline</h2>
      <p className="sx-lib-empty-desc">
        Finding a course needs a connection. A course in a file can still be added.
      </p>
      <div className="sx-lib-empty-actions">
        <Key size="small" width="words" tone="ink" onClick={onAddCourse}>
          Add Course
        </Key>
        <Key size="small" width="words" tone="quiet" onClick={onTryAgain}>
          Try Again
        </Key>
      </div>
    </div>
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
    <div className="sx-lib-empty-state" role="alert" data-testid="library-state-failed">
      <StateArt kind="failed" />
      <h2 className="sx-lib-empty-title">Your Courses Didn&apos;t Load</h2>
      <p className="sx-lib-empty-desc">Nothing is lost. They are still saved on this device.</p>
      <div className="sx-lib-empty-actions">
        <Key size="small" width="words" tone="ink" onClick={onTryAgain}>
          Try Again
        </Key>
        <Key size="small" width="words" tone="quiet" onClick={onGoHome}>
          Go Home
        </Key>
      </div>
    </div>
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
      <div className="sx-lib-empty-state" data-testid="library-state-empty-view">
        <StateArt kind="search" />
        <h2 className="sx-lib-empty-title">No Courses in This View</h2>
        <p className="sx-lib-empty-desc">Try another state, subject, or show finished courses.</p>
        <div className="sx-lib-empty-actions">
          <Key size="small" width="words" tone="quiet" onClick={onShowAllCourses}>
            Show All Courses
          </Key>
        </div>
      </div>
    )
  }

  const quoted = truncateSearchQuote(trimmed, 20)

  if (filterLabel && otherMatchCount > 0) {
    const otherLine =
      otherMatchCount === 1
        ? '1 of your other courses does.'
        : `${otherMatchCount} of your other courses do.`
    return (
      <div className="sx-lib-empty-state" data-testid="library-state-nothing-found-filtered">
        <StateArt kind="search" />
        <h2 className="sx-lib-empty-title">{`Nothing in ${filterLabel} matches "${quoted}"`}</h2>
        <p className="sx-lib-empty-desc">{otherLine}</p>
        <div className="sx-lib-empty-actions">
          <Key size="small" width="words" tone="quiet" onClick={onShowAllMatches}>
            Show All Matches
          </Key>
        </div>
      </div>
    )
  }

  if (isOffline) {
    return (
      <div className="sx-lib-empty-state" data-testid="library-state-nothing-found-offline">
        <StateArt kind="search" />
        <h2 className="sx-lib-empty-title">{`No course matches "${quoted}"`}</h2>
        <p className="sx-lib-empty-desc">Check the spelling, or try a shorter word.</p>
        <div className="sx-lib-empty-actions">
          <Key size="small" width="words" tone="quiet" onClick={onClearSearch}>
            Clear Search
          </Key>
        </div>
      </div>
    )
  }

  return (
    <div className="sx-lib-invite" data-testid="library-state-nothing-found">
      <h2 className="sx-lib-invite-words">{trimmed}</h2>
      <p className="sx-lib-invite-copy">
        There is no course on this yet. Make it yourself, with the AI you already use.
      </p>
      <div className="sx-lib-invite-actions">
        <Key size="small" width="words" tone="ink" onClick={onMakeCourse}>
          Make This Course
        </Key>
        <Key size="small" width="words" tone="quiet" onClick={onSearchAllOfSyntax}>
          Search All of Syntax
        </Key>
      </div>
    </div>
  )
}

export function LibraryLoadingSkeleton({
  lastKnownCount,
}: {
  lastKnownCount: number | null
}) {
  const showControlsSkeleton = lastKnownCount === null || lastKnownCount >= 5
  const cardCount =
    lastKnownCount !== null && lastKnownCount > 0
      ? Math.min(10, lastKnownCount)
      : 5

  return (
    <div data-testid="library-state-loading">
      {showControlsSkeleton && (
        <div className="sx-lib-controls-row" data-testid="library-loading-controls">
          <LoadingBlock
            height={44}
            className="sx-lib-skel-strip"
            label="Loading filters"
          />
          <LoadingBlock
            height={40}
            className="sx-lib-skel-order"
            label="Loading order control"
          />
        </div>
      )}
      <div className="sx-lib-tile-grid" aria-hidden="true">
        {Array.from({ length: cardCount }, (_, idx) => (
          <div key={idx} className="sx-lib-skel-tile" data-testid="library-skeleton-card">
            <LoadingBlock height={208} className="sx-lib-skel-cover" label="Loading course tile" />
          </div>
        ))}
      </div>
    </div>
  )
}
