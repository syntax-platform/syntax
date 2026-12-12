import { ABOUT_URL, APP_LIBRARY_URL, APP_URL, CHANGELOG_URL, GITHUB_REPO_URL } from './links'

/** The foot of both pages: the name, the places, and that it is open. */
export function SiteFooter() {
  return (
    <footer className="lp-footer">
      <div className="lp-footer-inner">
        <div className="lp-footer-brand">
          <span className="lp-mark-word">Syntax</span>
          <p>Free and open. Made with the people who learn on it.</p>
        </div>
        <nav className="lp-footer-links" aria-label="More">
          <a href={APP_URL}>Open Syntax</a>
          <a href={APP_LIBRARY_URL}>Courses</a>
          <a href={ABOUT_URL}>About</a>
          <a href={CHANGELOG_URL}>Changelog</a>
          <a href={GITHUB_REPO_URL} target="_blank" rel="noreferrer">
            GitHub
          </a>
        </nav>
      </div>
    </footer>
  )
}
