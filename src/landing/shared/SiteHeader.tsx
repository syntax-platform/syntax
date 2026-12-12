import { useEffect, useState } from 'react'
import { Menu, Moon, Star, Sun, X } from 'lucide-react'
import { PixelSema } from '../../site/sema/pixel/PixelSema'
import { useColorMode } from '../../site/core/theme/colorMode'
import { formatStars, useStars } from './github'
import { ABOUT_URL, APP_LIBRARY_URL, APP_PROFILE_URL, APP_URL, CHANGELOG_URL, GITHUB_REPO_URL } from './links'
import { SemaBoundary } from './SemaBoundary'

export interface SiteHeaderProps {
  current: 'about' | 'changelog'
}

/** The bar on both pages: the name, three places, the color mode, Sign In and Start Learning. */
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

  const places = (
    <>
      <a className="lp-nav-link" href={APP_LIBRARY_URL}>
        Courses
      </a>
      <a className="lp-nav-link" href={CHANGELOG_URL} aria-current={current === 'changelog' ? 'page' : undefined}>
        Changelog
      </a>
      <a className="lp-nav-link" href={GITHUB_REPO_URL} target="_blank" rel="noreferrer">
        GitHub
        {starCount && (
          <span className="lp-stars" aria-label={`${starCount} stars`}>
            <Star size={13} strokeWidth={2.2} aria-hidden="true" />
            {starCount}
          </span>
        )}
      </a>
    </>
  )

  return (
    <header className="lp-header" data-scrolled={scrolled || undefined}>
      <div className="lp-header-inner">
        <a className="lp-mark" href={current === 'about' ? '#top' : ABOUT_URL} aria-label="Syntax, about">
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
          <button
            type="button"
            className="lp-icon-btn"
            onClick={() => setPreference(nextMode)}
            aria-label={nextMode === 'dark' ? 'Use dark mode' : 'Use light mode'}
          >
            {resolved === 'dark' ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
          </button>
          <a className="lp-signin" href={APP_PROFILE_URL}>
            Sign In
          </a>
          <a className="lp-btn lp-btn-primary lp-btn-small" href={APP_URL}>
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
          <a className="lp-nav-link" href={APP_PROFILE_URL}>
            Sign In
          </a>
        </nav>
      )}
    </header>
  )
}
