import { CapsuleControl } from '../ui/tabs/CapsuleControl'
import { useCommunity } from './communityHost'
import { COMMUNITY, COMMUNITY_PLACES, type CommunityPlace } from './communityPath'

/** Community's own tabs. */
export function CommunityPlaces({ view, className }: { view: CommunityPlace | null; className?: string }) {
  const { go } = useCommunity()
  return (
    <CapsuleControl
      className={className}
      choices={COMMUNITY_PLACES.map(place => ({ value: place.view, label: place.label }))}
      value={view}
      onChange={next => go(COMMUNITY.place(next))}
      ariaLabel="Community"
    />
  )
}
