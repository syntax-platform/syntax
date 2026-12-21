// Converted from (MIT, see LICENCE here):
//   vendor/osu/osu/osu.Game/Screens/Menu/IntroScreen.cs: the black background, the track the intro's clock follows,
//     and ensureEventuallyArrivingAtMenu's 8 second safety net
//   vendor/osu/osu/osu.Game/Screens/Menu/IntroTriangles.cs: GameWideFlash, white and added on top, fading out over
//     1000 ms as the menu loads
//   vendor/osu/osu/osu.Game/Screens/Menu/MainMenu.cs: OnEntering's Buttons.FadeInFromZero(500)
//   vendor/osu/osu/osu.Game/Graphics/Containers/ScalingContainer.cs: the 1024x768 layout scaled to fit the screen
//   osu.Game/Overlays/MusicController.cs (changeTrack): 150 ms Easing.Out fade-out and 220 ms Easing.Out fade-in
//     after 30 ms delay between tracks
// Changes: on a person's first open Syntax plays Welcome then Triangles back to back with a smooth crossfade; on every
// later open it plays Triangles only. Syntax's own interface stands in for osu!'s main menu, with the music tail
// fading out smoothly over 2.4 seconds once Syntax appears. If the browser holds sound back, a quiet prompt shows for
// about a second and fades out so the intro never blocks; a click, tap or key unlocks and syncs the sound mid-intro.

import welcomeAudioUrl from './audio/welcome.m4a?url'
import trianglesAudioUrl from './audio/triangles.m4a?url'
import { delay_step_two, renderWelcomeText, WelcomeIntroSequence } from './IntroWelcome'
import { loadTrianglesFonts, TrianglesIntroSequence } from './IntroTriangles'
import { LogoAnimationRenderer } from './LogoAnimation'
import { applyEasing, Easing } from './Transforms'
import './welcomeIntro.css'

export interface IntroFrame {
  ctx: CanvasRenderingContext2D
  /** One unit of osu!'s 1024x768 layout, in CSS pixels. */
  unit: number
  /** The screen, in CSS pixels. */
  width: number
  height: number
  dpr: number
}

export interface IntroSequence {
  /** When the next part takes over, in ms. */
  readonly length: number
  draw(time: number, frame: IntroFrame): void
}

/** 'full' plays Welcome then Triangles (first open or Settings -> Play); 'triangles' plays Triangles only. */
export type IntroMode = 'full' | 'triangles'

/** IntroScreen.ensureEventuallyArrivingAtMenu */
const SAFETY_NET = 8000
/** GameWideFlash.flash_length */
const FLASH_LENGTH = 1000
/** MainMenu.OnEntering: Buttons.FadeInFromZero(500) */
const MENU_FADE_IN = 500
const SKIP_FADE = 200
/** MusicController.changeTrack: old track fades out over 150 ms, new track fades in over 220 ms after 30 ms. */
const TRACK_FADE_OUT_SEC = 0.15
const TRACK_FADE_IN_DELAY_SEC = 0.03
const TRACK_FADE_IN_SEC = 0.22
/** Keep the music carrying into Syntax as the flash clears, then glide smoothly to silence over 4.5 s. */
const MUSIC_TAIL_HOLD_SEC = 1.0
const MUSIC_TAIL_FADE_MS = 4500
/** How long the start prompt shows before fading out and starting the intro automatically. */
const PROMPT_SHOW_MS = 1800
const PROMPT_FADE_MS = 250
/** Easing.Out as a CSS curve. */
const EASING_OUT = 'cubic-bezier(0.25, 0.46, 0.45, 0.94)'

const TARGET_WIDTH = 1024
const TARGET_HEIGHT = 768
/** Syntax's change: how much of a portrait screen's width the welcome circle (480) fills. */
const PORTRAIT_CIRCLE_SHARE = 0.7

export interface IntroOptions {
  /** A full-screen black element the intro draws into and fades away. */
  overlay: HTMLElement
  sound: boolean
  reducedMotion: boolean
  /** The person already clicked or pressed a key on this page, so sound may start without asking first. */
  gesture: boolean
  mode: IntroMode
  /** Optional AudioContext created synchronously during a user gesture before dynamic import. */
  audioContext?: AudioContext
}

