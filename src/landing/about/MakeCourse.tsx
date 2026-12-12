// "Ask your AI for a course": how a course gets made (N67 item 3), told as one scene that plays as
// the page scrolls. Syntax writes a message, the person pastes it into the AI they already use,
// pastes the answer back, and little Semas carry the lessons into a course.
//
// The scene is drawn in a fixed 460 by 540 space and scaled to fit, and every moving part is moved
// with transform and opacity only. With reduced motion the scene shows each step whole, no travel.
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { Planet } from '../../site/ui/planet'
import { PixelSema } from '../../site/sema/pixel/PixelSema'
import { SemaBoundary } from '../shared/SemaBoundary'
import { APP_CREATE_URL } from '../shared/links'
import { usePrefersReducedMotion, useScrollProgress } from './useMotion'

const W = 460
const H = 540

export const STEPS = [
  {
    title: 'Say what you want to learn.',
    line: 'A topic, a test coming up, a page of notes. Syntax turns it into a message for an AI.',
  },
  {
    title: 'Paste it into the AI you already use.',
    line: 'Nothing to connect and nothing to set up. Any chat AI will do.',
  },
  {
    title: 'Paste its answer back.',
    line: 'Syntax checks every question and works out every answer before anyone sees it.',
  },
  {
    title: 'Your course is ready.',
    line: 'Learn it yourself, or send it to your class so everyone starts from lesson one.',
  },
] as const

const PROMPT = 'Slopes, for my grade 9 class'
const LESSONS = ['What a slope is', 'Rise over run', 'Steep, flat or down']

const clamp01 = (n: number) => Math.min(1, Math.max(0, n))
/** How far through the window [a, b] the progress is, from 0 to 1. */
export const span = (p: number, a: number, b: number) => clamp01((p - a) / (b - a))
const ease = (t: number) => 1 - Math.pow(1 - t, 3)

export function stepAt(progress: number): number {
  return Math.min(STEPS.length - 1, Math.floor(clamp01(progress) * STEPS.length))
}

function show(t: number, rise = 14): CSSProperties {
  const e = ease(t)
  return { opacity: e, transform: `translate3d(0, ${((1 - e) * rise).toFixed(2)}px, 0)` }
}

/** Where helper Sema number i is, at progress p: from the AI's answer to its row in the course. */
export function helperPose(i: number, p: number): { x: number; y: number; opacity: number; t: number } {
  const t = ease(span(p, 0.53 + i * 0.05, 0.66 + i * 0.05))
  const from = { x: 24, y: 336 + i * 34 }
  const to = { x: 292, y: 196 + i * 46 }
  const arc = Math.sin(Math.PI * t) * 70
  const x = from.x + (to.x - from.x) * t
  const y = from.y + (to.y - from.y) * t - arc
  const opacity = t <= 0 ? 0 : t >= 1 ? 0 : 1
  return { x, y, opacity, t }
}

