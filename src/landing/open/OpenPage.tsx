// Built in the Open: Syntax's work, read live from GitHub. How much has landed lately, the newest
// changes on the right, the code on the left, and where to help.
import { useMemo } from 'react'
import { ArrowUpRight, Bug, FileText, GitPullRequest, Star } from 'lucide-react'
import { PixelSema } from '../../site/sema/pixel/PixelSema'
import { KIND_LABEL, countSince, latestChanges, weeklyCounts } from '../shared/changelogModel'
import { formatStars, usePulls, useRepos, useStars } from '../shared/github'
import { GitHubMark } from '../shared/GitHubMark'
import {
  CHANGELOG_URL,
  GITHUB_ISSUES_URL,
  GITHUB_OPEN_PULLS_URL,
  GITHUB_PLAN_URL,
  GITHUB_PULLS_URL,
  GITHUB_REPO_URL,
} from '../shared/links'
import { Reveal } from '../shared/Reveal'
import { SemaBoundary } from '../shared/SemaBoundary'
import { SiteFooter } from '../shared/SiteFooter'
import { SiteHeader } from '../shared/SiteHeader'
import { useSeen } from '../shared/useMotion'
import './open.css'

const WEEKS = 12
const PAGE_SIZE = 100

function Stat({ value, label }: { value: string | null; label: string }) {
  return (
    <div className="lp-stat">
      <span className="lp-stat-value" data-loading={value === null || undefined}>
        {value ?? '00'}
      </span>
      <span className="lp-stat-label">{label}</span>
    </div>
  )
}

function WeekBars({ counts }: { counts: number[] }) {
  const [ref, seen] = useSeen<HTMLDivElement>(0.4)
  const top = Math.max(1, ...counts)
  const total = counts.reduce((a, b) => a + b, 0)
  return (
    <div
      className="lp-weeks"
      ref={ref}
      data-seen={seen || undefined}
      role="img"
      aria-label={`${total} changes in the last ${counts.length} weeks, one bar a week, oldest first.`}
    >
      {counts.map((n, i) => (
        <span key={i} className="lp-week" style={{ transitionDelay: `${i * 40}ms` }}>
          <span className="lp-week-bar" style={{ transform: `scaleY(${seen ? Math.max(0.04, n / top) : 0.04})` }} />
        </span>
      ))}
    </div>
  )
}

