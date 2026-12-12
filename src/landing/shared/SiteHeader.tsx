import { useEffect, useState } from 'react'
import { Menu, Moon, Sun, X } from 'lucide-react'
import { PixelSema } from '../../site/sema/pixel/PixelSema'
import { useColorMode } from '../../site/core/theme/colorMode'
import { GitHubMark } from './GitHubMark'
import { formatStars, useStars } from './github'
import {
  APP_SIGN_IN_URL,
  CHANGELOG_URL,
  COURSES_URL,
  GITHUB_REPO_URL,
  LANDING_URL,
  MAKE_URL,
  OPEN_SOURCE_URL,
  startLearningUrl,
} from './links'
import { SemaBoundary } from './SemaBoundary'

export type SitePage = 'landing' | 'courses' | 'make' | 'open-source' | 'changelog'

export interface SiteHeaderProps {
  current: SitePage
}

/**
 * The bar on every page. The two places a learner or teacher wants are on the left. On the right, small
 * and quiet, sit Open Source and the changelog, then GitHub's mark, the way Linear keeps them out of the way.
 */
export function SiteHeader({ current }: SiteHeaderProps) {
  const stars = useStars()
  const { resolved, setPreference } = useColorMode()
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const starCount = stars.state === 'ready' && stars.value !== null ? formatStars(stars.value) : null
  const nextMode = resolved === 'dark' ? 'light' : 'dark'
  const here = (page: SitePage) => (current === page ? ('page' as const) : undefined)
  const githubLabel = starCount ? `Syntax on GitHub, ${starCount} stars` : 'Syntax on GitHub'

  const [startUrl] = useState(() => startLearningUrl())

  const places = (
    <>
      <a className="lp-nav-link" href={COURSES_URL} aria-current={here('courses')}>
        Courses
      </a>
      <a className="lp-nav-link" href={MAKE_URL} aria-current={here('make')}>
        Make a Course
      </a>
    </>
  )

  return (
    <header className="lp-header" data-scrolled={scrolled || undefined}>
      <div className="lp-header-inner">
        <a className="lp-mark" href={current === 'landing' ? '#top' : LANDING_URL} aria-label="Syntax, home">
          <span className="lp-mark-sema" aria-hidden="true">
            <SemaBoundary>
              <PixelSema variant="face" size={26} state="idle" decorative={true} />
            </SemaBoundary>
          </span>
          <span className="lp-mark-word">Syntax</span>
        </a>
        <nav className="lp-nav" aria-label="Main">
          {places}
        </nav>
        <div className="lp-header-actions">
          <a className="lp-header-quiet" href={OPEN_SOURCE_URL} aria-current={here('open-source')}>
            Open Source
          </a>
          <a className="lp-header-quiet" href={CHANGELOG_URL} aria-current={here('changelog')}>
            Changelog
          </a>
          <a
            className="lp-icon-btn lp-github"
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noreferrer"
            aria-label={githubLabel}
            title={githubLabel}
          >
            <GitHubMark size={19} />
          </a>
          <button
            type="button"
            className="lp-icon-btn"
            onClick={() => setPreference(nextMode)}
            aria-label={nextMode === 'dark' ? 'Use dark mode' : 'Use light mode'}
          >
            {resolved === 'dark' ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
          </button>
          <span className="lp-header-rule" aria-hidden="true" />
          <a className="lp-signin" href={APP_SIGN_IN_URL}>
            Sign In
          </a>
          <a className="lp-btn lp-btn-primary lp-btn-small" href={startUrl}>
            <span className="lp-btn-face">Start Learning</span>
          </a>
          <button
            type="button"
            className="lp-icon-btn lp-menu-btn"
            aria-expanded={open}
            aria-controls="lp-phone-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen(v => !v)}
          >
            {open ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          </button>
        </div>
      </div>
      {open && (
        <nav id="lp-phone-menu" className="lp-phone-menu" aria-label="Main">
          {places}
          <a className="lp-nav-link" href={OPEN_SOURCE_URL} aria-current={here('open-source')}>
            Open Source
          </a>
          <a className="lp-nav-link" href={CHANGELOG_URL} aria-current={here('changelog')}>
            Changelog
          </a>
          <a className="lp-nav-link" href={APP_SIGN_IN_URL}>
            Sign In
          </a>
        </nav>
      )}
    </header>
  )
}
