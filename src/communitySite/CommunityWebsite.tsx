import { ArrowUpRight } from 'lucide-react'
import { useEffect, useSyncExternalStore } from 'react'
import { CommunityHostProvider } from '../site/community/communityHost'
import { CommunityPlaces } from '../site/community/CommunityPlaces'
import { CommunityScreens } from '../site/community/CommunityScreens'
import { COMMUNITY_PLACES } from '../site/community/communityPath'
import { SyntaxMark } from '../site/components/SyntaxMark'
import { APP_TAB, APP_URL, openSite } from '../site/core/addresses'
import { useColorMode } from '../site/core/theme/colorMode'
import { SiteToaster } from '../site/notice/SiteToaster'
import { Key } from '../site/ui/key'
import { useWebsiteHost, WEBSITE_COMMUNITY } from './useWebsiteHost'
import './communityWebsite.css'

const readPath = () => window.location.hash.replace(/^#/, '') || '/'
const watchPath = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

function go(path: string) {
  window.location.hash = path
  window.scrollTo({ top: 0 })
}

/** Syntax Community, the website: the mark, its four places, the way to Syntax, and the screen for the address. */
export function CommunityWebsite() {
  useColorMode()
  const path = useSyncExternalStore(watchPath, readPath)
  const screen = WEBSITE_COMMUNITY.parse(path)
  const host = useWebsiteHost(go)
  const place = screen?.kind === 'place' ? COMMUNITY_PLACES.find(item => item.view === screen.view)! : null

  useEffect(() => {
    document.title = place ? `${place.label} · Syntax Community` : 'Syntax Community'
  }, [place])

  return (
    <CommunityHostProvider value={host}>
      <div className="sx-website" data-testid="community-website">
        <header className="sx-website-bar">
          <SyntaxMark label="Community" targetPath="/" onNavigate={go} />
          <CommunityPlaces className="sx-website-places" view={place?.view ?? null} />
          <Key
            size="small"
            width="words"
            tone="quiet"
            href={APP_URL}
            target={APP_TAB}
            className="sx-website-app"
            aria-label="Open Syntax"
            data-testid="community-open-syntax"
            onClick={event => {
              if (event.metaKey || event.ctrlKey || event.shiftKey) return
              event.preventDefault()
              openSite(APP_URL, APP_TAB)
            }}
          >
            <span className="sx-website-app-open">Open </span>Syntax
            <ArrowUpRight size={17} strokeWidth={2.2} aria-hidden="true" />
          </Key>
        </header>
        <main className="sx-website-main">
          {place && <h1 className="sx-website-title">{place.view === 'discover' ? 'Find Something to Learn' : place.label}</h1>}
          <CommunityScreens screen={screen} />
        </main>
        <SiteToaster />
      </div>
    </CommunityHostProvider>
  )
}
