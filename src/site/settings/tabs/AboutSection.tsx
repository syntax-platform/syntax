import { memo, useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Check, ChevronRight, Copy, Flame, FlaskConical, ShieldCheck, Wrench } from 'lucide-react'
import { Button } from '../../ui/action'
import { ConfirmDialog } from '../../ui/dialog'
import { WEBSITE_URL } from '../../core/addresses'
import { getBuildCommit } from '../../core/buildCommit'
import { SyntaxWord } from '../../components/SyntaxWord'
import { type SyntaxChannel } from '../../core/channel'
import { getVersionLabel, leaveAlpha, openAlpha } from '../../core/channelPreference'
import { copyText } from '../../core/copyText'
import { logWarn } from '../../core/log'
import { Row, RowList } from '../../ui/page'
import { latestChangeForChannel } from '../../whatsNew/changes'
import { Card as Section } from './Card'

const openMark = <ChevronRight size={18} strokeWidth={2} aria-hidden="true" />
const externalMark = <ArrowUpRight size={17} strokeWidth={2} aria-hidden="true" />
const GITHUB_URL = 'https://github.com/syntax-platform/syntax'

export interface AboutSectionProps {
  channel: SyntaxChannel
  onNavigate: (path: string) => void
  onNotice?: (message: string) => void
  /** Where opening or leaving Alpha goes instead of leaving the page; tests use it. */
  onSwitchNavigate?: (url: string) => void
}

interface Look { tone: 'stable' | 'beta' | 'alpha' | 'dev'; badge: string; tagline: string; about: string }

function lookOf(channel: SyntaxChannel): Look {
  if (channel === 'alpha') {
    return {
      tone: 'alpha',
      badge: 'Alpha',
      tagline: 'Every change, minutes after it is made. Expect it to break.',
      about: 'You are working on a copy. Your real courses and progress are safe on Beta.',
    }
  }
  if (channel === 'dev' || channel === 'local') {
    return { tone: 'dev', badge: 'Dev', tagline: 'Syntax on this computer, with test data of its own.', about: 'Only on this computer.' }
  }
  if (channel === 'stable') {
    return { tone: 'stable', badge: 'Stable', tagline: 'Used on Beta first, then released to everybody.', about: 'A new one comes about once a week.' }
  }
  return {
    tone: 'beta',
    badge: 'Beta',
    tagline: 'The Syntax everybody uses while we build towards 1.0.',
    about: 'A new one comes about once a day, after it was tried on Alpha.',
  }
}

/**
 * Dedicated About screen under Settings -> About: channel showcase banner, copyable version & build chip,
 * the way into Alpha and out of it, What's New, and open-source project links.
 */
export const AboutSection = memo(function AboutSection({ channel, onNavigate, onNotice, onSwitchNavigate }: AboutSectionProps) {
  const [copied, setCopied] = useState(false)
  const copyTimer = useRef<number | null>(null)
  const [asking, setAsking] = useState(false)
  const [copying, setCopying] = useState(false)
  /** Which press of Use Alpha Anyway still counts: staying on Beta meanwhile takes it back. */
  const press = useRef(0)
  const presentation = lookOf(channel)
  const version = getVersionLabel()
  // Dev is no build: its code is only where this checkout stood when the server started.
  const commit = presentation.tone === 'dev' ? '' : getBuildCommit()
  const shortCommit = commit ? commit.slice(0, 7) : ''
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

  function stayHere() {
    press.current += 1
    setAsking(false)
    setCopying(false)
  }

  async function goToAlpha() {
    if (copying) return
    const mine = ++press.current
    setCopying(true)
    try {
      await (await import('../../core/sync/copyToAlpha')).copyToAlpha()
    } catch (error) {
      logWarn('channel', 'channel.copy_failed', 'Your courses could not be copied to Alpha. They are safe here.', { reason: error instanceof Error ? error.message : 'unknown' })
    }
    if (press.current !== mine) return
    stayHere()
    openAlpha(onSwitchNavigate)
  }

  const BadgeIcon =
    presentation.tone === 'beta'
      ? FlaskConical
      : presentation.tone === 'alpha'
        ? Flame
        : presentation.tone === 'dev'
          ? Wrench
          : ShieldCheck

  return (
    <div className="sx-about-stack" data-testid="settings-about-section">
      <div className="sx-about-banner sx-about-hero" data-channel={presentation.tone} data-testid="about-channel-banner">
        <div className="sx-about-banner-main">
          <div className="sx-about-identity">
            <span className="sx-about-wordmark" role="img" aria-label="Syntax">
              <SyntaxWord />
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

      <Section title="Your Version" testId="settings-about-channel-card">
        <RowList>
          <Row
            title={`Syntax ${presentation.badge}`}
            meta={presentation.about}
            testId="settings-channel-row"
            end={channel === 'alpha'
              ? <Button variant="outline" size="compact" data-testid="leave-alpha" onClick={() => leaveAlpha(onSwitchNavigate)}>Back to Beta</Button>
              : <Button variant="quiet" size="compact" data-testid="use-alpha" onClick={() => setAsking(true)}>Use Alpha</Button>}
          />
        </RowList>
      </Section>
      <ConfirmDialog
        open={asking}
        title="Alpha Breaks"
        body="Nobody has tried these changes yet. Pages will break, and what you do there can be lost. Alpha gets a copy of your courses and progress. The real ones stay safe on Beta."
        confirmLabel={copying ? 'Copying Your Courses' : 'Use Alpha Anyway'}
        confirmTone="danger"
        cancelLabel="Stay on Beta"
        testId="alpha-warning"
        onCancel={stayHere}
        onConfirm={() => void goToAlpha()}
      />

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
})
