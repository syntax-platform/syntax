// The landing page: what Syntax is, shown by letting the visitor answer a real question first.
import { useCallback, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { AI_CHOICES } from '../../site/create/ai'
import { PixelSema } from '../../site/sema/pixel/PixelSema'
import { Planet } from '../../site/ui/planet'
import { CourseCard } from '../courses/CourseCard'
import { COURSES } from '../courses/courseList'
import { Reveal } from '../shared/Reveal'
import { SemaBoundary } from '../shared/SemaBoundary'
import { SiteFooter } from '../shared/SiteFooter'
import { SiteHeader } from '../shared/SiteHeader'
import { COURSES_URL, MAKE_URL, startLearningUrl } from '../shared/links'
import { SkySpark } from '../shared/SkyArt'
import { useOnScreen, usePrefersReducedMotion } from '../shared/useMotion'
import { HeroPlane, HeroSky } from './HeroSky'
import { HeroTitle } from './HeroTitle'
import { OrbitHero } from './OrbitHero'
import { PageFan } from './PageFan'
import { SUBJECTS, type Subject } from './subjects'
import { TryOne } from './TryOne'
import '../courses/courses.css'
import './home.css'

/** The landing page shows three courses; the Courses page has them all. */
const LANDING_COURSES = 3

export function LandingPage() {
  const reduced = usePrefersReducedMotion()
  const [subject, setSubject] = useState<Subject>(SUBJECTS[0]!)
  const [picked, setPicked] = useState<Subject['category'] | null>(null)
  const [shown, setShown] = useState(0)
  const [startUrl] = useState(() => startLearningUrl())
  const [heroRef, heroOn] = useOnScreen<HTMLElement>()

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
      <SiteHeader current="landing" blueOver="hero" />
      <main id="main">
        <section className="lp-hero lp-blue" id="hero" aria-labelledby="hero-title" ref={heroRef} data-live={heroOn || undefined}>
          <HeroSky />
          <div className="lp-section-inner lp-hero-grid">
            <div className="lp-hero-copy">
              <HeroTitle shown={shown} />
              <p className="lp-lead">
                Free lessons where every page is a question you answer. Get one wrong and Syntax shows you the step that slipped.
              </p>
              <div className="lp-hero-actions">
                <a className="lp-btn lp-btn-primary lp-btn-large" href={startUrl}>
                  <span className="lp-btn-face">Start Learning</span>
                </a>
                <a className="lp-btn lp-btn-outline lp-btn-large" href={COURSES_URL}>
                  <span className="lp-btn-face">See the Courses</span>
                </a>
              </div>
              <HeroPlane />
            </div>
            <OrbitHero onPick={pickFromOrbit} picked={picked} onShow={setShown} />
          </div>
        </section>

        <TryOne subject={subject} onSubject={setSubject} startUrl={startUrl} />
        <PageFan />

        <section className="lp-section lp-home-courses" aria-labelledby="home-courses-title">
          <div className="lp-section-inner">
            <Reveal className="lp-head lp-head-row">
              <div className="lp-head">
                <h2 id="home-courses-title" className="lp-h2">
                  Start with one of these
                </h2>
                <p className="lp-sub">Each course is four short lessons. Pick one and the first question is on screen.</p>
              </div>
              <a className="lp-link lp-head-link" href={COURSES_URL}>
                All {COURSES.length} courses <ArrowRight size={16} aria-hidden="true" />
              </a>
            </Reveal>
            <div className="lp-courses-grid lp-home-courses-grid">
              {COURSES.slice(0, LANDING_COURSES).map((course, i) => (
                <Reveal key={course.id} delay={i * 80}>
                  <CourseCard course={course} />
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section className="lp-section lp-home-make" aria-labelledby="home-make-title">
          <div className="lp-section-inner">
            <Reveal className="lp-make-band">
              <div className="lp-make-band-copy">
                <h2 id="home-make-title" className="lp-h2">
                  Make a course about anything
                </h2>
                <p className="lp-sub">
                  Connect ChatGPT, Gemini or Claude to Syntax once. Then ask it for a course on anything. Syntax checks every
                  answer, and the course is in your library to play.
                </p>
                <a className="lp-btn lp-btn-outline" href={MAKE_URL}>
                  <span className="lp-btn-face">See How It Works</span>
                </a>
              </div>
              <div className="lp-make-band-art" aria-hidden="true">
                <span className="lp-make-band-prompt">
                  <span className="lp-make-band-marks">
                    {AI_CHOICES.map(ai => (
                      <img key={ai.id} src={ai.mark} alt="" />
                    ))}
                  </span>
                  <span>
                    <b>@Syntax</b> teach me how slope works
                  </span>
                </span>
                <span className="lp-make-band-arrow">
                  <ArrowRight size={18} />
                </span>
                <span className="lp-make-band-course">
                  <span className="lp-make-band-course-head">
                    <Planet category="math" size={48} initials="none" paused={true} ariaLabel="" />
                    <span>
                      <b>Rise Over Run</b>
                      <i>4 lessons, every question checked</i>
                    </span>
                  </span>
                  <span className="lp-make-band-lessons">
                    <span>1. What Is Slope?</span>
                    <span>2. Read It Off a Graph</span>
                    <span>3. Steep, Flat or Downhill</span>
                    <span>4. Slope From Two Points</span>
                  </span>
                </span>
              </div>
            </Reveal>
          </div>
        </section>

        <section className="lp-section lp-last" aria-labelledby="last-title">
          <Reveal className="lp-section-inner lp-last-inner">
            <span className="lp-last-sky" aria-hidden="true">
              <SkySpark className="lp-spark lp-spark-8" />
              <SkySpark className="lp-spark lp-spark-9" />
            </span>
            <span className="lp-last-sema" aria-hidden="true">
              <SemaBoundary>
                <PixelSema size={112} state="bobbing" expression="excited" decorative={true} followCursor={true} />
              </SemaBoundary>
            </span>
            <h2 id="last-title" className="lp-h2 lp-last-title">
              Ready for your first lesson?
            </h2>
            <p className="lp-sub">No account and no download. Sema will show you around.</p>
            <a className="lp-btn lp-btn-primary lp-btn-large" href={startUrl}>
              <span className="lp-btn-face">Start Learning</span>
            </a>
          </Reveal>
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}
