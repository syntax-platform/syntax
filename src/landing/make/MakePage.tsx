// Make a Course: how a course gets made, shown by a scene that plays by itself (N70 item 7).
import { useCallback, useEffect, useRef, useState } from 'react'
import { Clock3, MessageCircle, Pause, Play, RotateCcw } from 'lucide-react'
import { AI_CHOICES } from '../../site/create/ai'
import { Reveal } from '../shared/Reveal'
import { SiteFooter } from '../shared/SiteFooter'
import { SiteHeader } from '../shared/SiteHeader'
import { APP_CREATE_URL } from '../shared/links'
import { usePrefersReducedMotion } from '../shared/useMotion'
import { CourseScene, STEPS, STEP_STARTS, playStep, span, stepAt } from './CourseScene'
import './make.css'

/** How long the whole scene takes to play once, in milliseconds. */
export const SCENE_MS = 12000

/** What people ask Syntax Create for, in Syntax Create's own examples. */
const ASKS = [
  'Photosynthesis, for my test on Friday',
  'The French Revolution, for class tomorrow',
  'Why the sky is blue',
  'How loans really work',
  'Beat my friend at chess',
]

export function MakePage() {
  const reduced = usePrefersReducedMotion()
  const sceneRef = useRef<HTMLElement | null>(null)
  const [progress, setProgressState] = useState(reduced ? 1 : 0)
  const progressRef = useRef(progress)
  const setProgress = useCallback((p: number) => {
    progressRef.current = p
    setProgressState(p)
  }, [])
  const [playing, setPlaying] = useState(false)
  const [inView, setInView] = useState(false)
  const started = useRef(false)

  // Starts by itself the first time the scene is well on screen, and pauses while it is not.
  useEffect(() => {
    const el = sceneRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(entries => setInView(entries.some(e => e.isIntersecting)), { threshold: 0.4 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    if (inView && !started.current && !reduced) {
      started.current = true
      setPlaying(true)
    }
  }, [inView, reduced])

  useEffect(() => {
    if (!playing || !inView) return
    let frame: number | null = null
    let last: number | null = null
    const tick = (t: number) => {
      frame = null
      if (document.hidden) {
        last = null
        return
      }
      const dt = last === null ? 0 : Math.min(64, t - last)
      last = t
      const next = Math.min(1, progressRef.current + dt / SCENE_MS)
      setProgress(next)
      if (next >= 1) setPlaying(false)
      else frame = requestAnimationFrame(tick)
    }
    const onVisibility = () => {
      if (!document.hidden && frame === null) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      if (frame !== null) cancelAnimationFrame(frame)
    }
  }, [playing, inView, setProgress])

  const step = stepAt(progress)
  const ended = progress >= 1

  const goTo = useCallback(
    (i: number) => {
      started.current = true
      setProgress(playStep(i, reduced))
      setPlaying(!reduced)
    },
    [reduced, setProgress],
  )

  const toggle = () => {
    started.current = true
    if (ended) {
      setProgress(0)
      setPlaying(!reduced)
    } else {
      setPlaying(v => !v)
    }
  }

  const control = ended
    ? { label: 'Play Again', icon: <RotateCcw size={16} aria-hidden="true" /> }
    : playing
      ? { label: 'Pause', icon: <Pause size={16} aria-hidden="true" /> }
      : { label: 'Play', icon: <Play size={16} aria-hidden="true" /> }

  return (
    <div className="lp-page" id="top">
      <a className="lp-skip" href="#main">
        Skip to the page
      </a>
      <SiteHeader current="make" />
      <main id="main">
        <section className="lp-make-hero" aria-labelledby="make-title">
          <div className="lp-section-inner">
            <Reveal className="lp-head">
              <p className="lp-eyebrow">Syntax Create</p>
              <h1 id="make-title" className="lp-h1">
                Ask your AI for a course.
              </h1>
              <p className="lp-sub">
                Tell Syntax what you want to learn. Your AI writes the lessons, Syntax checks every answer, and you play it
                a minute later.
              </p>
              <div className="lp-make-actions">
                <a className="lp-btn lp-btn-primary lp-btn-large" href={APP_CREATE_URL}>
                  <span className="lp-btn-face">Make a Course</span>
                </a>
              </div>
            </Reveal>
          </div>
        </section>

        <section className="lp-section lp-how" id="how" ref={sceneRef} aria-labelledby="how-title">
          <div className="lp-section-inner lp-make-grid">
            <div className="lp-make-copy">
              <h2 id="how-title" className="lp-h2">
                Four steps, two pastes.
              </h2>
              <ol className="lp-steps">
                {STEPS.map((s, i) => {
                  const state = ended || i < step ? 'done' : i === step ? 'now' : 'next'
                  const fill = span(progress, STEP_STARTS[i]!, STEP_STARTS[i + 1] ?? 1)
                  return (
                    <li key={s.title}>
                      <button
                        type="button"
                        className="lp-step"
                        data-state={state}
                        aria-current={state === 'now' ? 'step' : undefined}
                        onClick={() => goTo(i)}
                      >
                        <span className="lp-step-dot" aria-hidden="true" />
                        <span className="lp-step-text">
                          <span className="lp-step-title">{s.title}</span>
                          <span className="lp-step-line">{s.line}</span>
                        </span>
                        <span
                          className="lp-step-bar"
                          aria-hidden="true"
                          style={{ transform: `scaleX(${fill.toFixed(4)})` }}
                        />
                      </button>
                    </li>
                  )
                })}
              </ol>
              <div className="lp-make-controls">
                <button type="button" className="lp-text-btn" onClick={toggle}>
                  {control.icon}
                  {control.label}
                </button>
              </div>
            </div>
            <CourseScene progress={progress} />
          </div>
        </section>

        <section className="lp-section lp-need" aria-labelledby="need-title">
          <div className="lp-section-inner">
            <Reveal className="lp-head">
              <p className="lp-eyebrow">What you need</p>
              <h2 id="need-title" className="lp-h2">
                An AI you already use. That is it.
              </h2>
            </Reveal>
            <ul className="lp-need-grid" role="list">
              <Reveal as="li" delay={0}>
                <div className="lp-need-card">
                  <span className="lp-ai-marks">
                    {AI_CHOICES.map(ai => (
                      <img key={ai.id} src={ai.mark} alt="" />
                    ))}
                  </span>
                  <h3 className="lp-h3">A chat AI</h3>
                  <p>ChatGPT, Gemini or Claude. You copy and paste, so nothing gets connected to anything.</p>
                </div>
              </Reveal>
              <Reveal as="li" delay={90}>
                <div className="lp-need-card">
                  <span className="lp-need-icon">
                    <MessageCircle size={22} aria-hidden="true" />
                  </span>
                  <h3 className="lp-h3">Something to learn</h3>
                  <p>A topic, a test on Friday, a page of notes. Say it the way you would to a friend.</p>
                </div>
              </Reveal>
              <Reveal as="li" delay={180}>
                <div className="lp-need-card">
                  <span className="lp-need-icon">
                    <Clock3 size={22} aria-hidden="true" />
                  </span>
                  <h3 className="lp-h3">A minute or two</h3>
                  <p>Your AI writes the pages. Syntax works out every answer before you see a single one.</p>
                </div>
              </Reveal>
            </ul>
          </div>
        </section>

        <section className="lp-section lp-asks" aria-labelledby="asks-title">
          <div className="lp-section-inner">
            <Reveal className="lp-head lp-head-center">
              <p className="lp-eyebrow">Ideas to start from</p>
              <h2 id="asks-title" className="lp-h2">
                What would you ask for?
              </h2>
            </Reveal>
            <ul className="lp-ask-list">
              {ASKS.map((ask, i) => (
                <Reveal as="li" key={ask} delay={i * 70}>
                  <span className="lp-ask">{ask}</span>
                </Reveal>
              ))}
            </ul>
            <div className="lp-asks-cta">
              <a className="lp-btn lp-btn-primary lp-btn-large" href={APP_CREATE_URL}>
                <span className="lp-btn-face">Make Yours</span>
              </a>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}
