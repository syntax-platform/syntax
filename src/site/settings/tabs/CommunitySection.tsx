import { ExternalLink } from 'lucide-react'
import { CommunityBrowser } from '../../library/CommunityBrowser'
import { openCommunityWindow } from '../../library/CommunityWindow'
import { Key } from '../../ui/key'
import type { SettingsPageProps } from './SettingsPage'

/** Community inside Settings, where Browse All on the Library leads, with a way out to its full window (N89). */
export function CommunitySection({ onNavigate, onNotice, samples }: SettingsPageProps) {
  return (
    <div className="sx-set-community" data-testid="settings-community">
      <div className="sx-set-community-head">
        <p>Lessons and bundles anyone can add to their Library.</p>
        <Key size="small" width="words" tone="quiet" data-testid="community-open-window" onClick={() => openCommunityWindow(onNavigate)}>
          <ExternalLink size={16} strokeWidth={2.2} aria-hidden="true" />
          Open Full Window
        </Key>
      </div>
      <CommunityBrowser onNavigate={onNavigate} onNotice={onNotice} samples={samples} />
    </div>
  )
}
