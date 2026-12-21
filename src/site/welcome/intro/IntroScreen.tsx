import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { SyntaxLogo, SyntaxS } from '../../components/SyntaxLogo'
import { prepareSound } from './introSound'
import './welcomeIntro.css'

/** 'full' opens on the word "welcome", held while the S is drawn (the first open, or Play in Settings); 'short' is the S alone. */
export type IntroMode = 'full' | 'short'

export interface IntroOptions {
  /** A full-screen element the intro draws into. The caller removes it once this resolves. */
  overlay: HTMLElement
  sound: boolean
  mode: IntroMode
  /** Made inside the click that asked for the intro, so its sound is allowed. */
  audioContext?: AudioContext
}

/** Every time below is in ms and sits on a beat of audio/triangles.m4a, or of audio/welcome.m4a for the word. */
const WORD = { at: 240, leave: 1560, length: 1500 }
const LINE = { at: 200, duration: 860 }
const TRIM = { at: 1060, duration: 240 }
const SLABS = [
  { at: 1450, from: 1 },
  { at: 1650, from: -1 },
  { at: 1850, from: 1 },
]
const SLAB_DURATION = 200
const FALL = { at: 2060, duration: 900 }
const LAND = FALL.at + FALL.duration
const SPRING = 460
/** Where the key will be is measured this long before the fall, when Home has had time to appear. */
const AIM_EARLY = 120
const LEAD = 60
const LEAVE_FADE = 220
const SKIP_FADE = 100

const SLAM = 'cubic-bezier(0.16, 1, 0.3, 1)'
const JUMP = 'steps(1, end)'
/** The S's box against the shorter side of the window; the S itself is a little over half its box. */
const BIG = 1.5
/** The key's face, blown up until its round corners are outside any window. */
const COVER = 1.3

/** How far down a landed key is pressed, as a share of its depth, and its depth as a share of its width. */
const PRESSED = 0.85
const DEPTH = 0.075

interface Spot {
  size: number
  left: number
  top: number
}

/** The S key in the middle of Home, when Home is what is behind the intro. */
function homeKey(): HTMLElement | null {
  for (const key of document.querySelectorAll<HTMLElement>('.sx-logo')) {
    if (key.closest('.sx-intro')) continue
    const box = key.getBoundingClientRect()
    const x = box.left + box.width / 2 - window.innerWidth / 2
    const y = box.top + box.height / 2 - window.innerHeight / 2
    if (box.width >= 100 && Math.hypot(x, y) < box.width / 2) return key
  }
  return null
}

function spotOf(key: HTMLElement): Spot {
  const { left, top, width } = key.getBoundingClientRect()
  return { size: width, left, top }
}

/** Home's own rule for its key, for when Home is not there to measure. */
function middleSpot(): Spot {
  const size = Math.min(232, Math.max(148, Math.min(window.innerWidth, window.innerHeight) * 0.24))
  return { size, left: (window.innerWidth - size) / 2, top: (window.innerHeight - size * (1 + DEPTH)) / 2 }
}

const wait = (ms: number) => new Promise<void>(resolve => window.setTimeout(resolve, ms))

/**
 * The S as one line running in from the right edge of the window and out at the left. Straight parts grow and each
 * turn is a half ring swinging out from behind a straight edge, so nothing but transforms moves.
 */
function Line() {
  return (
    <div className="sx-intro-s" data-part="line">
      <i className="sx-intro-tail" data-end="in" data-part="tail"><i data-draw="tail-in" /></i>
      <i className="sx-intro-bar" data-row="1" data-draw="top" />
      <i className="sx-intro-turn" data-side="left"><i data-draw="turn-left" /></i>
      <i className="sx-intro-bar" data-row="2" data-draw="middle" />
      <i className="sx-intro-turn" data-side="right"><i data-draw="turn-right" /></i>
      <i className="sx-intro-bar" data-row="3" data-draw="bottom" />
      <i className="sx-intro-tail" data-end="out" data-part="tail"><i data-draw="tail-out" /></i>
    </div>
  )
}

function Stage({ mode }: { mode: IntroMode }) {
  return (
    <div className="sx-intro" aria-hidden="true">
      <div data-part="fall">
        <i className="sx-intro-face" data-part="face" />
        <SyntaxS className="sx-intro-big" />
      </div>
      <div className="sx-intro-field" data-part="field">
        <Line />
        {mode === 'full' && (
          <p className="sx-intro-words">
            <span data-part="hold"><b data-part="word">welcome</b></span>
          </p>
        )}
        {SLABS.map(({ at }) => (
          <div key={at} className="sx-intro-slab" data-part="slab"><SyntaxS className="sx-intro-big" /></div>
        ))}
      </div>
      <div className="sx-intro-key" data-part="key"><SyntaxLogo /></div>
    </div>
  )
}

