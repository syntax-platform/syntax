import { ChevronRight, Compass } from 'lucide-react'
import { Key } from '../ui/key'

/** Where more lessons are: Community, in Settings. One clear sign and its name; the compass turns under the pointer. */
export function BrowseAllButton({ onPress }: { onPress: () => void }) {
  return (
    <Key size="small" width="words" tone="quiet" className="sx-browse-all" aria-label="Browse All" data-testid="library-browse-all" onClick={onPress}>
      <Compass className="sx-browse-all-sign" size={18} strokeWidth={2.2} aria-hidden="true" />
      <span className="sx-browse-all-words">Browse All</span>
      <ChevronRight className="sx-browse-all-go" size={17} strokeWidth={2.2} aria-hidden="true" />
    </Key>
  )
}
