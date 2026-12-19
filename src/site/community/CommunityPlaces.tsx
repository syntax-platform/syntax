import { CapsuleControl } from '../components/capsule/CapsuleControl'
import { useCommunity } from './communityHost'
import { COMMUNITY_PLACES, type CommunityPlace } from './communityPath'

/** Community's own tabs. */
export function CommunityPlaces({ view, className }: { view: CommunityPlace | null; className?: string }) {
  const { go, paths } = useCommunity()
  return (
    <CapsuleControl
      className={className}
      choices={COMMUNITY_PLACES.map(place => ({ value: place.view, label: place.label }))}
      value={view}
      onChange={next => go(paths.place(next))}
      ariaLabel="Community"
    />
  )
}
