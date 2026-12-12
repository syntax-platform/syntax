// Open Source: Syntax's code and work, read live from GitHub. How much has landed lately, the code on
// the left, the newest changes on the right, and where to help.
import { useMemo } from 'react'
import { ArrowUpRight, Bug, FileText, GitPullRequest, Star } from 'lucide-react'
import { PixelSema } from '../../site/sema/pixel/PixelSema'
import { COURSES } from '../courses/courseList'
import { KIND_LABEL, countSince, dailyCounts, joinPages, latestChanges } from '../shared/changelogModel'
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
import './openSource.css'

const DAYS = 14
/** Pages of changes read from GitHub. A page this full may not be the last. */
const PAGES = 3
const NEARLY_FULL = 80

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

function DayBars({ counts }: { counts: number[] }) {
  const [ref, seen] = useSeen<HTMLDivElement>(0.4)
  const top = Math.max(1, ...counts)
  const total = counts.reduce((a, b) => a + b, 0)
  return (
    <div
      className="lp-weeks"
      ref={ref}
      data-seen={seen || undefined}
      role="img"
      aria-label={`${total} changes in the last ${counts.length} days, one bar a day, oldest first.`}
    >
      {counts.map((n, i) => (
        <span
          key={i}
          className="lp-week"
          title={`${n} ${n === 1 ? 'change' : 'changes'}`}
          style={{ transitionDelay: `${i * 30}ms` }}
        >
          <span className="lp-week-bar" style={{ transform: `scaleY(${seen ? Math.max(0.04, n / top) : 0.04})` }} />
        </span>
      ))}
    </div>
  )
}

