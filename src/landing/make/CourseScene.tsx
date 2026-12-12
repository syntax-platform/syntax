// How a course gets made (N67 item 3), told as one scene: Syntax writes a message, the person
// pastes it into the AI they already use, pastes the answer back, and little Semas carry the lessons
// into a course. The scene draws whatever moment it is given, from 0 (start) to 1 (finished); the Make
// a Course page plays it on a clock (N70 item 7).
//
// It is drawn in a fixed 460 by 540 space and scaled to fit, and every moving part is moved with
// transform and opacity only.
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { Planet } from '../../site/ui/planet'
import { PixelSema } from '../../site/sema/pixel/PixelSema'
import { SemaBoundary } from '../shared/SemaBoundary'

const W = 460
const H = 540

export const STEPS = [
  {
    title: 'Write what you want to learn',
    line: "Write it the way you'd say it to a friend. Syntax turns it into a prompt.",
  },
  {
    title: 'Paste the prompt into your AI',
    line: "ChatGPT, Gemini or Claude all work. You copy and paste, so there's nothing to connect.",
  },
  {
    title: 'Paste the reply into Syntax',
    line: "Syntax works out every answer itself and drops any question it can't check.",
  },
  {
    title: 'Play your course',
    line: 'Change any page first if you want. The course stays in your library on this device.',
  },
] as const

/** Where each step starts, as a moment of the scene from 0 to 1. */
export const STEP_STARTS = [0, 0.25, 0.5, 0.75] as const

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
  return {
    opacity: e,
    transform: `translate3d(0, ${((1 - e) * rise).toFixed(2)}px, 0)`,
  }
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

export function CourseScene({ progress }: { progress: number }) {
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

  const p = clamp01(progress)
  const words = PROMPT.split(' ')
  const typed = Math.round(span(p, 0.02, 0.14) * words.length)
  const card = span(p, 0.14, 0.22)
  const fly = ease(span(p, 0.27, 0.4))
  const pasted = span(p, 0.38, 0.44)
  const reply = span(p, 0.44, 0.52)
  const course = span(p, 0.5, 0.56)
  const done = span(p, 0.78, 0.88)

  return (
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
              <span key={lesson} className="lp-scene-tile" style={{ opacity: helperPose(i, p).t > 0 ? 0.3 : 1 }}>
                {lesson}
              </span>
            ))}
          </div>
        </div>

        {/* 4. The course it becomes. */}
        <div className="lp-scene-course" style={show(course, 10)}>
          <div className="lp-scene-course-head">
            <span
              className="lp-scene-course-planet"
              style={{
                opacity: ease(done),
                transform: `scale(${(0.6 + 0.4 * ease(done)).toFixed(3)})`,
              }}
            >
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
            <span className="lp-scene-check" aria-hidden="true" />
            Checked and ready
          </span>
        </div>

        {/* The helpers. */}
        {LESSONS.map((lesson, i) => {
          const pose = helperPose(i, p)
          return (
            <div
              key={lesson}
              className="lp-scene-helper"
              style={{
                opacity: pose.opacity,
                transform: `translate3d(${pose.x.toFixed(1)}px, ${pose.y.toFixed(1)}px, 0)`,
              }}
            >
              <span className="lp-scene-helper-tile">{lesson}</span>
              <SemaBoundary>
                <PixelSema
                  size={34}
                  state="bobbing"
                  expression="happy"
                  decorative={true}
                  followCursor={false}
                  animationPaused={pose.opacity === 0}
                />
              </SemaBoundary>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/**
 * Where pressing step i takes the scene: its start, to play from there, or with reduced motion the
 * step already finished, so nothing travels.
 */
export function playStep(i: number, reduced: boolean): number {
  const index = Math.min(STEPS.length - 1, Math.max(0, i))
  if (!reduced) return STEP_STARTS[index]!
  return index === STEPS.length - 1 ? 1 : STEP_STARTS[index + 1]! - 0.001
}