/** ScalingContainer with DrawSizePreservationStrategy.Minimum. */
function layoutUnit(): number {
  const w = window.innerWidth
  const h = window.innerHeight
  const fit = Math.min(w / TARGET_WIDTH, h / TARGET_HEIGHT)
  return w < h ? Math.max(fit, (PORTRAIT_CIRCLE_SHARE * w) / 480) : fit
}

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, parent: HTMLElement): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  node.className = className
  parent.appendChild(node)
  return node
}

function makeEasingOutCurve(from: number, to: number, steps = 64): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(new ArrayBuffer(steps * 4))
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1)
    curve[i] = from + (to - from) * applyEasing(Easing.Out, t)
  }
  return curve
}

const FADE_IN_CURVE = makeEasingOutCurve(0, 1)
const FADE_OUT_CURVE = makeEasingOutCurve(1, 0)

/** Smooth cosine-to-exponential tail curve: gentle onset, even perceptual glide, whisper-quiet end. */
function makeTailFadeCurve(steps = 128): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(new ArrayBuffer(steps * 4))
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1)
    curve[i] = Math.pow((1 + Math.cos(Math.PI * t)) / 2, 1.6)
  }
  curve[steps - 1] = 0
  return curve
}

const TAIL_FADE_CURVE = makeTailFadeCurve()

const nextFrame = () => new Promise<number>(resolve => requestAnimationFrame(resolve))
const delay = (ms: number) => new Promise<void>(resolve => window.setTimeout(resolve, ms))

function isModifierKey(key: string): boolean {
  return key === 'Shift' || key === 'Control' || key === 'Alt' || key === 'Meta'
}

/**
 * Plays the intro inside `overlay` and resolves once Syntax has arrived and the overlay can go.
 * Rejects when something cannot load, so the caller can log it and simply remove the overlay.
 */
