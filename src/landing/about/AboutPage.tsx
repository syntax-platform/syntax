// The landing page: what Syntax is, shown by letting the visitor do it.
import { useCallback, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { PixelSema } from '../../site/sema/pixel/PixelSema'
import { Planet } from '../../site/ui/planet'
import { Reveal } from '../shared/Reveal'
import { SemaBoundary } from '../shared/SemaBoundary'
import { SiteFooter } from '../shared/SiteFooter'
import { SiteHeader } from '../shared/SiteHeader'
import { APP_URL, MAKE_URL, OPEN_URL } from '../shared/links'
import { usePrefersReducedMotion } from '../shared/useMotion'
import { GitHubMark } from '../shared/GitHubMark'
import { HeroTitle } from './HeroTitle'
import { OrbitHero } from './OrbitHero'
import { PageFan } from './PageFan'
import { SUBJECTS, type Subject } from './subjects'
import { TryOne } from './TryOne'
import './about.css'

export function AboutPage() {
  const reduced = usePrefersReducedMotion()
  const [subject, setSubject] = useState<Subject>(SUBJECTS[0]!)
  const [picked, setPicked] = useState<Subject['category'] | null>(null)
  const [shown, setShown] = useState(0)

  const pickFromOrbit = useCallback(
    (next: Subject) => {
      setSubject(next)
      setPicked(next.category)
      document.getElementById('try')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
    },
    [reduced],
  )

  return (
    <div className="lp-page" id="top">
      <a className="lp-skip" href="#main">
        Skip to the page
      </a>
      <SiteHeader current="about" />
      <main id="main">
        <section className="lp-hero" aria-labelledby="hero-title">
          <div className="lp-section-inner lp-hero-grid">
            <div className="lp-hero-copy">
              <HeroTitle shown={shown} />
              <p className="lp-lead">
                Short lessons where you drag, type and build the answers yourself. Miss one and Syntax shows you why, then
                lets you fix it.
              </p>
              <div className="lp-hero-actions">
                <a className="lp-btn lp-btn-primary lp-btn-large" href={APP_URL}>
                  <span className="lp-btn-face">Start Learning</span>
                </a>
                <a className="lp-btn lp-btn-outline lp-btn-large" href={MAKE_URL}>
                  <span className="lp-btn-face">Make a Course</span>
                </a>
              </div>
              <p className="lp-hero-hint">Free, and no account needed. Spin the planets, then tap one to try it.</p>
            </div>
            <OrbitHero onPick={pickFromOrbit} picked={picked} onShow={setShown} />
          </div>
        </section>

        <TryOne subject={subject} onSubject={setSubject} />
        <PageFan />

        <section className="lp-section lp-more" aria-label="More about Syntax">
          <div className="lp-section-inner lp-more-grid">
            <Reveal>
              <a className="lp-more-card" href={MAKE_URL}>
                <span className="lp-more-art" aria-hidden="true">
                  <span className="lp-more-planet">
                    <Planet category="math" size={44} initials="none" paused={true} ariaLabel="" />
                  </span>
                  <span className="lp-more-tile">Rise over run</span>
                  <span className="lp-more-tile">What a slope is</span>
                </span>
                <span className="lp-eyebrow">Make a Course</span>
                <span className="lp-more-title">Ask your AI for a course, and play it a minute later.</span>
                <span className="lp-more-go">
                  See how it works <ArrowRight size={16} aria-hidden="true" />
                </span>
              </a>
            </Reveal>
            <Reveal delay={100}>
              <a className="lp-more-card" href={OPEN_URL}>
                <span className="lp-more-art lp-more-art-open" aria-hidden="true">
                  <GitHubMark size={40} />
                  <span className="lp-more-bars">
                    {[0.35, 0.6, 0.45, 0.8, 0.55, 1].map((h, i) => (
                      <i key={i} style={{ transform: `scaleY(${h})` }} />
                    ))}
                  </span>
                </span>
                <span className="lp-eyebrow">Built in the Open</span>
                <span className="lp-more-title">Every change is public the day it lands. Come and look.</span>
                <span className="lp-more-go">
                  See what changed <ArrowRight size={16} aria-hidden="true" />
                </span>
              </a>
            </Reveal>
          </div>
        </section>

        <section className="lp-section lp-last" aria-labelledby="last-title">
          <Reveal className="lp-section-inner lp-last-inner">
            <span className="lp-last-sema" aria-hidden="true">
              <SemaBoundary>
                <PixelSema size={120} state="bobbing" expression="excited" decorative={true} followCursor={true} />
              </SemaBoundary>
            </span>
            <h2 id="last-title" className="lp-h2 lp-last-title">
              Pick a planet. Sema is waiting.
            </h2>
            <a className="lp-btn lp-btn-primary lp-btn-large" href={APP_URL}>
              <span className="lp-btn-face">Start Learning</span>
            </a>
          </Reveal>
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}
