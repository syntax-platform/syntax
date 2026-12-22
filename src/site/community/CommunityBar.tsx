import { useEffect, useState, type ReactNode, type RefObject } from 'react'
import { ChevronLeft } from 'lucide-react'
import { SearchBox } from '../ui/searchBox'
import { useLink } from './CommunityCards'
import { useCommunity } from './communityHost'
import { CommunityPlaces } from './CommunityPlaces'
import type { CommunityPlace, CommunityScreen } from './communityPath'

const PLACE_OF = { course: 'courses', bundle: 'bundles', maker: 'makers' } as const
const ALL = { discover: 'Discover', courses: 'All Courses', bundles: 'All Bundles', makers: 'All Makers' } as const
const SEARCH = { discover: 'Search Community', courses: 'Search Courses', bundles: 'Search Bundles', makers: 'Search Makers' } as const

export const placeOf = (screen: CommunityScreen | null): CommunityPlace =>
  !screen ? 'discover' : screen.kind === 'place' ? screen.view : PLACE_OF[screen.kind]

/**
 * The one row over every Community screen: what you look for (or, on the website, the way back to the list), Community's tabs, and
 * the way to the website. Inside Syntax the tabs are the only bar held at the top while the page scrolls: the site's
 * bar and Settings' go up with the page (N155). `edge` marks where it stands, for the scroll a new screen opens at.
 * On the website its own bar holds the tabs, so this row has none and is not held.
 */
export function CommunityBar({ screen, query, onQuery, end, tabs, edge }: {
  screen: CommunityScreen | null
  query: string
  onQuery: (next: string) => void
  end?: ReactNode
  tabs: boolean
  edge: RefObject<HTMLSpanElement | null>
}) {
  const { paths } = useCommunity()
  const link = useLink()
  const view = placeOf(screen)
  const [stuck, setStuck] = useState(false)

  useEffect(() => {
    if (!tabs) return
    const root = document.documentElement
    root.dataset.communityBar = ''
    return () => {
      delete root.dataset.communityBar
    }
  }, [tabs])

  // Held at the top, a short fade under the bar lets the page slide away softly. A marker just above it says when,
  // so nothing is measured while scrolling.
  useEffect(() => {
    const marker = edge.current
    if (!tabs || !marker || typeof IntersectionObserver === 'undefined') return
    const watch = new IntersectionObserver(([entry]) => entry && setStuck(!entry.isIntersecting && entry.boundingClientRect.top < 1))
    watch.observe(marker)
    return () => watch.disconnect()
  }, [tabs, edge])

  return (
    <>
      <span ref={edge} className="cp-edge" aria-hidden="true" />
      <div className="cp-bar" data-tabs={tabs || undefined} data-stuck={stuck || undefined}>
        {tabs && <div className="cp-bar-tabs"><CommunityPlaces className="cp-tabs" view={view} /></div>}
        <div className="cp-bar-row">
          <div className="cp-bar-look">
            {screen?.kind === 'place' ? (
              <SearchBox value={query} onChange={onQuery} label={SEARCH[view]} testId="community-search" />
            ) : !tabs && (
              <a className="cp-back" {...link(paths.place(view))} data-testid="community-back">
                <ChevronLeft size={18} strokeWidth={2.2} aria-hidden="true" />
                {ALL[view]}
              </a>
            )}
          </div>
          {end && <div className="cp-bar-end">{end}</div>}
        </div>
      </div>
    </>
  )
}
