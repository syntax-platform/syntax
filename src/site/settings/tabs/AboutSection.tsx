import { useEffect, useRef, useState } from 'react'
import { Check, ChevronRight, Copy, FlaskConical, ShieldCheck, Wrench } from 'lucide-react'
import { CapsuleControl } from '../../components/capsule/CapsuleControl'
import { getBuildCommit } from '../../components/SyntaxMark'
import { type SyntaxChannel } from '../../core/channel'
import {
  getVersionLabel,
  readChannelPreference,
  switchChannel,
  type PreferredChannel,
} from '../../core/channelPreference'
import { copyText } from '../../core/copyText'
import { Row, RowList } from '../../ui/page'
import { CHANGES } from '../../whatsNew/changes'
import { Card as Section } from './Card'

const CHANNEL_CHOICES: readonly { value: PreferredChannel; label: string }[] = [
  { value: 'stable', label: 'Stable' },
  { value: 'beta', label: 'Beta' },
]

const openMark = <ChevronRight size={18} strokeWidth={2} aria-hidden="true" />

export interface AboutSectionProps {
  channel: SyntaxChannel
  onNavigate: (path: string) => void
  onNotice?: (message: string) => void
  /** Override navigation in tests. */
  onSwitchNavigate?: (url: string) => void
}

function channelPresentation(channel: SyntaxChannel): {
  tone: 'stable' | 'beta' | 'dev'
  badge: string
  headline: string
  tagline: string
  channelMeta: string
} {
  if (channel === 'beta') {
    return {
      tone: 'beta',
      badge: 'Beta',
      headline: 'Syntax Beta',
      tagline: 'Early access to new builds. Visiting Syntax always brings you here.',
      channelMeta: 'You are on Beta. Opening Syntax always redirects here. Switch back to Stable anytime.',
    }
  }
  if (channel === 'dev' || channel === 'local') {
    return {
      tone: 'dev',
      badge: 'Dev',
      headline: 'Syntax Dev',
      tagline: 'Local development build running with isolated test data.',
      channelMeta: 'You are on local Dev. Picking Stable or Beta opens the hosted site for that channel.',
    }
  }
  return {
    tone: 'stable',
    badge: 'Stable',
    headline: 'Syntax',
    tagline: 'Tested releases, built for everyday learning.',
    channelMeta: 'Switch to Beta to try new features early. Visiting Syntax will redirect to Beta automatically.',
  }
}

/** About Syntax: the active channel and version in a signature banner, channel switching, and What's New. */
export function AboutSection({ channel, onNavigate, onNotice, onSwitchNavigate }: AboutSectionProps) {
  const [copied, setCopied] = useState(false)
  const copyTimer = useRef<number | null>(null)
  const presentation = channelPresentation(channel)
  const version = getVersionLabel()
  const commit = getBuildCommit()
  const shortCommit = commit ? commit.slice(0, 7) : ''
  const activeChannelChoice: PreferredChannel =
    channel === 'beta' ? 'beta' : channel === 'stable' ? 'stable' : readChannelPreference()
  const latestUpdate = CHANGES[0]
  const whatsNewMeta = latestUpdate?.version
    ? `Latest: ${latestUpdate.version} and recent improvements`
    : 'Recent updates and improvements'

  useEffect(
    () => () => {
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current)
    },
    [],
  )

  async function handleCopyVersion() {
    const summary = shortCommit
      ? `Syntax ${presentation.badge} ${version} (${shortCommit})`
      : `Syntax ${presentation.badge} ${version}`
    const result = await copyText(summary, 'about-version')
    if (result === 'copied') {
      setCopied(true)
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current)
      copyTimer.current = window.setTimeout(() => setCopied(false), 1800)
    } else {
      onNotice?.('Could not copy version info.')
    }
  }

  function handleChannelChange(next: PreferredChannel) {
    if (channel === next) return
    switchChannel(next, {
      keepHash: true,
      source: 'settings',
      navigate: onSwitchNavigate,
    })
  }

  const BadgeIcon =
    presentation.tone === 'beta'
      ? FlaskConical
      : presentation.tone === 'dev'
        ? Wrench
        : ShieldCheck

  return (
    <Section title="About" className="sx-set-card-about" testId="settings-about-section">
      <div className="sx-about-banner" data-channel={presentation.tone} data-testid="about-channel-banner">
        <div className="sx-about-banner-main">
          <div className="sx-about-identity">
            <span className="sx-about-wordmark">
              Syntax
              {presentation.tone !== 'stable' && (
                <span className="sx-about-channel-word">{presentation.badge}</span>
              )}
            </span>
            <span className="sx-about-pill" data-testid="about-channel-pill">
              <BadgeIcon size={13} strokeWidth={2.3} aria-hidden="true" />
              <span>{presentation.badge}</span>
            </span>
          </div>
          <p className="sx-about-tagline">{presentation.tagline}</p>
        </div>

        <button
          type="button"
          className="sx-about-build-chip sx-pressable"
          data-testid="about-version-chip"
          data-copied={copied || undefined}
          aria-label={`Copy version ${version}${shortCommit ? ` build ${shortCommit}` : ''}`}
          onClick={() => void handleCopyVersion()}
        >
          <span className="sx-about-build-text">
            {version}
            {shortCommit && <span className="sx-about-build-commit"> · {shortCommit}</span>}
          </span>
          {copied ? (
            <Check size={14} strokeWidth={2.5} aria-hidden="true" />
          ) : (
            <Copy size={14} strokeWidth={2} aria-hidden="true" />
          )}
        </button>
      </div>

      <RowList>
        <Row
          title="Release Channel"
          meta={presentation.channelMeta}
          testId="settings-channel-row"
          end={
            <CapsuleControl
              choices={CHANNEL_CHOICES}
              value={activeChannelChoice}
              onChange={handleChannelChange}
              ariaLabel="Release Channel"
              size="small"
              testId="settings-channel-switch"
            />
          }
        />
        <Row
          title="What's New"
          meta={whatsNewMeta}
          href="#/whats-new"
          onPress={() => onNavigate('/whats-new')}
          end={openMark}
          testId="settings-whats-new"
        />
      </RowList>
    </Section>
  )
}
