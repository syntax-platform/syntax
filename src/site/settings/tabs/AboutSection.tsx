import { memo, useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Check, ChevronRight, Copy, Info } from 'lucide-react'
import { IconButton } from '../../ui/action'
import { Sheet } from '../../ui/sheet'
import { WEBSITE_URL } from '../../core/addresses'
import { getBuildCommit } from '../../core/buildCommit'
import { hasPart, type SyntaxChannel } from '../../core/channel'
import { getVersionLabel, getVersionTag, leaveAlpha, openAlpha } from '../../core/channelPreference'
import { copyText } from '../../core/copyText'
import { logWarn } from '../../core/log'
import { Island } from '../../ui/island'
import { Row, RowList } from '../../ui/page'
import { Banner } from '../../whatsNew/banner/Banner'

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

const VERSIONS: Record<Tone, { name: string; says: string }> = {
  alpha: { name: 'Alpha', says: 'The newest changes, on a copy of your courses. It will break.' },
  beta: { name: 'Beta', says: 'The Syntax everybody uses until 1.0.' },
  stable: { name: 'Stable', says: 'Tried on Beta first, then released to everybody.' },
  dev: { name: 'Dev', says: 'Syntax on this computer, with test data of its own.' },
}

/**
 * About, the last part of Settings: this version in its own banner (the one What's New gives it), the way into Alpha
 * and out of it behind the (i), the build to copy, and the way to What's New, the website and the code.
 */
export const AboutSection = memo(function AboutSection({ channel, onNavigate, onNotice, onSwitchNavigate }: AboutSectionProps) {
  const [copied, setCopied] = useState(false)
  const copyTimer = useRef<number | null>(null)
  const [choosing, setChoosing] = useState(false)
  const [copying, setCopying] = useState(false)
  /** Which press of Alpha still counts: closing the list meanwhile takes it back. */
  const press = useRef(0)
  const tone: Tone = channel === 'local' ? 'dev' : channel
  const here = VERSIONS[tone]
  const version = getVersionLabel()
  // Dev is no build: its code is only where this checkout stood when the server started.
  const commit = tone === 'dev' ? '' : getBuildCommit()
  const shortCommit = commit.slice(0, 7)
  /** The one version there is to go to from here. */
  const other = tone === 'alpha' ? 'beta' : 'alpha'

  useEffect(
    () => () => {
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current)
    },
    [],
  )

  async function handleCopyVersion() {
    const summary = shortCommit ? `Syntax ${version} (${shortCommit})` : `Syntax ${here.name} ${version}`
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
  async function goToOther() {
    if (copying) return
    if (other !== 'alpha') return leaveAlpha(onSwitchNavigate)
    const mine = ++press.current
    setCopying(true)
    try {
      await (await import('../../core/sync/copyToAlpha')).copyToAlpha()
    } catch (error) {
      logWarn('channel', 'channel.copy_failed', 'Your courses could not be copied to Alpha. They are safe here.', { reason: error instanceof Error ? error.message : 'unknown' })
    }
    if (press.current === mine) openAlpha(onSwitchNavigate)
  }

  return (
    <div data-testid="settings-about-section">
      <Island as="section" className="sx-set-card sx-about" data-channel={tone} aria-labelledby="sx-about-name" data-testid="about-channel-banner">
        <div className="sx-about-art">
          <Banner of={{ id: tone, version: getVersionTag(), banner: tone === 'dev' ? { word: 'Dev' } : undefined }} large />
        </div>
        <div className="sx-about-head">
          <div>
            <h2 id="sx-about-name" data-testid="about-channel-pill">Syntax {here.name}</h2>
            <p>{here.says}</p>
          </div>
          {hasPart('versionSwitch', channel) && (
            <IconButton
              aria-label="Change Version"
              title="Change Version"
              aria-haspopup="dialog"
              aria-expanded={choosing}
              data-testid="about-info"
              onClick={() => setChoosing(true)}
            >
              <Info size={22} strokeWidth={2} aria-hidden="true" />
            </IconButton>
          )}
        </div>
        <RowList>
          <Row
            title="What's New"
            meta="What changed in each version"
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
        <button
          type="button"
          className="sx-about-build sx-pressable"
          data-testid="about-version-chip"
          data-copied={copied || undefined}
          aria-label={`Copy version ${version}${shortCommit ? ` build ${shortCommit}` : ''}`}
          onClick={() => void handleCopyVersion()}
        >
          <span>{copied ? 'Copied' : `${version}${shortCommit ? ` · ${shortCommit}` : ''}`}</span>
          {copied ? <Check size={15} strokeWidth={2.5} aria-hidden="true" /> : <Copy size={15} strokeWidth={2} aria-hidden="true" />}
        </button>
      </Island>

      <Sheet open={choosing} onClose={stayHere} title="Change Version" testId="about-versions">
        <ul className="sx-versions">
          <li className="sx-version" data-here="">
            <span className="sx-version-words">
              <strong>{here.name}</strong>
              <span className="sx-version-number">{version}</span>
              <span>{here.says}</span>
            </span>
            <span className="sx-version-mark"><Check size={20} strokeWidth={2.5} aria-hidden="true" /><span className="sx-sr-only">You are here</span></span>
          </li>
          <li>
            <button type="button" className="sx-version sx-pressable" aria-busy={copying || undefined} data-testid={`use-${other}`} onClick={() => void goToOther()}>
              <span className="sx-version-words">
                <strong>{VERSIONS[other].name}</strong>
                <span className="sx-version-number">{copying ? 'Copying your courses' : other === 'alpha' ? 'Not Recommended' : 'Recommended'}</span>
                <span>{VERSIONS[other].says}</span>
              </span>
              <span className="sx-version-mark">{openMark}</span>
            </button>
          </li>
        </ul>
      </Sheet>
    </div>
  )
})