/** Lengths along the line in the S's own 64 units, so the pen moves at one speed through every part of it. */
function lineParts(tail: number): { name: string; length: number; from: string; to: string }[] {
  const turn = Math.PI * 7.25
  const grow = { from: 'scaleX(0)', to: 'scaleX(1)' }
  return [
    { name: 'tail-in', length: tail, ...grow },
    { name: 'top', length: 20.75, ...grow },
    { name: 'turn-left', length: turn, from: 'rotate(180deg)', to: 'rotate(0deg)' },
    { name: 'middle', length: 13.5, ...grow },
    { name: 'turn-right', length: turn, from: 'rotate(-180deg)', to: 'rotate(0deg)' },
    { name: 'bottom', length: 20.75, ...grow },
    { name: 'tail-out', length: tail, ...grow },
  ]
}

/**
 * Plays the intro and resolves once Syntax can be used. Everything is scheduled at the start as transform and opacity
 * animations, so it stays smooth while Home is being built behind it.
 *
 * The room is drawn in the key's letter colour and the S in its face colour. Three slabs swap the two, which leaves the
 * whole window as the key's face; the face then falls away into the key, uncovering Syntax around it.
 */
export async function playIntro({ overlay, sound, mode, audioContext }: IntroOptions): Promise<void> {
  const cleanups: (() => void)[] = []
  let skipped = false
  let skip = () => {}
  const skipping = new Promise<void>(resolve => {
    skip = () => {
      skipped = true
      resolve()
    }
  })
  const listen = <K extends keyof WindowEventMap>(type: K, handler: (event: WindowEventMap[K]) => void) => {
    window.addEventListener(type, handler, true)
    cleanups.push(() => window.removeEventListener(type, handler, true))
  }
  listen('keydown', event => {
    // A held key is left over from before; a browser shortcut still does its own job.
    if (event.repeat) return
    if (!event.metaKey && !event.ctrlKey && !event.altKey) {
      event.preventDefault()
      event.stopPropagation()
    }
    skip()
  })
  listen('pointerdown', () => {
    swallowNextClick()
    skip()
  })
  listen('resize', () => skip())

  const soundReady = sound ? prepareSound(mode === 'full', audioContext) : undefined
  const host = document.createElement('div')
  overlay.appendChild(host)
  const react = createRoot(host)
  cleanups.push(() => react.unmount())

  let freeKey = () => {}

  try {
    const music = await Promise.race([soundReady, skipping])
    if (skipped) return
    if (mode === 'full') {
      await Promise.race([document.fonts?.load('800 1em "Plus Jakarta Sans Variable"').catch(() => []), wait(400), skipping])
      if (skipped) return
    }
    flushSync(() => react.render(<Stage mode={mode} />))
    const stage = host.firstElementChild as HTMLElement
    const part = (name: string) => [...stage.querySelectorAll<HTMLElement>(`[data-part="${name}"]`)]
    const key = part('key')[0]
    const face = part('face')[0]
    const bigS = stage.querySelector('.sx-intro-big') as SVGElement
    const width = window.innerWidth
    const height = window.innerHeight
    const box = Math.min(width, height) * BIG
    const cover = Math.max(width, height) * COVER
    const unit = box / 64
    const tail = Math.max(1, (width / 2) / unit - 14)
    // The key's own colours, so the last frame of the fall and the key are one colour in either theme.
    const colours = getComputedStyle(key.firstElementChild!)
    stage.style.setProperty('--face', colours.getPropertyValue('--logo-face'))
    stage.style.setProperty('--letter', colours.getPropertyValue('--logo-ink'))
    stage.style.setProperty('--u', `${unit}px`)
    stage.style.setProperty('--tail', `${tail}`)
    stage.style.setProperty('--cover', `${cover}px`)

    const zero = Number(document.timeline.currentTime ?? performance.now()) + LEAD
    const opening = mode === 'full' ? WORD.length : 0
    const play = (el: Element, at: number, duration: number, frames: Keyframe[], easing = 'linear') => {
      const animation = el.animate(frames, { delay: at, duration, easing, fill: 'both' })
      animation.startTime = zero
      return animation
    }
    const until = (at: number) =>
      Promise.race([wait(zero + at - Number(document.timeline.currentTime ?? performance.now())), skipping])

    // The word keeps growing for as long as the voice holds it, and leaves as the line arrives.
    for (const el of part('hold')) {
      play(el, WORD.at, WORD.leave + 260 - WORD.at, [{ transform: 'scale(0.94)' }, { transform: 'scale(1.06)' }], 'cubic-bezier(0.2, 0.6, 0.4, 1)')
    }
    for (const el of part('word')) {
      const total = WORD.leave + 260 - WORD.at
      play(el, WORD.at, total, [
        { transform: 'translateY(160%)', easing: SLAM },
        { transform: 'translateY(0)', offset: 420 / total },
        { transform: 'translateY(0)', offset: (WORD.leave - WORD.at) / total, easing: 'cubic-bezier(0.7, 0, 0.84, 0)' },
        { transform: 'translateY(-160%)' },
      ])
    }

    const parts = lineParts(tail)
    const whole = parts.reduce((sum, { length }) => sum + length, 0)
    let before = 0
    for (const { name, length, from, to } of parts) {
      const start = before / whole
      const end = (before += length) / whole
      const el = stage.querySelector(`[data-draw="${name}"]`)!
      play(el, opening + LINE.at + start * LINE.duration, (end - start) * LINE.duration, [{ transform: from }, { transform: to }])
      // Before its turn a part has no width, but its edge could still show as a hairline.
      play(el, opening + LINE.at + start * LINE.duration, 1, [{ opacity: 0 }, { opacity: 1 }], 'steps(1, start)')
    }
    for (const el of part('tail')) {
      play(el, opening + TRIM.at, TRIM.duration, [{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], SLAM)
    }
    part('slab').forEach((el, i) => {
      const { at, from } = SLABS[i]
      play(el, opening + at, SLAB_DURATION, [{ transform: `translateX(${from * 100}%)` }, { transform: 'none' }], SLAM)
    })
    play(part('field')[0], opening + FALL.at, 1, [{ opacity: 1 }, { opacity: 0 }], JUMP)
    play(part('fall')[0], opening + LAND, 1, [{ opacity: 1 }, { opacity: 0 }], JUMP)
    key.style.opacity = '0'
    // The stage covers everything itself from here on, and lets Syntax through as the face falls.
    overlay.style.background = 'none'
    music?.start(LEAD, opening)

    await until(opening + FALL.at - AIM_EARLY)
    if (skipped) return
    // The face lands on Home's own key and presses that, so there is nothing to swap afterwards. Anywhere else the
    // intro lands on a key of its own.
    const home = homeKey()
    const spot = home ? spotOf(home) : middleSpot()
    if (!home) {
      key.style.cssText = `left: ${spot.left}px; top: ${spot.top}px; --logo-size: ${spot.size}px`
    }
    const landing = home ?? (key.firstElementChild as HTMLElement)
    const depth = spot.size * DEPTH
    const dx = spot.left + spot.size / 2 - width / 2
    const dy = spot.top + spot.size / 2 + depth * PRESSED - height / 2
    // Shrinking by equal ratios looks like one steady fall, whatever the size it starts from.
    const fall = (from: number) =>
      Array.from({ length: 41 }, (_, i) => {
        const done = (i / 40) ** 3.4
        return { transform: `translate(${dx * done}px, ${dy * done}px) scale(${(spot.size / from) ** done})` }
      })
    play(face, opening + FALL.at, FALL.duration, fall(cover))
    play(bigS, opening + FALL.at, FALL.duration, fall(box))
    const onLanding = [
      play(landing, opening + LAND, 1, [{ opacity: 0 }, { opacity: 1 }], JUMP),
      play(landing.querySelector('.sx-logo-face')!, opening + LAND, SPRING, [
        { transform: `translateY(${depth * PRESSED}px)`, easing: 'cubic-bezier(0.3, 0, 0.3, 1)' },
        { transform: `translateY(${depth * -0.35}px)`, offset: 0.5, easing: 'cubic-bezier(0.4, 0, 0.4, 1)' },
        { transform: 'translateY(0)' },
      ]),
    ]
    freeKey = () => onLanding.forEach(animation => animation.cancel())

    await until(opening + LAND)
    if (skipped) return
    music?.arrive()
    await until(opening + LAND + SPRING + 40)
    if (skipped || home) return
    key.animate([{ opacity: 1 }, { opacity: 0 }], { duration: LEAVE_FADE, easing: 'ease-out', fill: 'forwards' })
    await wait(LEAVE_FADE)
  } finally {
    freeKey()
    void soundReady?.then(music => music.stop())
    if (skipped) {
      overlay.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: SKIP_FADE, fill: 'forwards' })
      await wait(SKIP_FADE)
    }
    for (const cleanup of cleanups) cleanup()
  }
}

/** The click that follows a skipping press must not also press whatever appears under it. */
function swallowNextClick() {
  const swallow = (event: Event) => {
    event.preventDefault()
    event.stopPropagation()
  }
  const release = () => window.setTimeout(() => window.removeEventListener('click', swallow, true), 350)
  window.addEventListener('click', swallow, { capture: true, once: true })
  window.addEventListener('pointerup', release, { once: true })
  window.addEventListener('pointercancel', release, { once: true })
}

