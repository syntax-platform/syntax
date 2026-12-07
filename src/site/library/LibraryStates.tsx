import { truncateSearchQuote } from './libraryModel'

type StateArtKind = 'search' | 'empty' | 'offline' | 'failed'

function StateIllustration({ kind }: { kind: StateArtKind }) {
  if (kind === 'empty') {
    return (
      <svg
        className="sx-lib-state-art"
        viewBox="0 0 144 100"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="10" y="34" width="36" height="27" rx="6" opacity="0.48" />
        <rect x="54" y="34" width="36" height="27" rx="6" strokeDasharray="4 4" />
        <rect x="98" y="34" width="36" height="27" rx="6" opacity="0.48" />
        <path className="sx-lib-state-accent" d="M72 41v13M65.5 47.5h13" strokeWidth="2.2" />
      </svg>
    )
  }

  if (kind === 'offline') {
    return (
      <svg
        className="sx-lib-state-art"
        viewBox="0 0 144 100"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M26 24h32" className="sx-lib-state-accent" strokeWidth="2.2" />
        <path d="M86 24h32" className="sx-lib-state-accent" strokeWidth="2.2" />
        <path d="M64 19 80 29" opacity="0.55" />
        <rect x="10" y="42" width="36" height="27" rx="6" opacity="0.48" />
        <rect x="54" y="42" width="36" height="27" rx="6" />
        <rect x="98" y="42" width="36" height="27" rx="6" opacity="0.48" />
      </svg>
    )
  }

  if (kind === 'failed') {
    return (
      <svg
        className="sx-lib-state-art"
        viewBox="0 0 144 100"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="10" y="38" width="36" height="27" rx="6" opacity="0.48" />
        <g transform="rotate(14 72 52)">
          <rect
            x="54"
            y="38"
            width="36"
            height="27"
            rx="6"
            className="sx-lib-state-accent"
            strokeWidth="2.2"
          />
        </g>
        <rect x="98" y="38" width="36" height="27" rx="6" opacity="0.48" />
      </svg>
    )
  }

  // Default: 'search' (three cover outlines, middle dashed, lens with accent stroke)
  return (
    <svg
      className="sx-lib-state-art"
      viewBox="0 0 144 100"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="10" y="28" width="36" height="27" rx="6" opacity="0.48" />
      <rect x="54" y="28" width="36" height="27" rx="6" strokeDasharray="4 4" />
      <rect x="98" y="28" width="36" height="27" rx="6" opacity="0.48" />
      <circle className="sx-lib-state-accent" cx="72" cy="42" r="19" strokeWidth="2.2" />
      <path className="sx-lib-state-accent" d="m86 56 12 12" strokeWidth="2.2" />
    </svg>
  )
}

interface StateBlockProps {
  art: StateArtKind
  title: string
  subtitle: string
  primaryLabel: string
  onPrimary: () => void
  secondaryLabel?: string
  onSecondary?: () => void
  testId: string
  role?: 'status' | 'alert'
}

function StateBlock({
  art,
  title,
  subtitle,
  primaryLabel,
  onPrimary,
  secondaryLabel,
  onSecondary,
  testId,
  role,
}: StateBlockProps) {
  return (
    <div className="sx-lib-state" data-testid={testId} role={role}>
      <StateIllustration kind={art} />
      <p className="sx-lib-state-title">{title}</p>
      <p className="sx-lib-state-sub">{subtitle}</p>
      <div className="sx-lib-state-actions">
        <button
          type="button"
          className="sx-lib-state-btn sx-pressable"
          onClick={onPrimary}
        >
          {primaryLabel}
        </button>
        {secondaryLabel && onSecondary && (
          <button
            type="button"
            className="sx-lib-state-quiet sx-pressable"
            onClick={onSecondary}
          >
            {secondaryLabel}
          </button>
        )}
      </div>
    </div>
  )
}

export function EmptyLibraryState({ onAddCourse }: { onAddCourse: () => void }) {
  return (
    <StateBlock
      art="empty"
      title="No courses yet"
      subtitle="Every course you add is kept here."
      primaryLabel="Add a course"
      onPrimary={onAddCourse}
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
      subtitle="Finding a course needs a connection. A course in a file can still be added."
      primaryLabel="Add a course"
      onPrimary={onAddCourse}
      secondaryLabel="Try again"
      onSecondary={onTryAgain}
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
      title="Your courses didn't load"
      subtitle="Nothing is lost. They are still saved on this device."
      primaryLabel="Try again"
      onPrimary={onTryAgain}
      secondaryLabel="Go Home"
      onSecondary={onGoHome}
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
}: NothingFoundStateProps) {
  const trimmed = query.trim()

  // Empty state + subject combination (no typed search letters)
  if (!trimmed) {
    return (
      <StateBlock
        art="search"
        title="No courses in this view"
        subtitle="Try another state or subject."
        primaryLabel="Show all courses"
        onPrimary={onShowAllCourses}
        testId="library-state-empty-view"
      />
    )
  }

  const quoted = truncateSearchQuote(trimmed, 20)

  // Filtered search miss where other courses in the Library match
  if (filterLabel && otherMatchCount > 0) {
    const otherLine =
      otherMatchCount === 1
        ? '1 of your other courses does.'
        : `${otherMatchCount} of your other courses do.`
    return (
      <StateBlock
        art="search"
        title={`Nothing in ${filterLabel} matches "${quoted}"`}
        subtitle={otherLine}
        primaryLabel="Show all matches"
        onPrimary={onShowAllMatches}
        testId="library-state-nothing-found-filtered"
      />
    )
  }

  // Offline search miss
  if (isOffline) {
    return (
      <StateBlock
        art="search"
        title={`No course matches "${quoted}"`}
        subtitle="Check the spelling, or try a shorter word."
        primaryLabel="Clear search"
        onPrimary={onClearSearch}
        testId="library-state-nothing-found-offline"
      />
    )
  }

  // Global Library search miss (online)
  return (
    <StateBlock
      art="search"
      title={`No course matches "${quoted}"`}
      subtitle="It may be one you don't have yet."
      primaryLabel="Search all of Syntax"
      onPrimary={onSearchAllOfSyntax}
      testId="library-state-nothing-found"
    />
  )
}

export function LibraryLoadingSkeleton({
  lastKnownCount,
}: {
  lastKnownCount: number | null
}) {
  const showControlsSkeleton = lastKnownCount !== null && lastKnownCount >= 5
  const cardCount =
    lastKnownCount !== null && lastKnownCount > 0
      ? Math.min(10, lastKnownCount)
      : 5

  return (
    <div data-testid="library-state-loading">
      {showControlsSkeleton ? (
        <div className="sx-lib-controls-row">
          <div className="sx-lib-skel-strip" aria-hidden="true" />
          <span className="sx-lib-count-phone sx-lib-num" aria-hidden="true">
            Loading your courses
          </span>
          <div className="sx-lib-skel-order" aria-hidden="true" />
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
            <div className="sx-lib-skel-cover" />
            <div className="sx-lib-skel-line" />
          </div>
        ))}
      </div>
    </div>
  )
}
