import { useEffect } from 'react'
import { logWarn } from '../core/log'
import { StateBlock } from '../ui/state'
import { CommunityBrowser } from './CommunityBrowser'
import { CommunityBundlePage, CommunityLessonPage, CommunityMakerPage } from './CommunityItems'
import { CommunityPlaces } from './CommunityPlaces'
import { parseCommunityPath, type CommunityPlace } from './communityPath'
import { useCommunity, type CommunityProps } from './useCommunity'
import './community.css'

const PLACE_WORDS: Record<CommunityPlace, { title: string; line: string }> = {
  discover: { title: 'Community', line: 'Find something to learn, and add it to your Library.' },
  lessons: { title: 'Lessons', line: 'Every lesson anyone can add.' },
  bundles: { title: 'Bundles', line: 'Lessons that belong together, added in one press.' },
  makers: { title: 'Makers', line: 'The people behind the lessons.' },
}

const ITEM_PAGES = { lesson: CommunityLessonPage, bundle: CommunityBundlePage, maker: CommunityMakerPage }

/** Syntax Community: a site of its own inside Syntax, as Syntax Create is, with a page for everything on it (N94). */
export function CommunitySite({ path, ...props }: CommunityProps & { path: string }) {
  const community = useCommunity(props)
  const screen = parseCommunityPath(path)
  const missing = screen === null || (community.failed && screen.kind !== 'place')
  useEffect(() => {
    if (missing) logWarn('community', 'community.page_missing', 'A Community page could not be shown.', { path })
  }, [missing, path])

  if (screen === null) return null
  if (screen.kind !== 'place') {
    if (community.failed) {
      return (
        <StateBlock
          art="failed"
          title="Community Could Not Be Shown"
          description="Your own lessons are safe. Try again, and if it still fails, reload the page."
          primaryAction={{ label: 'Try Again', onClick: community.tryAgain }}
          role="alert"
          testId="community-failed"
        />
      )
    }
    const Item = ITEM_PAGES[screen.kind]
    return <Item key={screen.id} id={screen.id} community={community} {...props} />
  }
  const words = PLACE_WORDS[screen.view]
  return (
    <div className="sx-community-site" data-testid="page-community" data-view={screen.view}>
      <header className="sx-community-site-head">
        <h1>{words.title}</h1>
        <p>{words.line}</p>
      </header>
      <CommunityPlaces className="sx-community-places-phone" view={screen.view} onNavigate={props.onNavigate} />
      <CommunityBrowser key={screen.view} view={screen.view} {...props} />
    </div>
  )
}