export async function playIntro({ overlay, sound, reducedMotion, gesture, mode, audioContext }: IntroOptions): Promise<void> {
  const cleanups: (() => void)[] = []
  let finished = false
  let finish: () => void = () => {}
  const done = new Promise<void>(resolve => {
    finish = resolve
  })
  const root = document.getElementById('root')
  let audioOwnedByFade = false

  const fadeAway = (duration: number) => {
    if (finished) return
    finished = true
    const animation = overlay.animate([{ opacity: 1 }, { opacity: 0 }], { duration, easing: 'linear', fill: 'forwards' })
    animation.onfinish = () => finish()
    // A hidden tab never finishes an animation.
    window.setTimeout(finish, duration + 300)
  }

  const listen = <K extends keyof WindowEventMap>(type: K, handler: (event: WindowEventMap[K]) => void) => {
    window.addEventListener(type, handler, true)
    cleanups.push(() => window.removeEventListener(type, handler, true))
  }

  let audio: PreparedAudio | null = null

  try {
    if (reducedMotion) {
      // A short calm fade instead of motion: "welcome to Syntax" appears, rests, and Syntax fades in.
      const welcomeCanvas = await renderWelcomeText()
      welcomeCanvas.className = 'sx-intro-still'
      welcomeCanvas.style.width = `${(welcomeCanvas.width / 2) * layoutUnit()}px`
      overlay.appendChild(welcomeCanvas)
      listen('keydown', event => event.key === 'Escape' && fadeAway(SKIP_FADE))
      listen('pointerdown', () => fadeAway(SKIP_FADE))
      welcomeCanvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, easing: 'ease-out', fill: 'both' })
      window.setTimeout(() => fadeAway(MENU_FADE_IN), 1400)
      await done
      return
    }

    audio = sound ? prepareAudio(mode, audioContext) : null
    const [welcomeText] = await Promise.all([
      mode === 'full' ? renderWelcomeText() : Promise.resolve(null),
      loadTrianglesFonts(),
    ])

    // Attempt autoplay resume up front before showing any prompt, so browsers that allow autoplay start
    // immediately with sound and zero prompt.
    if (audio && audio.context.state !== 'running') {
      await Promise.race([audio.context.resume().catch(() => {}), delay(80)])
    }

    if (audio && audio.context.state !== 'running' && !gesture) {
      // Call audio.context.resume() synchronously inside the pointerdown/keydown gesture so Safari/Chrome/Firefox
      // never reject it for happening in a post-gesture microtask.
      const resumeInGesture = () => {
        if (audio && audio.context.state !== 'running') {
          void audio.context.resume().catch(() => {})
        }
      }
      const outcome = await showBriefPrompt(overlay, cleanups, resumeInGesture)
      if (outcome === 'skip') {
        fadeAway(SKIP_FADE)
        await done
        return
      }
      if (outcome === 'gesture') {
        await Promise.race([audio.context.resume().catch(() => {}), delay(120)])
      }
    } else if (audio && audio.context.state !== 'running' && gesture) {
      await Promise.race([audio.context.resume().catch(() => {}), delay(120)])
    }

    const canvas = element('canvas', 'sx-intro-canvas', overlay)
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('No 2D canvas')
    const logoCanvas = element('canvas', 'sx-intro-canvas', overlay)
    logoCanvas.style.visibility = 'hidden'
    const logo = new LogoAnimationRenderer(logoCanvas)
    cleanups.push(() => logo.dispose())

    const frame: IntroFrame = { ctx, unit: 1, width: 0, height: 0, dpr: 1 }
    const size = () => {
      frame.unit = layoutUnit()
      frame.dpr = Math.min(window.devicePixelRatio || 1, 2)
      frame.width = window.innerWidth
      frame.height = window.innerHeight
      for (const c of [canvas, logoCanvas]) {
        c.width = Math.round(frame.width * frame.dpr)
        c.height = Math.round(frame.height * frame.dpr)
      }
    }
    size()
    listen('resize', size)

    const welcome = welcomeText ? new WelcomeIntroSequence(welcomeText) : null
    const triangles = new TrianglesIntroSequence(logo)
    const welcomeLength = welcome ? welcome.length : 0
    const totalLength = welcomeLength + triangles.length

    const buffers = audio ? await audio.buffers : null
    let masterGain: GainNode | null = null
    let audioStarted = false
    let start = performance.now()

    const startAudioAt = (elapsedSec: number, leadSec = 0) => {
      if (!audio || !buffers || audioStarted) return
      if (audio.context.state !== 'running') return
      audioStarted = true
      const baseTime = audio.context.currentTime + leadSec
      const handoffSec = welcomeLength / 1000

      // Clean master gain node with zero prior scheduled events so tail fade-outs never overlap or drop to 0.
      const master = audio.context.createGain()
      master.gain.setValueAtTime(1, baseTime)
      master.connect(audio.context.destination)
      masterGain = master

      if (buffers.welcome && elapsedSec < buffers.welcome.duration) {
        const src = audio.context.createBufferSource()
        src.buffer = buffers.welcome
        const gain = audio.context.createGain()
        if (elapsedSec > 0.02) {
          gain.gain.setValueAtTime(0, baseTime)
          gain.gain.linearRampToValueAtTime(1, baseTime + 0.015)
        } else {
          gain.gain.setValueAtTime(1, baseTime)
        }
        // Crossfade welcome out at delay_step_two on osu!'s 150 ms Easing.Out curve.
        const fadeStart = baseTime + Math.max(0.02, handoffSec - elapsedSec)
        if (elapsedSec < handoffSec) {
          gain.gain.setValueCurveAtTime(FADE_OUT_CURVE, fadeStart, TRACK_FADE_OUT_SEC)
        } else {
          const remaining = Math.max(0.02, handoffSec + TRACK_FADE_OUT_SEC - elapsedSec)
          gain.gain.setValueCurveAtTime(FADE_OUT_CURVE, baseTime + 0.02, remaining)
        }
        src.connect(gain).connect(master)
        src.start(baseTime, elapsedSec)
      }

      if (buffers.triangles) {
        const triOffset = elapsedSec - handoffSec
        if (triOffset < buffers.triangles.duration) {
          const src = audio.context.createBufferSource()
          src.buffer = buffers.triangles
          const gain = audio.context.createGain()
          if (mode === 'full' && triOffset < 0) {
            // Start triangles on osu!'s MusicController.changeTrack curve: 30 ms delay, 220 ms Easing.Out fade-in.
            const triStart = baseTime + -triOffset + TRACK_FADE_IN_DELAY_SEC
            gain.gain.setValueAtTime(0, baseTime)
            gain.gain.setValueCurveAtTime(FADE_IN_CURVE, triStart, TRACK_FADE_IN_SEC)
            src.connect(gain).connect(master)
            src.start(triStart, 0)
          } else {
            const offset = Math.max(0, triOffset)
            if (offset > 0.02) {
              gain.gain.setValueAtTime(0, baseTime)
              gain.gain.linearRampToValueAtTime(1, baseTime + 0.015)
            } else {
              gain.gain.setValueAtTime(1, baseTime)
            }
            src.connect(gain).connect(master)
            src.start(baseTime, offset)
          }
        }
      }
    }

    if (audio && buffers && audio.context.state === 'running') {
      const lead = 0.05
      start = performance.now() + lead * 1000
      startAudioAt(0, lead)
    }

    const fadeOutSound = (durationMs: number, holdSec = 0) => {
      if (!audio || !audioStarted || !masterGain) return
      audioOwnedByFade = true
      const now = audio.context.currentTime
      const fadeStart = now + Math.max(0.02, holdSec)
      const durationSec = durationMs / 1000
      masterGain.gain.cancelScheduledValues(now)
      masterGain.gain.setValueAtTime(1, now)
      if (holdSec > 0) {
        try {
          masterGain.gain.setValueCurveAtTime(TAIL_FADE_CURVE, fadeStart, durationSec)
        } catch {
          masterGain.gain.setValueAtTime(1, fadeStart)
          masterGain.gain.linearRampToValueAtTime(0, fadeStart + durationSec)
        }
      } else {
        masterGain.gain.linearRampToValueAtTime(0, now + durationSec)
      }
      const ctxToClose = audio.context
      window.setTimeout(() => void ctxToClose.close().catch(() => {}), (Math.max(0.02, holdSec) + durationSec) * 1000 + 250)
    }

    const skip = () => {
      if (finished) return
      fadeOutSound(SKIP_FADE, 0)
      fadeAway(SKIP_FADE)
    }

    /** If sound is waiting for a gesture, unlock and sync it without skipping; returns true if handled. */
    const tryUnlockAudio = (): boolean => {
      if (!audio || !buffers || audioStarted) return false
      const ctxToResume = audio.context
      void ctxToResume
        .resume()
        .then(() => {
          if (finished || audioStarted) return
          startAudioAt(Math.max(0, (performance.now() - start) / 1000))
        })
        .catch(() => {})
      return true
    }

    // LoadMenu: Syntax arrives as osu!'s main menu does, under a white flash, while the music tail fades smoothly.
    const arrive = () => {
      if (finished) return
      finished = true
      fadeOutSound(MUSIC_TAIL_FADE_MS, MUSIC_TAIL_HOLD_SEC)
      canvas.remove()
      logoCanvas.remove()
      overlay.style.background = '#fff'
      overlay.style.mixBlendMode = 'plus-lighter'
      overlay.style.pointerEvents = 'none'
      root?.removeAttribute('inert')
      root?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: MENU_FADE_IN, easing: 'linear' })
      const flash = overlay.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FLASH_LENGTH, easing: EASING_OUT, fill: 'forwards' })
      flash.onfinish = () => finish()
      window.setTimeout(finish, FLASH_LENGTH + 300)
    }

    // The click that started the intro is still on its way; listen from the next frame.
    await nextFrame()
    listen('keydown', event => {
      if (event.repeat || isModifierKey(event.key)) return
      if (event.key === 'Escape') {
        skip()
        return
      }
      if (tryUnlockAudio()) return
      if (event.key === 'Enter' || event.key === ' ') skip()
    })
    listen('pointerdown', () => {
      if (tryUnlockAudio()) return
      skip()
    })

    const safety = window.setTimeout(() => {
      if (finished) return
      fadeOutSound(SKIP_FADE, 0)
      arrive()
    }, welcomeLength + SAFETY_NET)
    cleanups.push(() => window.clearTimeout(safety))

    const draw = (now: number) => {
      if (finished) return
      const time = Math.max(0, now - start)
      ctx.setTransform(frame.dpr, 0, 0, frame.dpr, 0, 0)
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 1
      // IntroScreen.CreateBackground: Colour = Color4.Black
      ctx.fillStyle = '#000'
      ctx.fillRect(0, 0, frame.width, frame.height)

      if (welcome && time < welcome.length + welcome.handoffDuration) {
        welcome.draw(time, frame)
      }
      if (time >= welcomeLength && time < totalLength) {
        triangles.draw(time - welcomeLength, frame)
      } else if (time >= totalLength) {
        arrive()
        return
      }
      requestAnimationFrame(draw)
    }
    requestAnimationFrame(draw)
    await done
  } finally {
    finished = true
    if (audio && !audioOwnedByFade && audio.context.state !== 'closed') {
      void audio.context.close().catch(() => {})
    }
    for (const cleanup of cleanups) cleanup()
  }
}

