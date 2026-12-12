// The landing page: what Syntax is, shown by letting the visitor do it.
import { useCallback, useState } from 'react'
import { PixelSema } from '../../site/sema/pixel/PixelSema'
import { SemaBoundary } from '../shared/SemaBoundary'
import { SiteFooter } from '../shared/SiteFooter'
import { SiteHeader } from '../shared/SiteHeader'
import { APP_URL } from '../shared/links'
import { MakeCourse } from './MakeCourse'
import { OpenSection } from './OpenSection'
import { OrbitHero } from './OrbitHero'
import { PageFan } from './PageFan'
import { SUBJECTS, type Subject } from './subjects'
import { TryOne } from './TryOne'
import { usePrefersReducedMotion } from './useMotion'
import './about.css'

export function AboutPage() {
  const reduced = usePrefersReducedMotion()
  const [subject, setSubject] = useState<Subject>(SUBJECTS[0]!)
  const [picked, setPicked] = useState<Subject['category'] | null>(null)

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
              <h1 id="hero-title" className="lp-h1">
                Learn maths and code by doing it.
              </h1>
              <p className="lp-lead">
                Short lessons where you build, type and move the answer yourself, with Sema cheering you on. Free, and made in
                the open.
              </p>
              <div className="lp-hero-actions">
                <a className="lp-btn lp-btn-primary lp-btn-large" href={APP_URL}>
                  <span className="lp-btn-face">Start Learning</span>
                </a>
                <a className="lp-btn lp-btn-outline lp-btn-large" href="#make">
                  <span className="lp-btn-face">Make a Course</span>
                </a>
              </div>
              <p className="lp-hero-hint">No account needed to start. Pick a planet to try a question.</p>
            </div>
            <OrbitHero onPick={pickFromOrbit} picked={picked} />
          </div>
        </section>

        <TryOne subject={subject} onSubject={setSubject} />
        <PageFan />
        <MakeCourse />
        <OpenSection />

        <section className="lp-section lp-last" aria-labelledby="last-title">
          <div className="lp-section-inner lp-last-inner">
            <span className="lp-last-sema" aria-hidden="true">
              <SemaBoundary>
                <PixelSema size={120} state="bobbing" expression="excited" decorative={true} followCursor={true} />
              </SemaBoundary>
            </span>
            <h2 id="last-title" className="lp-h2 lp-last-title">
              Ready when you are.
            </h2>
            <a className="lp-btn lp-btn-primary lp-btn-large" href={APP_URL}>
              <span className="lp-btn-face">Start Learning</span>
            </a>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}
