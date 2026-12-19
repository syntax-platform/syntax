import { ArrowUpRight } from 'lucide-react'
import { CommunityBrowser } from '../../community/CommunityBrowser'
import { pressLink } from '../../ui/page'
import { Key } from '../../ui/key'
import type { SettingsPageProps } from './SettingsPage'

/** Community inside Settings, where Browse All on the Library leads, with the way to the Community site itself (N89, N94). */
export function CommunitySection({ onNavigate, onNotice, samples }: SettingsPageProps) {
  return (
    <div className="sx-set-community" data-testid="settings-community">
      <div className="sx-set-community-head">
        <p>Find something to learn, and add it to your Library.</p>
        <Key
          size="small"
          width="words"
          tone="quiet"
          href="#/community"
          data-testid="community-open-site"
          onClick={event => pressLink(event, () => onNavigate('/community'))}
        >
          Open Community
          <ArrowUpRight size={17} strokeWidth={2.2} aria-hidden="true" />
        </Key>
      </div>
      <CommunityBrowser onNavigate={onNavigate} onNotice={onNotice} samples={samples} />
    </div>
  )
}