interface PreparedAudio {
  context: AudioContext
  buffers: Promise<{ welcome: AudioBuffer | null; triangles: AudioBuffer }>
}

async function decodeUrl(context: AudioContext, url: string): Promise<AudioBuffer> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`The intro sound answered ${response.status}`)
  const bytes = await response.arrayBuffer()
  return context.decodeAudioData(bytes)
}

function prepareAudio(mode: IntroMode, existingContext?: AudioContext): PreparedAudio {
  const context = existingContext ?? new AudioContext()
  const buffers = Promise.all([
    mode === 'full' ? decodeUrl(context, welcomeAudioUrl) : Promise.resolve(null),
    decodeUrl(context, trianglesAudioUrl),
  ]).then(([welcome, triangles]) => ({ welcome, triangles }))
  // Surfaced where it is awaited; this keeps an early failure from being reported as unhandled.
  buffers.catch(() => {})
  return { context, buffers }
}

type PromptOutcome = 'gesture' | 'timeout' | 'skip'

/**
 * Shows a quiet start prompt, then fades it out and resolves 'timeout' so the intro starts automatically without
 * ever getting stuck. Listening on the full overlay and invoking `onGesture` synchronously inside pointerdown or
 * keydown ensures AudioContext.resume() always runs inside the active user gesture.
 */
