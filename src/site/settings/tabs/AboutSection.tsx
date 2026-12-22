import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Check, ChevronRight, Copy, FlaskConical, ShieldCheck, Wrench } from 'lucide-react'
import { CapsuleControl } from '../../components/capsule/CapsuleControl'
import { getBuildCommit } from '../../components/SyntaxMark'
import { WEBSITE_URL } from '../../core/addresses'
import { type SyntaxChannel } from '../../core/channel'
import {
  getVersionLabel,
  readChannelPreference,
  switchChannel,
  type PreferredChannel,
} from '../../core/channelPreference'
import { copyText } from '../../core/copyText'
import { Row, RowList } from '../../ui/page'
import { latestChangeForChannel } from '../../whatsNew/changes'
import { Card as Section } from './Card'

const CHANNEL_CHOICES: readonly { value: PreferredChannel; label: string }[] = [
  { value: 'stable', label: 'Stable' },
  { value: 'beta', label: 'Beta' },
]

const openMark = <ChevronRight size={18} strokeWidth={2} aria-hidden="true" />
const externalMark = <ArrowUpRight size={17} strokeWidth={2} aria-hidden="true" />
const GITHUB_URL = 'https://github.com/syntax-platform/syntax'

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
  tagline: string
  channelMeta: string
  environmentName: string
} {
  if (channel === 'beta') {
    return {
      tone: 'beta',
      badge: 'Beta',
      tagline: 'Early builds with the newest changes. Visiting Syntax always brings you here while Beta is selected.',
      channelMeta: 'You are on Beta. Opening Syntax always redirects here. Switch back to Stable anytime.',
      environmentName: 'beta.syntax1.one · Shared Syntax account',
    }
  }
  if (channel === 'dev' || channel === 'local') {
    return {
      tone: 'dev',
      badge: 'Dev',
      tagline: 'Local development build running on this device with isolated test data.',
      channelMeta: 'You are on local Dev. Choosing Stable or Beta opens the hosted site for that channel.',
      environmentName: 'Local Dev · Isolated test server',
    }
  }
  return {
    tone: 'stable',
    badge: 'Stable',
    tagline: 'Tested releases, built for calm, everyday interactive learning.',
    channelMeta: 'Switch to Beta to test upcoming builds early. Visiting Syntax will redirect to Beta automatically.',
    environmentName: 'app.syntax1.one · Production server',
  }
}

/**
 * Dedicated About screen under Settings -> About: channel showcase banner, copyable version & build chip,
 * release channel switching (Stable / Beta), What's New, and open-source project links.
 */
export function AboutSection({ channel, onNavigate, onNotice, onSwitchNavigate }: AboutSectionProps) {
  const [copied, setCopied] = useState(false)
  const copyTimer = useRef<number | null>(null)
  const presentation = channelPresentation(channel)
  const version = getVersionLabel()
  // Dev is no build: its code is only where this checkout stood when the server started.
  const commit = presentation.tone === 'dev' ? '' : getBuildCommit()
  const shortCommit = commit ? commit.slice(0, 7) : ''
  const activeChannelChoice: PreferredChannel =
    channel === 'beta' ? 'beta' : channel === 'stable' ? 'stable' : readChannelPreference()
  const latestUpdate = latestChangeForChannel(channel)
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
    <div className="sx-about-stack" data-testid="settings-about-section">
      <div className="sx-about-banner sx-about-hero" data-channel={presentation.tone} data-testid="about-channel-banner">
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

      <Section title="Release Channel" testId="settings-about-channel-card">
        <RowList>
          <Row
            title="Channel"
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
            title="Environment"
            meta={presentation.environmentName}
            end={
              <span className="sx-about-env-mono">
                {version}
                {shortCommit ? ` (${shortCommit})` : ''}
              </span>
            }
            testId="settings-about-environment"
          />
        </RowList>
      </Section>

      <Section title="Updates and Project" testId="settings-about-links-card">
        <RowList>
          <Row
            title="What's New"
            meta={whatsNewMeta}
            href="/whats-new"
            onPress={() => onNavigate('/whats-new')}
            end={openMark}
            testId="settings-whats-new"
          />
          <Row
            title="Syntax Website and Docs"
            meta="Guides for learners, course authors, and builders"
            href={WEBSITE_URL}
            end={externalMark}
            testId="settings-about-website"
          />
          <Row
            title="Open Source on GitHub"
            meta="Source code, releases, and third-party notices"
            href={GITHUB_URL}
            end={externalMark}
            testId="settings-about-github"
          />
        </RowList>
      </Section>
    </div>
  )
}
