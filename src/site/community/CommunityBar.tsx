import { useEffect, useState, type RefObject } from 'react'
import { useAccountState } from '../account/accountState'
import { SearchBox } from '../ui/searchBox'
import { CommunityPlaces } from './CommunityPlaces'
import type { CommunityPlace, CommunityScreen } from './communityPath'

const PLACE_OF = { course: 'courses', bundle: 'bundles', maker: 'makers' } as const
const SEARCH = { discover: 'Search Community', courses: 'Search Courses', bundles: 'Search Bundles', makers: 'Search Makers' } as const

export const placeOf = (screen: CommunityScreen | null): CommunityPlace =>
  !screen ? 'discover' : screen.kind === 'place' ? screen.view : PLACE_OF[screen.kind]

/** Community's tabs and what you look for, held under the site's bar while the page scrolls. `edge` marks where it stands, for the scroll a new screen opens at. */
export function CommunityBar({ screen, query, onQuery, edge }: {
  screen: CommunityScreen | null
  query: string
  onQuery: (next: string) => void
  edge: RefObject<HTMLSpanElement | null>
}) {
  const view = placeOf(screen)
  // Signed in, the site's own bar has the search.
  const signedIn = Boolean(useAccountState().account)
  const [stuck, setStuck] = useState(false)

  // Held under the site's bar, a short fade under it lets the page slide away softly. A marker just above it says when,
  // so nothing is measured while scrolling.
  useEffect(() => {
    const marker = edge.current
    if (!marker || typeof IntersectionObserver === 'undefined') return
    const bar = parseFloat(getComputedStyle(marker).scrollMarginTop) || 0
    const watch = new IntersectionObserver(([entry]) => entry && setStuck(!entry.isIntersecting && entry.boundingClientRect.top <= bar), { rootMargin: `${-bar}px 0px 0px` })
    watch.observe(marker)
    return () => watch.disconnect()
  }, [edge])

  return (
    <>
      <span ref={edge} className="cp-edge" aria-hidden="true" />
      <div className="cp-bar" data-view={view} data-stuck={stuck || undefined} data-search-above={signedIn || undefined}>
        <div className="cp-bar-tabs"><CommunityPlaces className="cp-tabs" view={view} /></div>
        <div className="cp-bar-row">
          <div className="cp-bar-look">
            {screen?.kind === 'place' && <SearchBox value={query} onChange={onQuery} label={SEARCH[view]} testId="community-search" />}
          </div>
        </div>
      </div>
    </>
  )
}
