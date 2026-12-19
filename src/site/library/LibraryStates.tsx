import { StateBlock } from '../ui/state'
import { truncateSearchQuote } from './libraryModel'

/** Each state says what happened and gives one way forward. */

export function EmptyLibrary({ onBrowse }: { onBrowse: () => void }) {
  return (
    <StateBlock
      art="empty"
      title="No Lessons Yet"
      description="Every lesson you add is kept here, with your place in it."
      primaryAction={{ label: 'Browse Community', onClick: onBrowse, variant: 'outline', testId: 'library-browse-community' }}
      testId="library-empty"
    />
  )
}

export function UnreadableLibrary({ onTryAgain }: { onTryAgain: () => void }) {
  return (
    <StateBlock
      art="failed"
      title="Your Lessons Could Not Be Read"
      description="They are still saved. This browser is not letting Syntax see them, so check that it allows saved data for this website."
      primaryAction={{ label: 'Try Again', onClick: onTryAgain, variant: 'outline' }}
      role="alert"
      testId="library-failed"
    />
  )
}

export function NothingFound({
  query,
  communityMatches = 0,
  onSeeCommunity,
  onClear,
}: {
  query: string
  /** How many lessons on Community match, when looking in Yours. */
  communityMatches?: number
  onSeeCommunity?: () => void
  onClear: () => void
}) {
  const words = truncateSearchQuote(query)
  const elsewhere = communityMatches > 0 && onSeeCommunity
  return (
    <StateBlock
      art="search"
      title={words ? `No Lessons Match "${words}"` : 'No Lessons Match These Filters'}
      description={elsewhere ? `${communityMatches} on Community ${communityMatches === 1 ? 'does' : 'do'}.` : undefined}
      primaryAction={
        elsewhere
          ? { label: 'See on Community', onClick: onSeeCommunity, variant: 'outline', testId: 'library-see-community' }
          : { label: 'Show All Lessons', onClick: onClear, variant: 'outline', testId: 'library-clear-filter' }
      }
      testId="library-nothing-found"
    />
  )
}
