import { ArrowLeft } from 'lucide-react'
import { AiActivityButton } from '../ai/AiActivityButton'
import { CommunityPlaces } from '../community/CommunityPlaces'
import { parseCommunityPath } from '../community/communityPath'
import { Button, IconButton } from '../ui/action'
import { readReturn, type SubSite } from './returnPath'
import type { RouteState } from './routeState'
import { SiteMenu, type SiteMenuModel } from './SiteMenu'

/** The bar of a part of Syntax with a name of its own, Syntax Create and Syntax Community: its name, and one way back. */
export const SUB_SITE_NAMES: Record<SubSite, string> = { create: 'Create', community: 'Community' }

export function subSiteOf(route: RouteState): SubSite | null {
  return route.area === 'create' || route.area === 'community' ? route.area : null
}

export function SubSiteDeskNav({ site, route, onNavigate }: { site: SubSite; route: RouteState; onNavigate: (path: string) => void }) {
  const back = readReturn(site)
  const screen = site === 'community' ? parseCommunityPath(route.cleanPath) : null
  return (
    <div className="sx-sub-site-nav">
      <Button variant="outline" className="sx-back-bubble" aria-label={`Back to ${back.label}`} data-testid={`${site}-back`} onClick={() => onNavigate(back.path)}>
        <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
        <span className="sx-back-bubble-label">{back.label}</span>
      </Button>
      {screen && <CommunityPlaces view={screen.kind === 'place' ? screen.view : null} onNavigate={onNavigate} />}
    </div>
  )
}

export function SubSitePhoneBar({
  site,
  route,
  onNavigate,
  menu,
}: {
  site: SubSite
  route: RouteState
  onNavigate: (path: string) => void
  menu?: SiteMenuModel
}) {
  const screen = site === 'community' ? parseCommunityPath(route.cleanPath) : null
  // From something on Community, Back is Community; from Community itself, and from Create, it is where you came from.
  const back = screen && screen.kind !== 'place' ? { path: '/community', label: 'Community' } : readReturn(site)
  return (
    <div className="sx-phone-header-shell" data-testid="phone-top-bar">
      <header className="sx-phone-top-bar">
        <IconButton className="sx-phone-back-btn" aria-label={`Back to ${back.label}`} data-testid={`${site}-phone-back`} onClick={() => onNavigate(back.path)}>
          <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
        </IconButton>
        <span className="sx-phone-top-title">
          Syntax <span className="sx-create-trail sx-mark-rainbow">{SUB_SITE_NAMES[site]}</span>
        </span>
        {menu && <SiteMenu {...menu} onNavigate={onNavigate} path={route.cleanPath} placement="phone" />}
        <AiActivityButton onNavigate={onNavigate} placement="phone" />
      </header>
    </div>
  )
}