function showBriefPrompt(
  overlay: HTMLElement,
  cleanups: (() => void)[],
  onGesture: () => void,
): Promise<PromptOutcome> {
  const prompt = element('button', 'sx-intro-prompt', overlay)
  prompt.type = 'button'
  const touch = typeof window.matchMedia === 'function' && window.matchMedia('(hover: none)').matches
  prompt.textContent = touch ? 'Tap Anywhere for Sound' : 'Click or Press Any Key for Sound'
  if (!touch) element('span', 'sx-intro-hint', prompt).textContent = 'Esc to Skip'
  prompt.focus({ preventScroll: true })

  return new Promise(resolve => {
    let settled = false
    const finishPrompt = (outcome: PromptOutcome, fade: boolean) => {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      window.removeEventListener('keydown', onKey, true)
      overlay.removeEventListener('pointerdown', onPointer, true)
      if (!fade) {
        prompt.remove()
        resolve(outcome)
        return
      }
      const anim = prompt.animate([{ opacity: getComputedStyle(prompt).opacity }, { opacity: 0 }], {
        duration: PROMPT_FADE_MS,
        easing: 'ease-out',
        fill: 'forwards',
      })
      let done = false
      const complete = () => {
        if (done) return
        done = true
        prompt.remove()
        resolve(outcome)
      }
      anim.onfinish = complete
      window.setTimeout(complete, PROMPT_FADE_MS + 100)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || isModifierKey(event.key)) return
      event.preventDefault()
      if (event.key === 'Escape') {
        finishPrompt('skip', false)
        return
      }
      onGesture()
      finishPrompt('gesture', false)
    }
    const onPointer = () => {
      onGesture()
      finishPrompt('gesture', false)
    }
    const timer = window.setTimeout(() => finishPrompt('timeout', true), PROMPT_SHOW_MS)
    window.addEventListener('keydown', onKey, true)
    overlay.addEventListener('pointerdown', onPointer, true)
    cleanups.push(() => {
      window.clearTimeout(timer)
      window.removeEventListener('keydown', onKey, true)
      overlay.removeEventListener('pointerdown', onPointer, true)
    })
  })
}
