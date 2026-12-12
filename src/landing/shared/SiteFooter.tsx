import { GitHubMark } from './GitHubMark'
import { CHANGELOG_URL, COURSES_URL, GITHUB_REPO_URL, LANDING_URL, MAKE_URL, OPEN_SOURCE_URL } from './links'

/** The foot of every page: the name, one line about it, and every place. */
export function SiteFooter() {
  return (
    <footer className="lp-footer">
      <div className="lp-footer-inner">
        <div className="lp-footer-brand">
          <span className="lp-mark-word">Syntax</span>
          <p>Free lessons in math, science and code. Anyone can read how it is made.</p>
        </div>
        <nav className="lp-footer-links" aria-label="More">
          <a href={LANDING_URL}>Home</a>
          <a href={COURSES_URL}>Courses</a>
          <a href={MAKE_URL}>Make a Course</a>
          <a href={OPEN_SOURCE_URL}>Open Source</a>
          <a href={CHANGELOG_URL}>Changelog</a>
          <a className="lp-footer-github" href={GITHUB_REPO_URL} target="_blank" rel="noreferrer" aria-label="Syntax on GitHub">
            <GitHubMark size={18} />
          </a>
        </nav>
      </div>
    </footer>
  )
}