export function OpenSourcePage() {
  const stars = useStars()
  const page1 = usePulls(1)
  const page2 = usePulls(2)
  const page3 = usePulls(3)
  const repos = useRepos()
  const now = useMemo(() => Date.now(), [])

  // The first page decides what shows; later pages only fill in the older days.
  const pulls = page1
  const later = [page2, page3].map(p => (p.state === 'ready' ? p.value : []))
  const merged = pulls.state === 'ready' ? joinPages(pulls.value, ...later) : []
  const lastPage = [pulls, page2, page3].map(p => (p.state === 'ready' ? p.value.length : 0))
  const maybeCut = (lastPage[PAGES - 1] ?? 0) >= NEARLY_FULL || page2.state !== 'ready' || page3.state !== 'ready'
  const latest = latestChanges(merged, 8)
  const counts = dailyCounts(merged, DAYS, now, maybeCut)
  const lastMonth = pulls.state === 'ready' ? countSince(merged, 30, now) : null
  const starCount = stars.state === 'ready' && stars.value ? formatStars(stars.value) : null
  const repoCount = repos.state === 'ready' ? String(repos.value.length) : null

  return (
    <div className="lp-page" id="top">
      <a className="lp-skip" href="#main">
        Skip to the page
      </a>
      <SiteHeader current="open-source" />
      <main id="main">
        <section className="lp-page-head" aria-labelledby="open-title">
          <div className="lp-section-inner">
            <h1 id="open-title" className="lp-h1 lp-page-title">
              Open Source
            </h1>
            <p className="lp-lead">
              All of Syntax is public on GitHub: the website, the lessons and the plan. Read any of it, see what changed this
              week, or tell us what is wrong.
            </p>
            <div className="lp-open-actions">
              <a className="lp-btn lp-btn-primary" href={GITHUB_REPO_URL} target="_blank" rel="noreferrer">
                <span className="lp-btn-face">
                  <GitHubMark size={18} />
                  View on GitHub
                </span>
              </a>
              <a className="lp-btn lp-btn-outline" href={CHANGELOG_URL}>
                <span className="lp-btn-face">Read the Changelog</span>
              </a>
            </div>
          </div>
        </section>

        <section className="lp-open-pulse" aria-label="How much is changing">
          <Reveal className="lp-section-inner">
            <div className="lp-pulse-card">
              <div className="lp-stats">
                <Stat
                  value={lastMonth === null ? null : `${lastMonth}${maybeCut ? '+' : ''}`}
                  label="changes in the last 30 days"
                />
                {starCount ? (
                  <Stat value={starCount} label="stars on GitHub" />
                ) : (
                  <Stat value={String(COURSES.length)} label="free courses to play" />
                )}
                <Stat value={repoCount} label="public projects" />
              </div>
              {pulls.state === 'ready' && counts.length > 1 && <DayBars counts={counts} />}
              {pulls.state === 'loading' && <div className="lp-weeks lp-weeks-loading" aria-hidden="true" />}
              <p className="lp-pulse-foot">
                <span className="lp-pulse-sema" aria-hidden="true">
                  <SemaBoundary>
                    <PixelSema variant="face" size={22} state="idle" decorative={true} />
                  </SemaBoundary>
                </span>
                {pulls.state === 'failed'
                  ? 'GitHub could not be reached just now.'
                  : `Changes merged each day for the last ${counts.length} days, today on the right.`}
              </p>
            </div>
          </Reveal>
        </section>

        <section className="lp-section lp-open-body" aria-label="The code and what changed">
          <div className="lp-section-inner lp-open-cols">
            <Reveal className="lp-open-col">
              <div className="lp-open-col-head">
                <h2 className="lp-h3">Projects</h2>
                <a className="lp-link" href={GITHUB_REPO_URL} target="_blank" rel="noreferrer">
                  All on GitHub
                </a>
              </div>
              {repos.state === 'ready' && repos.value.length > 0 ? (
                <ul className="lp-repos">
                  {repos.value.slice(0, 6).map(repo => (
                    <li key={repo.name}>
                      <a className="lp-repo" href={repo.url} target="_blank" rel="noreferrer">
                        <span className="lp-repo-name">{repo.name}</span>
                        <span className="lp-repo-line">{repo.line || 'No description yet.'}</span>
                        {repo.stars > 0 && (
                          <span className="lp-repo-stars" aria-label={`${repo.stars} stars`}>
                            <Star size={13} aria-hidden="true" />
                            {formatStars(repo.stars)}
                          </span>
                        )}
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
                <h2 className="lp-h3">Recent changes</h2>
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
              <h2 id="help-title" className="lp-h2">
                Found a problem?
              </h2>
              <p className="lp-sub">You don't need to write code to help. A short note about what confused you is enough.</p>
            </Reveal>
            <ul className="lp-help-grid" role="list">
              <Reveal as="li">
                <a className="lp-help-card" href={GITHUB_ISSUES_URL} target="_blank" rel="noreferrer">
                  <Bug size={22} aria-hidden="true" />
                  <span className="lp-h3">Report a problem</span>
                  <span className="lp-help-line">A wrong answer, a page that made no sense, or a button that did nothing.</span>
                  <ArrowUpRight className="lp-help-arrow" size={18} aria-hidden="true" />
                </a>
              </Reveal>
              <Reveal as="li" delay={90}>
                <a className="lp-help-card" href={GITHUB_PLAN_URL} target="_blank" rel="noreferrer">
                  <FileText size={22} aria-hidden="true" />
                  <span className="lp-h3">Read the plan</span>
                  <span className="lp-help-line">What gets built next, and the reasons behind each choice.</span>
                  <ArrowUpRight className="lp-help-arrow" size={18} aria-hidden="true" />
                </a>
              </Reveal>
              <Reveal as="li" delay={180}>
                <a className="lp-help-card" href={GITHUB_OPEN_PULLS_URL} target="_blank" rel="noreferrer">
                  <GitPullRequest size={22} aria-hidden="true" />
                  <span className="lp-h3">See work in progress</span>
                  <span className="lp-help-line">Changes that are still being checked, each with screenshots.</span>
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
