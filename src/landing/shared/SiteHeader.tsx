import { useEffect, useRef, useState } from 'react'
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
  startLearningUrl,
} from './links'
import { SemaBoundary } from './SemaBoundary'

export type SitePage = 'landing' | 'courses' | 'make' | 'open-source' | 'changelog'

export interface SiteHeaderProps {
  current: SitePage
  /** The id of a blue section right under the bar. The bar is blue too while it sits over that section. */
  blueOver?: string
}

/**
 * The bar on every page. The two places a learner or teacher wants are on the left. On the right, small
 * and quiet, sit the changelog and GitHub's mark, the way Linear keeps them out of the way. Open Source
 * is in the footer only, as the owner asked. On a phone the bar keeps the mark, Start Learning and the
 * menu, and the menu opens as a sheet with everything else in large rows.
 */
export function SiteHeader({ current, blueOver }: SiteHeaderProps) {
  const stars = useStars()
  const { resolved, setPreference } = useColorMode()
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const [blue, setBlue] = useState(Boolean(blueOver))
  const headerRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    // Where the blue section ends is measured when sizes change, never while scrolling (DECISIONS N41).
    let blueUntil = Infinity
    const section = blueOver ? document.getElementById(blueOver) : null
    const measure = () => {
      if (!section) return
      const bar = headerRef.current?.offsetHeight ?? 0
      blueUntil = section.offsetTop + section.offsetHeight - bar
    }
    const onScroll = () => {
      setScrolled(window.scrollY > 8)
      if (section) setBlue(window.scrollY < blueUntil)
    }
    measure()
    onScroll()
    const ro = section && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => (measure(), onScroll())) : null
    ro?.observe(section!)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      ro?.disconnect()
      window.removeEventListener('scroll', onScroll)
    }
  }, [blueOver])

  useEffect(() => {
    if (!open) return
    const root = document.documentElement
    root.dataset.lpMenu = 'open'
    const onWide = () => {
      if (window.innerWidth > 760) setOpen(false)
    }
    window.addEventListener('resize', onWide)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      delete root.dataset.lpMenu
      window.removeEventListener('resize', onWide)
      window.removeEventListener('keydown', onKey)
    }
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
    <header ref={headerRef} className="lp-header" data-scrolled={scrolled || undefined} data-blue={(blue && !open) || undefined}>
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
          <a className="lp-header-quiet" href={CHANGELOG_URL} aria-current={here('changelog')}>
            Changelog
          </a>
          <a
            className="lp-icon-btn lp-github lp-wide-only"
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
            className="lp-icon-btn lp-wide-only"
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
        <div id="lp-phone-menu" className="lp-phone-menu">
          <nav className="lp-phone-menu-places" aria-label="Main">
            {places}
            <a className="lp-nav-link" href={CHANGELOG_URL} aria-current={here('changelog')}>
              Changelog
            </a>
          </nav>
          <div className="lp-phone-menu-row">
            <a className="lp-phone-menu-chip" href={GITHUB_REPO_URL} target="_blank" rel="noreferrer">
              <GitHubMark size={18} />
              GitHub
            </a>
            <button type="button" className="lp-phone-menu-chip" onClick={() => setPreference(nextMode)}>
              {resolved === 'dark' ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
              {nextMode === 'dark' ? 'Dark Mode' : 'Light Mode'}
            </button>
          </div>
          <div className="lp-phone-menu-actions">
            <a className="lp-btn lp-btn-primary lp-btn-large lp-btn-block" href={startUrl}>
              <span className="lp-btn-face">Start Learning</span>
            </a>
            <a className="lp-btn lp-btn-outline lp-btn-large lp-btn-block" href={APP_SIGN_IN_URL}>
              <span className="lp-btn-face">Sign In</span>
            </a>
          </div>
        </div>
      )}
    </header>
  )
}
