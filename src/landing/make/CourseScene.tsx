// How a course gets made now (N71): the person connects their AI to Syntax once, then asks it for a
// course in their AI's own chat, and the lessons land in Syntax, checked. There is no message to copy
// and no answer to paste. The scene draws whatever moment it is given, from 0 (start) to 1 (finished);
// the Make a Course page plays it on a clock (N72 item 7).
//
// It is drawn in a fixed 460 by 540 space and scaled to fit, and every moving part is moved with
// transform and opacity only.
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { AI_CHOICES } from '../../site/create/ai'
import { Planet } from '../../site/ui/planet'
import { PixelSema } from '../../site/sema/pixel/PixelSema'
import { SemaBoundary } from '../shared/SemaBoundary'

const W = 460
const H = 540

export const STEPS = [
  {
    title: 'Connect your AI',
    line: "Add Syntax's link to ChatGPT, Gemini or Claude, then sign in. You do this once.",
  },
  {
    title: 'Ask for a course',
    line: "In a chat, pick Syntax and say what you want to learn, the way you'd tell a friend.",
  },
  {
    title: 'Syntax checks it',
    line: "Your AI writes the lessons into Syntax. Syntax works out every answer itself and leaves out any question it can't check.",
  },
  {
    title: 'Play your course',
    line: 'It waits in your library, ready to play. Change any page first if you want.',
  },
] as const

/** Where each step starts, as a moment of the scene from 0 to 1. */
export const STEP_STARTS = [0, 0.25, 0.5, 0.75] as const

/** What the person types in their AI's chat, after choosing Syntax. */
export const ASK = 'slopes, for my grade 9 class'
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

/** Where helper Sema number i is, at progress p: from its lesson in the AI's reply to its row in the course. */
export function helperPose(i: number, p: number): { x: number; y: number; opacity: number; t: number } {
  const t = ease(span(p, 0.53 + i * 0.05, 0.66 + i * 0.05))
  const from = { x: 24, y: 187 + i * 34 }
  const to = { x: 292, y: 222 + i * 46 }
  const arc = Math.sin(Math.PI * t) * 64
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

  // 1. Connect: Syntax's link is copied, and flies into the AI, where it stays as a connection.
  const linkIn = span(p, 0.03, 0.09)
  const copied = p >= 0.12
  const fly = ease(span(p, 0.13, 0.21))
  const connected = span(p, 0.2, 0.25)
  // 2. Ask: "@Syntax" and then the ask, word by word.
  const asking = span(p, 0.26, 0.3)
  const words = ASK.split(' ')
  const typed = Math.round(span(p, 0.3, 0.44) * words.length)
  // 3. The AI hands the lessons to Syntax, and the helpers carry them across.
  const reply = span(p, 0.46, 0.52)
  const course = span(p, 0.48, 0.55)
  // 4. Checked and ready.
  const done = span(p, 0.78, 0.88)

  return (
    <div className="lp-make-stage-wrap" ref={stageWrap} aria-hidden="true">
      <div className="lp-make-stage" style={{ width: W, height: H, transform: `scale(${scale.toFixed(4)})` }}>
        {/* The AI the person already uses. */}
        <div className="lp-scene-ai" style={show(span(p, 0, 0.05), 10)}>
          <div className="lp-scene-ai-bar">
            <span className="lp-scene-ai-marks">
              {AI_CHOICES.map(ai => (
                <img key={ai.id} src={ai.mark} alt="" />
              ))}
            </span>
            Your AI
            <span
              className="lp-scene-plug"
              style={{ opacity: ease(connected), transform: `scale(${(0.7 + 0.3 * ease(connected)).toFixed(3)})` }}
            >
              <span className="lp-scene-plug-dot" />
              Syntax
            </span>
          </div>
          <div className="lp-scene-bubble lp-scene-bubble-you" style={show(asking, 8)}>
            <span className="lp-scene-ask">
              <b>@Syntax</b> {words.slice(0, typed).join(' ')}
              <span className="lp-scene-caret" style={{ opacity: asking > 0 && typed < words.length ? 1 : 0 }} />
            </span>
          </div>
          <div className="lp-scene-bubble lp-scene-bubble-ai" style={show(reply, 8)}>
            <span className="lp-scene-reply">Making it in Syntax</span>
            {LESSONS.map((lesson, i) => (
              <span key={lesson} className="lp-scene-tile" style={{ opacity: helperPose(i, p).t > 0 ? 0.35 : 1 }}>
                {lesson}
              </span>
            ))}
          </div>
        </div>

        {/* Syntax's link, before it goes into the AI. */}
        <div
          className="lp-scene-link"
          style={{
            opacity: ease(linkIn) * (1 - fly),
            transform: `translate3d(${(fly * 86).toFixed(1)}px, ${((1 - ease(linkIn)) * 12 - fly * 430).toFixed(1)}px, 0) scale(${(1 - fly * 0.55).toFixed(3)})`,
          }}
        >
          <span className="lp-scene-link-sema">
            <SemaBoundary>
              <PixelSema
                size={30}
                state="idle"
                expression="happy"
                decorative={true}
                followCursor={false}
                animationPaused={true}
              />
            </SemaBoundary>
          </span>
          <span className="lp-scene-link-text">
            <b>Syntax's link</b>
            <span className="lp-scene-line" style={{ width: '86%' }} />
          </span>
          <span className="lp-scene-copy" data-done={copied || undefined}>
            {copied ? 'Copied' : 'Copy'}
          </span>
        </div>

        {/* The course it becomes, in Syntax. */}
        <div className="lp-scene-course" style={show(course, 10)}>
          <div className="lp-scene-course-head">
            <span
              className="lp-scene-course-planet"
              style={{
                opacity: 0.35 + 0.65 * ease(done),
                transform: `scale(${(0.7 + 0.3 * ease(done)).toFixed(3)})`,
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
            Every answer checked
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