export function OpenPage() {
  const stars = useStars()
  const pulls = usePulls()
  const repos = useRepos()
  const now = useMemo(() => Date.now(), [])

  const merged = pulls.state === 'ready' ? pulls.value : []
  const latest = latestChanges(merged, 8)
  const counts = weeklyCounts(merged, WEEKS, now, merged.length >= PAGE_SIZE)
  const lastMonth = pulls.state === 'ready' ? countSince(merged, 30, now) : null
  const starCount = stars.state === 'ready' && stars.value !== null ? formatStars(stars.value) : null
  const repoCount = repos.state === 'ready' ? String(repos.value.length) : null

  return (
    <div className="lp-page" id="top">
      <a className="lp-skip" href="#main">
        Skip to the page
      </a>
      <SiteHeader current="open" />
      <main id="main">
        <section className="lp-open-hero" aria-labelledby="open-title">
          <div className="lp-section-inner lp-open-hero-grid">
            <Reveal className="lp-head">
              <p className="lp-eyebrow">Built in the Open</p>
              <h1 id="open-title" className="lp-h1">
                Watch Syntax get better, one change at a time.
              </h1>
              <p className="lp-sub">
                Every lesson, every fix and every idea is public the day it lands. Read the code, follow the plan, or tell us
                what to fix next.
              </p>
              <div className="lp-open-actions">
                <a className="lp-btn lp-btn-primary lp-btn-large" href={GITHUB_REPO_URL} target="_blank" rel="noreferrer">
                  <span className="lp-btn-face">
                    <GitHubMark size={18} />
                    Open on GitHub
                  </span>
                </a>
                <a className="lp-btn lp-btn-outline lp-btn-large" href={CHANGELOG_URL}>
                  <span className="lp-btn-face">Read the Changelog</span>
                </a>
              </div>
            </Reveal>
            <Reveal className="lp-pulse" delay={120}>
              <div className="lp-pulse-card">
                <div className="lp-stats">
                  <Stat value={lastMonth === null ? null : String(lastMonth)} label="changes in 30 days" />
                  <Stat value={starCount} label="stars on GitHub" />
                  <Stat value={repoCount} label="public projects" />
                </div>
                {pulls.state === 'ready' && counts.length > 1 && <WeekBars counts={counts} />}
                {pulls.state === 'loading' && <div className="lp-weeks lp-weeks-loading" aria-hidden="true" />}
                <p className="lp-pulse-foot">
                  <span className="lp-pulse-sema" aria-hidden="true">
                    <SemaBoundary>
                      <PixelSema variant="face" size={22} state="idle" decorative={true} />
                    </SemaBoundary>
                  </span>
                  {pulls.state === 'failed'
                    ? 'GitHub could not be reached just now.'
                    : `Each bar is one week, the newest on the right.`}
                </p>
              </div>
            </Reveal>
          </div>
        </section>

        <section className="lp-section lp-open-body" aria-label="The code and what changed">
          <div className="lp-section-inner lp-open-cols">
            <Reveal className="lp-open-col">
              <div className="lp-open-col-head">
                <h2 className="lp-h3">The code</h2>
                <a className="lp-link" href={GITHUB_REPO_URL} target="_blank" rel="noreferrer">
                  Open on GitHub
                </a>
              </div>
              {repos.state === 'ready' && repos.value.length > 0 ? (
                <ul className="lp-repos">
                  {repos.value.slice(0, 6).map(repo => (
                    <li key={repo.name}>
                      <a className="lp-repo" href={repo.url} target="_blank" rel="noreferrer">
                        <span className="lp-repo-name">{repo.name}</span>
                        <span className="lp-repo-line">{repo.line || 'No description yet.'}</span>
                        <span className="lp-repo-stars" aria-label={`${repo.stars} stars`}>
                          <Star size={13} aria-hidden="true" />
                          {formatStars(repo.stars)}
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              ) : repos.state === 'loading' ? (
                <ul className="lp-repos" aria-busy="true">
                  {[0, 1, 2].map(i => (
                    <li key={i} className="lp-row-skeleton lp-skeleton-row" />
                  ))}
                </ul>
              ) : (
                <p className="lp-quiet">
                  Everything lives at <a href={GITHUB_REPO_URL}>syntax-platform on GitHub</a>.
                </p>
              )}
            </Reveal>

            <Reveal className="lp-open-col lp-open-latest" delay={100}>
              <div className="lp-open-col-head">
                <h2 className="lp-h3">Lately</h2>
                <a className="lp-link" href={CHANGELOG_URL}>
                  See every change
                </a>
              </div>
              {pulls.state === 'loading' && (
                <ul className="lp-latest" aria-busy="true">
                  {[0, 1, 2, 3, 4].map(i => (
                    <li key={i} className="lp-row-skeleton lp-skeleton-row" />
                  ))}
                </ul>
              )}
              {pulls.state === 'failed' && (
                <p className="lp-quiet">
                  GitHub could not be reached just now. <a href={GITHUB_PULLS_URL}>See the changes on GitHub</a>.
                </p>
              )}
              {pulls.state === 'ready' && (
                <ul className="lp-latest">
                  {latest.map(item => (
                    <li key={item.number} className="lp-latest-row">
                      <span className="lp-kind" data-kind={item.kind}>
                        {KIND_LABEL[item.kind]}
                      </span>
                      <a href={item.url} target="_blank" rel="noreferrer">
                        {item.text}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </Reveal>
          </div>
        </section>

        <section className="lp-section lp-help" aria-labelledby="help-title">
          <div className="lp-section-inner">
            <Reveal className="lp-head">
              <p className="lp-eyebrow">Help make it better</p>
              <h2 id="help-title" className="lp-h2">
                Spotted something wrong? Say so.
              </h2>
              <p className="lp-sub">You do not need to write code. A clear note about what confused you helps just as much.</p>
            </Reveal>
            <ul className="lp-help-grid" role="list">
              <Reveal as="li">
                <a className="lp-help-card" href={GITHUB_ISSUES_URL} target="_blank" rel="noreferrer">
                  <Bug size={22} aria-hidden="true" />
                  <span className="lp-h3">Tell us what broke</span>
                  <span className="lp-help-line">A wrong answer, a confusing page, a button that did nothing.</span>
                  <ArrowUpRight className="lp-help-arrow" size={18} aria-hidden="true" />
                </a>
              </Reveal>
              <Reveal as="li" delay={90}>
                <a className="lp-help-card" href={GITHUB_PLAN_URL} target="_blank" rel="noreferrer">
                  <FileText size={22} aria-hidden="true" />
                  <span className="lp-h3">Read the plan</span>
                  <span className="lp-help-line">What is being built next, and why each choice was made.</span>
                  <ArrowUpRight className="lp-help-arrow" size={18} aria-hidden="true" />
                </a>
              </Reveal>
              <Reveal as="li" delay={180}>
                <a className="lp-help-card" href={GITHUB_OPEN_PULLS_URL} target="_blank" rel="noreferrer">
                  <GitPullRequest size={22} aria-hidden="true" />
                  <span className="lp-h3">See what is being built</span>
                  <span className="lp-help-line">Changes waiting to land, each with pictures of what it does.</span>
                  <ArrowUpRight className="lp-help-arrow" size={18} aria-hidden="true" />
                </a>
              </Reveal>
            </ul>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}
