import { memo, useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Check, ChevronRight, Copy, Flame, FlaskConical, Info, ShieldCheck, Wrench } from 'lucide-react'
import { MenuPanel } from '../../ui/menu'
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

type Tone = 'stable' | 'beta' | 'alpha' | 'dev'

const LOOKS: Record<Tone, { badge: string; tagline: string; about: string; Icon: typeof Flame }> = {
  alpha: {
    badge: 'Alpha',
    tagline: 'Every change, minutes after it is made. Expect it to break.',
    about: 'Every change, minutes after it is made. It breaks often.',
    Icon: Flame,
  },
  beta: {
    badge: 'Beta',
    tagline: 'The Syntax everybody uses while we build towards 1.0.',
    about: 'What everybody uses. A new one comes about once a day.',
    Icon: FlaskConical,
  },
  stable: {
    badge: 'Stable',
    tagline: 'Used on Beta first, then released to everybody.',
    about: 'What everybody uses. A new one comes about once a week.',
    Icon: ShieldCheck,
  },
  dev: {
    badge: 'Dev',
    tagline: 'Syntax on this computer, with test data of its own.',
    about: 'Only on this computer.',
    Icon: Wrench,
  },
}

/**
 * Dedicated About screen under Settings -> About: channel showcase banner, copyable version & build chip,
 * the way into Alpha and out of it behind its (i), What's New, and open-source project links.
 */
export const AboutSection = memo(function AboutSection({ channel, onNavigate, onNotice, onSwitchNavigate }: AboutSectionProps) {
  const [copied, setCopied] = useState(false)
  const copyTimer = useRef<number | null>(null)
  const [choosing, setChoosing] = useState(false)
  const info = useRef<HTMLButtonElement>(null)
  const [copying, setCopying] = useState(false)
  /** Which press of Alpha still counts: closing the list meanwhile takes it back. */
  const press = useRef(0)
  const tone: Tone = channel === 'local' ? 'dev' : channel
  const presentation = LOOKS[tone]
  const version = getVersionLabel()
  // Dev is no build: its code is only where this checkout stood when the server started.
  const commit = tone === 'dev' ? '' : getBuildCommit()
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
    setChoosing(false)
    setCopying(false)
  }

  // The browser's Back can bring this page back as it was left, with the list still open.
  useEffect(() => {
    const onShow = (event: PageTransitionEvent) => { if (event.persisted) stayHere() }
    window.addEventListener('pageshow', onShow)
    return () => window.removeEventListener('pageshow', onShow)
  }, [])

  // Neither way closes the list first: a sheet that closes takes a step back in history, and that cancels the page being opened.
  async function choose(next: Tone) {
    if (copying) return
    if (next === tone) return stayHere()
    if (next !== 'alpha') return leaveAlpha(onSwitchNavigate)
    const mine = ++press.current
    setCopying(true)
    try {
      await (await import('../../core/sync/copyToAlpha')).copyToAlpha()
    } catch (error) {
      logWarn('channel', 'channel.copy_failed', 'Your courses could not be copied to Alpha. They are safe here.', { reason: error instanceof Error ? error.message : 'unknown' })
    }
    if (press.current === mine) openAlpha(onSwitchNavigate)
  }

  const BadgeIcon = presentation.Icon
  const home: Tone = tone === 'alpha' ? 'beta' : tone

  return (
    <div className="sx-about-stack" data-testid="settings-about-section">
      <div className="sx-about-banner sx-about-hero" data-channel={tone} data-testid="about-channel-banner">
        <div className="sx-about-identity">
          <span className="sx-about-wordmark" role="img" aria-label="Syntax">
            <SyntaxWord />
          </span>
          <span className="sx-about-pill" data-testid="about-channel-pill">
            <BadgeIcon size={13} strokeWidth={2.3} aria-hidden="true" />
            <span>{presentation.badge}</span>
          </span>
        </div>
        <div className="sx-about-info">
          <button
            ref={info}
            type="button"
            className="sx-about-info-key sx-pressable"
            aria-label="Beta and Alpha"
            title="Beta and Alpha"
            aria-haspopup="menu"
            aria-expanded={choosing}
            data-testid="about-info"
            onClick={() => (choosing ? stayHere() : setChoosing(true))}
          >
            <Info size={20} strokeWidth={2} aria-hidden="true" />
          </button>
          <MenuPanel open={choosing} onClose={stayHere} anchorRef={info} initialFocus="panel" ariaLabel="Your Version" className="sx-about-versions" testId="about-versions">
            {([home, 'alpha'] as const).map(each => {
              const { badge, about, Icon } = LOOKS[each]
              const moving = copying && each === 'alpha'
              return (
                <button key={each} type="button" role="menuitemradio" aria-checked={each === tone} aria-busy={moving || undefined} className="sx-menu-item sx-about-version" data-tone={each} data-testid={`use-${each}`} onClick={() => void choose(each)}>
                  <span className="sx-about-version-mark" aria-hidden="true"><Icon size={18} strokeWidth={2.2} /></span>
                  <span className="sx-about-version-words">
                    <span>{badge}</span>
                    <span>{moving ? 'Copying your courses, then opening Alpha.' : about}</span>
                  </span>
                  {each === tone ? <Check className="sx-about-version-here" size={18} strokeWidth={2.4} aria-hidden="true" /> : null}
                </button>
              )
            })}
            <p className="sx-about-versions-note">
              {tone === 'alpha' ? 'You are working on a copy. Your real courses and progress are safe on Beta.' : 'Alpha opens a copy of your courses and progress. The real ones stay safe here.'}
            </p>
          </MenuPanel>
        </div>
        <p className="sx-about-tagline">{presentation.tagline}</p>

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
