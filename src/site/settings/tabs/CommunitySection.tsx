import { ArrowUpRight } from 'lucide-react'
import { CommunityHostProvider } from '../../community/communityHost'
import { CommunityScreens } from '../../community/CommunityScreens'
import { SETTINGS_COMMUNITY } from '../../community/communityPath'
import { useLibraryHost } from '../../community/useLibraryHost'
import { COMMUNITY_TAB, COMMUNITY_URL, openSite } from '../../core/addresses'
import { Key } from '../../ui/key'
import type { SettingsPageProps } from './SettingsPage'

/**
 * Community inside Settings, where Browse All on the Library leads (N89, N94): the same screens as the Community
 * website, adding straight to the Library, with the way to the website itself.
 */
export function CommunitySection({ path = '/settings/community', onNavigate, onNotice, samples }: SettingsPageProps) {
  const host = useLibraryHost({ onNavigate, onNotice, samples })
  const openCommunity = (
    <Key
      size="small"
      width="words"
      tone="quiet"
      className="sx-open-community"
      href={COMMUNITY_URL}
      target={COMMUNITY_TAB}
      aria-label="Open Community"
      data-testid="community-open-site"
      onClick={event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey) return
        event.preventDefault()
        openSite(COMMUNITY_URL, COMMUNITY_TAB)
      }}
    >
      <span className="sx-open-community-words">Open Community</span>
      <ArrowUpRight size={17} strokeWidth={2.2} aria-hidden="true" />
    </Key>
  )
  return (
    <div className="sx-set-community" data-testid="settings-community">
      <CommunityHostProvider value={host}>
        <CommunityScreens screen={SETTINGS_COMMUNITY.parse(path)} end={openCommunity} />
      </CommunityHostProvider>
    </div>
  )
}
