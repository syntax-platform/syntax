import { StateBlock } from '../ui/state'

/** Says what happened and gives one way forward. */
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
