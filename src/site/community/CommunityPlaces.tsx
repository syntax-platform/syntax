import { CapsuleControl } from '../components/capsule/CapsuleControl'
import { COMMUNITY_PLACES, type CommunityPlace } from './communityPath'

/** Community's own tabs: in the bar on a desk, under the title on a phone. */
export function CommunityPlaces({ view, onNavigate, className }: { view: CommunityPlace | null; onNavigate: (path: string) => void; className?: string }) {
  return (
    <CapsuleControl
      className={className}
      choices={COMMUNITY_PLACES.map(place => ({ value: place.view, label: place.label }))}
      value={view}
      onChange={next => onNavigate(COMMUNITY_PLACES.find(place => place.view === next)!.path)}
      ariaLabel="Community"
    />
  )
}
