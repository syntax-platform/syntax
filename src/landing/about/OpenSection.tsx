// "Built in the open": the newest changes from the live changelog, and the public repositories
// read live from GitHub, with their stars.
import { Star } from 'lucide-react'
import { KIND_LABEL, latestChanges } from '../shared/changelogModel'
import { formatStars, usePulls, useRepos } from '../shared/github'
import { CHANGELOG_URL, GITHUB_PULLS_URL, GITHUB_REPO_URL } from '../shared/links'

export function OpenSection() {
  const pulls = usePulls()
  const repos = useRepos()
  const latest = pulls.state === 'ready' ? latestChanges(pulls.value, 4) : []

  return (
    <section className="lp-section lp-open" aria-labelledby="open-title">
      <div className="lp-section-inner">
        <h2 id="open-title" className="lp-h2 lp-h2-wide">
          Built in the open.
          <span className="lp-h2-quiet"> Every change is public the moment it lands, and anyone can help make it better.</span>
        </h2>
        <div className="lp-open-grid">
          <div className="lp-open-block">
            <div className="lp-open-head">
              <h3 className="lp-h3">Lately</h3>
              <a className="lp-link" href={CHANGELOG_URL}>
                See the Changelog
              </a>
            </div>
            {pulls.state === 'loading' && (
              <ul className="lp-latest" aria-busy="true">
                {[0, 1, 2, 3].map(i => (
                  <li key={i} className="lp-latest-row lp-skeleton-row" />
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
          </div>
          <div className="lp-open-block">
            <div className="lp-open-head">
              <h3 className="lp-h3">The code</h3>
              <a className="lp-link" href={GITHUB_REPO_URL} target="_blank" rel="noreferrer">
                Open on GitHub
              </a>
            </div>
            {repos.state === 'ready' && repos.value.length > 0 ? (
              <ul className="lp-repos">
                {repos.value.slice(0, 5).map(repo => (
                  <li key={repo.name}>
                    <a className="lp-repo" href={repo.url} target="_blank" rel="noreferrer">
                      <span className="lp-repo-name">{repo.name}</span>
                      <span className="lp-repo-line">{repo.line}</span>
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
                  <li key={i} className="lp-latest-row lp-skeleton-row" />
                ))}
              </ul>
            ) : (
              <p className="lp-quiet">
                Everything lives at <a href={GITHUB_REPO_URL}>syntax-platform on GitHub</a>.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
