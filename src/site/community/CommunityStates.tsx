import { StateBlock } from '../ui/state'
import { useCommunity } from './communityHost'

export function CommunityFailed() {
  const { tryAgain } = useCommunity()
  return (
    <StateBlock
      art="failed"
      title="Community Could Not Be Shown"
      description="Your own lessons are safe. Try again, and if it still fails, reload the page."
      primaryAction={{ label: 'Try Again', onClick: tryAgain, variant: 'outline', testId: 'community-try-again' }}
      role="alert"
      testId="community-failed"
    />
  )
}

export function CommunityMissing({ what }: { what: string }) {
  const { go, paths } = useCommunity()
  return (
    <StateBlock
      art="not-found"
      title={`This ${what} Is Not on Community`}
      description="It may have been taken down, or the link may be wrong."
      primaryAction={{ label: 'See Community', onClick: () => go(paths.place('discover')), testId: 'community-missing-back' }}
      testId="community-missing"
    />
  )
}
