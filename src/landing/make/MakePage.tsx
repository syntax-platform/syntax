// Make a Course: how a course gets made now (N71: connect your AI once, then ask it), shown by a scene
// that plays by itself (N72 item 7). With less motion asked for it still plays, without the flying helpers.
import { useCallback, useEffect, useRef, useState } from 'react'
import { Laptop, Pause, Play, RotateCcw, UserRound } from 'lucide-react'
import { AI_CHOICES } from '../../site/create/ai'
import { Reveal } from '../shared/Reveal'
import { SiteFooter } from '../shared/SiteFooter'
import { SiteHeader } from '../shared/SiteHeader'
import { APP_CREATE_URL, COURSES_URL, connectSwitchedOn } from '../shared/links'
import { CourseScene, STEPS, STEP_STARTS, playStep, span, stepAt } from './CourseScene'
import './make.css'

/** How long the whole scene takes to play once, in milliseconds. */
export const SCENE_MS = 12000

/** Who each AI lets connect, from its company's own help pages (the app's connect steps, N71). */
const WHO = [
  { id: 'chatgpt', rule: 'school and work accounts' },
  { id: 'gemini', rule: '18 and over, in the US' },
  { id: 'claude', rule: '18 and over, free accounts too' },
] as const

/** What people ask Syntax Create for, in Syntax Create's own examples. */
const ASKS = [
  'Photosynthesis, for my test on Friday',
  'The French Revolution, for class tomorrow',
  'Why the sky is blue',
  'How loans really work',
  'Beat my friend at chess',
]

export function MakePage() {
  const sceneRef = useRef<HTMLElement | null>(null)
  const [on] = useState(connectSwitchedOn)
  const [progress, setProgressState] = useState(0)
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
    if (inView && !started.current) {
      started.current = true
      setPlaying(true)
    }
  }, [inView])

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
      setProgress(playStep(i, false))
      setPlaying(true)
    },
    [setProgress],
  )

  const toggle = () => {
    started.current = true
    if (ended) {
      setProgress(0)
      setPlaying(true)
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
        <section className="lp-page-head lp-make-hero" aria-labelledby="make-title">
          <div className="lp-section-inner">
            <Reveal className="lp-head">
              <h1 id="make-title" className="lp-h1 lp-page-title">
                Make a Course
              </h1>
              <p className="lp-lead">
                Connect ChatGPT, Gemini or Claude to Syntax once. Then ask it for a course on anything, and play it here with
                every answer checked.
              </p>
              <div className="lp-make-actions">
                <a className="lp-btn lp-btn-primary lp-btn-large" href={APP_CREATE_URL}>
                  <span className="lp-btn-face">Connect Your AI</span>
                </a>
              </div>
              {!on && (
                <p className="lp-make-note">
                  Connecting opens soon. Until then, <a href={COURSES_URL}>Syntax's own courses</a> are free to play.
                </p>
              )}
            </Reveal>
          </div>
        </section>

        <section className="lp-section lp-how" id="how" ref={sceneRef} aria-labelledby="how-title">
          <div className="lp-section-inner lp-make-grid">
            <div className="lp-make-copy">
              <h2 id="how-title" className="lp-h2">
                How it works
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
                        <span className="lp-step-bar" aria-hidden="true" style={{ transform: `scaleX(${fill.toFixed(4)})` }} />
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
              <h2 id="need-title" className="lp-h2">
                What you need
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
                  <h3 className="lp-h3">ChatGPT, Gemini or Claude</h3>
                  <ul className="lp-need-who">
                    {WHO.map(w => (
                      <li key={w.id}>
                        <b>{AI_CHOICES.find(ai => ai.id === w.id)?.label}:</b> {w.rule}
                      </li>
                    ))}
                  </ul>
                </div>
              </Reveal>
              <Reveal as="li" delay={90}>
                <div className="lp-need-card">
                  <span className="lp-need-icon">
                    <Laptop size={22} aria-hidden="true" />
                  </span>
                  <h3 className="lp-h3">A computer, one time</h3>
                  <p>Each AI sets up the connection on a computer. After that you just ask.</p>
                </div>
              </Reveal>
              <Reveal as="li" delay={180}>
                <div className="lp-need-card">
                  <span className="lp-need-icon">
                    <UserRound size={22} aria-hidden="true" />
                  </span>
                  <h3 className="lp-h3">A Syntax account</h3>
                  <p>Your AI signs in with it, so every course you ask for lands in your library.</p>
                </div>
              </Reveal>
            </ul>
          </div>
        </section>

        <section className="lp-section lp-asks" aria-labelledby="asks-title">
          <div className="lp-section-inner">
            <Reveal className="lp-head lp-head-center">
              <h2 id="asks-title" className="lp-h2">
                Ideas to try
              </h2>
              <p className="lp-sub">Pick Syntax in your AI's chat, then ask for one of these.</p>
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
                <span className="lp-btn-face">Connect Your AI</span>
              </a>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}