export function MakeCourse() {
  const reduced = usePrefersReducedMotion()
  const [sectionRef, scrolled] = useScrollProgress<HTMLElement>()
  const stageWrap = useRef<HTMLDivElement | null>(null)
  const [scale, setScale] = useState(1)

  useLayoutEffect(() => {
    const el = stageWrap.current
    if (!el) return
    const measure = () => {
      const r = el.getBoundingClientRect()
      if (r.width > 0 && r.height > 0) setScale(Math.min(r.width / W, r.height / H))
    }
    measure()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    ro?.observe(el)
    return () => ro?.disconnect()
  }, [])

  const step = stepAt(scrolled)
  // With reduced motion each step is shown finished, so nothing travels.
  const p = reduced ? Math.min(1, (step + 1) / STEPS.length - 0.001) : scrolled

  const words = PROMPT.split(' ')
  const typed = Math.round(span(p, 0.02, 0.14) * words.length)
  const card = span(p, 0.14, 0.22)
  const fly = ease(span(p, 0.27, 0.4))
  const pasted = span(p, 0.38, 0.44)
  const reply = span(p, 0.44, 0.52)
  const course = span(p, 0.5, 0.56)
  const done = span(p, 0.78, 0.88)

  return (
    <section className="lp-make" id="make" ref={sectionRef} aria-labelledby="make-title">
      <div className="lp-make-pin">
        <div className="lp-section-inner lp-make-grid">
          <div className="lp-make-copy">
            <h2 id="make-title" className="lp-h2">
              Ask your AI for a course.
              <span className="lp-h2-quiet"> Anyone can make one, in about a minute.</span>
            </h2>
            <ol className="lp-steps">
              {STEPS.map((s, i) => (
                <li key={s.title} className="lp-step" data-state={i < step ? 'done' : i === step ? 'now' : 'next'}>
                  <span className="lp-step-dot" aria-hidden="true" />
                  <span className="lp-step-text">
                    <span className="lp-step-title">{s.title}</span>
                    <span className="lp-step-line">{s.line}</span>
                  </span>
                </li>
              ))}
            </ol>
            <p className="lp-make-note">
              Making courses in Syntax is being built in the open right now. Already have a course file?{' '}
              <a href={APP_CREATE_URL}>Add it to Syntax</a>.
            </p>
          </div>

          <div className="lp-make-stage-wrap" ref={stageWrap} aria-hidden="true">
            <div className="lp-make-stage" style={{ width: W, height: H, transform: `scale(${scale.toFixed(4)})` }}>
              {/* 1. What you want to learn, and the message Syntax writes. */}
              <div className="lp-scene-field">
                <span className="lp-scene-field-text">{words.slice(0, typed).join(' ')}</span>
                <span className="lp-scene-caret" style={{ opacity: typed < words.length ? 1 : 0 }} />
              </div>
              <div className="lp-scene-card" style={{ ...show(card), opacity: ease(card) * (1 - fly * 0.55) }}>
                <span className="lp-scene-card-head">Syntax wrote this for you</span>
                <span className="lp-scene-line" style={{ width: '92%' }} />
                <span className="lp-scene-line" style={{ width: '78%' }} />
                <span className="lp-scene-line" style={{ width: '64%' }} />
                <span className="lp-scene-copy" data-done={fly > 0 || undefined}>
                  {fly > 0 ? 'Copied' : 'Copy'}
                </span>
              </div>
              <div
                className="lp-scene-flyer"
                style={{
                  opacity: fly > 0 && pasted < 1 ? 1 : 0,
                  transform: `translate3d(${(fly * 70).toFixed(1)}px, ${(fly * 196).toFixed(1)}px, 0) scale(${(1 - fly * 0.35).toFixed(3)})`,
                }}
              >
                <span className="lp-scene-line" style={{ width: '90%' }} />
                <span className="lp-scene-line" style={{ width: '70%' }} />
              </div>

              {/* 2 and 3. The AI they already use. */}
              <div className="lp-scene-ai" style={show(span(p, 0.2, 0.3), 10)}>
                <div className="lp-scene-ai-bar">
                  <span className="lp-scene-ai-dot" />
                  Your AI
                </div>
                <div className="lp-scene-bubble lp-scene-bubble-you" style={show(pasted, 8)}>
                  <span className="lp-scene-line" style={{ width: '88%' }} />
                  <span className="lp-scene-line" style={{ width: '60%' }} />
                </div>
                <div className="lp-scene-bubble lp-scene-bubble-ai" style={show(reply, 8)}>
                  {LESSONS.map((lesson, i) => (
                    <span
                      key={lesson}
                      className="lp-scene-tile"
                      style={{ opacity: helperPose(i, p).t > 0 ? 0.3 : 1 }}
                    >
                      {lesson}
                    </span>
                  ))}
                </div>
              </div>

              {/* 4. The course it becomes. */}
              <div className="lp-scene-course" style={show(course, 10)}>
                <div className="lp-scene-course-head">
                  <span className="lp-scene-course-planet" style={{ opacity: ease(done), transform: `scale(${(0.6 + 0.4 * ease(done)).toFixed(3)})` }}>
                    <Planet category="math" size={36} initials="none" ariaLabel="" />
                  </span>
                  <span className="lp-scene-course-title">Slopes and Lines</span>
                </div>
                {LESSONS.map((lesson, i) => {
                  const arrived = helperPose(i, p).t >= 1
                  return (
                    <div key={lesson} className="lp-scene-row" data-filled={arrived || undefined}>
                      <span className="lp-scene-row-num">{i + 1}</span>
                      <span className="lp-scene-row-name" style={{ opacity: arrived ? 1 : 0 }}>
                        {lesson}
                      </span>
                    </div>
                  )
                })}
                <span className="lp-scene-start" style={show(done, 8)}>
                  Start
                </span>
                <span className="lp-scene-class" style={show(span(p, 0.86, 0.95), 8)}>
                  <span className="lp-scene-faces">
                    <i />
                    <i />
                    <i />
                  </span>
                  Shared with your class
                </span>
              </div>

              {/* The helpers. */}
              {LESSONS.map((lesson, i) => {
                const pose = helperPose(i, p)
                return (
                  <div
                    key={lesson}
                    className="lp-scene-helper"
                    style={{ opacity: pose.opacity, transform: `translate3d(${pose.x.toFixed(1)}px, ${pose.y.toFixed(1)}px, 0)` }}
                  >
                    <span className="lp-scene-helper-tile">{lesson}</span>
                    <SemaBoundary>
                      <PixelSema size={34} state="bobbing" expression="happy" decorative={true} followCursor={false} animationPaused={pose.opacity === 0} />
                    </SemaBoundary>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
