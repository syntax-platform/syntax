import { StateBlock } from '../ui/state'
import { truncateSearchQuote } from './libraryModel'

/** Each state says what happened and gives one way forward. */

export function UnreadableLibrary({ onTryAgain }: { onTryAgain: () => void }) {
  return (
    <StateBlock
      art="failed"
      title="Your Courses Could Not Be Read"
      description="They are still saved. This browser is not letting Syntax see them, so check that it allows saved data for this website."
      primaryAction={{ label: 'Try Again', onClick: onTryAgain }}
      role="alert"
      testId="library-failed"
    />
  )
}

export function NothingFound({ query, onClear }: { query: string; onClear: () => void }) {
  const words = truncateSearchQuote(query)
  return (
    <StateBlock
      art="search"
      title={words ? `No Courses Match "${words}"` : 'No Courses Match These Filters'}
      primaryAction={{ label: 'Show All Courses', onClick: onClear, testId: 'library-clear-filter' }}
      testId="library-nothing-found"
    />
  )
}
