import { ChevronRight, Compass } from 'lucide-react'

/**
 * Where more courses are: Community, in Settings. A flat pill on the page's quiet grey, like the plates of the profile
 * menu: one clear sign and its name. The compass turns under the pointer.
 */
export function BrowseAllButton({ onPress }: { onPress: () => void }) {
  return (
    <button type="button" className="sx-browse-all" aria-label="Browse All" title="Browse All" data-testid="library-browse-all" onClick={onPress}>
      <Compass className="sx-browse-all-sign" size={18} strokeWidth={2.2} aria-hidden="true" />
      <span className="sx-browse-all-words">
        Browse<span className="sx-browse-all-more"> All</span>
      </span>
      <ChevronRight className="sx-browse-all-go" size={17} strokeWidth={2.2} aria-hidden="true" />
    </button>
  )
}
