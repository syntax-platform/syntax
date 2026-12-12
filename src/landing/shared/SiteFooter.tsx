import { GitHubMark } from './GitHubMark'
import { ABOUT_URL, APP_LIBRARY_URL, APP_URL, CHANGELOG_URL, GITHUB_REPO_URL, MAKE_URL, OPEN_URL } from './links'

/** The foot of every page: the name, one line about it, and every place. */
export function SiteFooter() {
  return (
    <footer className="lp-footer">
      <div className="lp-footer-inner">
        <div className="lp-footer-brand">
          <span className="lp-mark-word">Syntax</span>
          <p>Free to learn on. Open for anyone to read.</p>
        </div>
        <nav className="lp-footer-links" aria-label="More">
          <a href={APP_URL}>Open Syntax</a>
          <a href={APP_LIBRARY_URL}>Courses</a>
          <a href={MAKE_URL}>Make a Course</a>
          <a href={OPEN_URL}>Built in the Open</a>
          <a href={CHANGELOG_URL}>Changelog</a>
          <a href={ABOUT_URL}>About</a>
          <a className="lp-footer-github" href={GITHUB_REPO_URL} target="_blank" rel="noreferrer" aria-label="Syntax on GitHub">
            <GitHubMark size={18} />
          </a>
        </nav>
      </div>
    </footer>
  )
}
