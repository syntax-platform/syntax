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
  return (
    <div className="sx-set-community" data-testid="settings-community">
      <div className="sx-set-community-head">
        <p>Find something to learn, and add it to your Library.</p>
        <Key
          size="small"
          width="words"
          tone="quiet"
          href={COMMUNITY_URL}
          target={COMMUNITY_TAB}
          data-testid="community-open-site"
          onClick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey) return
            event.preventDefault()
            openSite(COMMUNITY_URL, COMMUNITY_TAB)
          }}
        >
          Open Community
          <ArrowUpRight size={17} strokeWidth={2.2} aria-hidden="true" />
        </Key>
      </div>
      <CommunityHostProvider value={host}>
        <CommunityScreens screen={SETTINGS_COMMUNITY.parse(path)} />
      </CommunityHostProvider>
    </div>
  )
}
