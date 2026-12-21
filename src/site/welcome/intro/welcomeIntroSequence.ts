// Ported from osu! (MIT, see LICENCE here):
//   osu.Game/Screens/Menu/IntroWelcome.cs: the sequence, its timings and easings (WelcomeIntroSequence)
//   osu.Game/Screens/Menu/LogoVisualisation.cs: the ring of bars and how they rise and decay
//   osu.Game/Screens/Menu/IntroScreen.cs: the black background and the 8 second safety net
//   osu.Game/Screens/Menu/MainMenu.cs: the menu arriving with FadeInFromZero(500)
//   osu.Game/Graphics/Containers/ScalingContainer.cs: the 1024x768 layout scaled to fit the screen (larger on portrait phones)
// Changes: drawn with a 2D canvas and one DOM text element in the browser. osu!'s name, logo and welcome text picture
// are not used: Syntax's own words, wordmark and accent colour stand in their place. The bars read piano levels
// measured once ahead of time (audio/pianoLevels.ts) rather than live audio, so they move the same with sound off.

import audioUrl from './audio/welcome-intro.m4a?url'
import { PIANO_LEVELS } from './audio/pianoLevels'
import { easeNone, easeOut, progress } from './easing'
import './welcomeIntro.css'

/** IntroWelcome.delay_step_two: when the menu takes over. */
const DELAY_STEP_TWO = 2142
const FADE_IN_SEQUENCE = 1800
const TEXT_OPEN = 400
/** MainMenu: Buttons.FadeInFromZero(500) as the menu arrives. */
const MENU_FADE_IN = 500
const SKIP_FADE = 200
/** IntroScreen.ensureEventuallyArrivingAtMenu */
const SAFETY_NET = 8000

const TARGET_WIDTH = 1024
const TARGET_HEIGHT = 768
const CIRCLE_SIZE = 480
/** Syntax's change: how much of a portrait screen's width the circle fills. */
const PORTRAIT_CIRCLE_SHARE = 0.7
/** OsuLogo.SCALE_ADJUST, the visualiser's size inside the circle's container. */
const SCALE_ADJUST = 0.94

// LogoVisualisation
const INDEX_CHANGE = 5
const BAR_LENGTH = 600
const BARS_PER_VISUALISER = 200
const VISUALISER_ROUNDS = 5
const DECAY_PER_MILLISECOND = 0.0024
const TIME_BETWEEN_UPDATES = 50
const AMPLITUDE_DEAD_ZONE = 1 / BAR_LENGTH
/** The intro is never in kiai time. */
const KIAI_MULTIPLIER = 0.5
/** osu! draws Color4.DarkBlue at 0.2 alpha, added on top. Syntax uses its own accent. */
const BAR_COLOUR = 'rgba(29, 85, 238, 0.2)'

const LEVEL_FRAMES = 43
const LEVEL_TOP = 0.5

export interface WelcomeIntroOptions {
  /** A full-screen black element the intro draws into and fades away. */
  overlay: HTMLElement
  sound: boolean
  reducedMotion: boolean
  /** The person already clicked or pressed a key on this page, so sound may start without asking first. */
  gesture: boolean
}

function decodeLevels(): Float32Array {
  const raw = atob(PIANO_LEVELS)
  const out = new Float32Array(raw.length)
  for (let i = 0; i < raw.length; i++) {
    const q = raw.charCodeAt(i) / 255
    out[i] = q * q * LEVEL_TOP
  }
  return out
}

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, parent: HTMLElement): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  node.className = className
  parent.appendChild(node)
  return node
}

const nextFrame = () => new Promise<number>(resolve => requestAnimationFrame(resolve))

/**
 * Plays the welcome intro inside `overlay` and resolves once it has faded away and Syntax shows through.
 * Rejects when the sound cannot load, so the caller can log it and simply remove the overlay.
 */
export async function playWelcomeIntro({ overlay, sound, reducedMotion, gesture }: WelcomeIntroOptions): Promise<void> {
  const cleanups: (() => void)[] = []
  let finished = false
  let finish: () => void = () => {}
  const done = new Promise<void>(resolve => {
    finish = resolve
  })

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

  const text = element('div', 'sx-intro-text', overlay)
  text.setAttribute('aria-hidden', 'true')
  element('span', 'sx-intro-lead', text).textContent = 'welcome to'
  element('span', 'sx-intro-mark', text).textContent = 'Syntax'

  const layout = () => {
    const w = window.innerWidth
    const h = window.innerHeight
    const fit = Math.min(w / TARGET_WIDTH, h / TARGET_HEIGHT)
    // A portrait phone would shrink the 1024x768 layout to a small circle; there the circle takes 70% of the width.
    const unit = w < h ? Math.max(fit, (PORTRAIT_CIRCLE_SHARE * w) / CIRCLE_SIZE) : fit
    overlay.style.setProperty('--sx-intro-unit', `${unit}px`)
    return unit
  }
  let unit = layout()

  try {
    if (reducedMotion) {
      // A short calm fade instead of motion: the words appear, rest, and Syntax fades in.
      listen('keydown', event => event.key === 'Escape' && fadeAway(SKIP_FADE))
      listen('pointerdown', () => fadeAway(SKIP_FADE))
      text.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, easing: 'ease-out', fill: 'both' })
      window.setTimeout(() => fadeAway(MENU_FADE_IN), 1400)
      await done
      return
    }

    const levels = decodeLevels()
    const audio = sound ? await prepareAudio(cleanups) : null

    if (audio && audio.context.state !== 'running' && !gesture) {
      // Browsers hold sound back until the person clicks or presses a key, so ask once, quietly.
      const started = await askToStart(overlay, cleanups)
      if (!started) {
        fadeAway(SKIP_FADE)
        await done
        return
      }
      await audio.context.resume().catch(() => {})
    }

    const canvas = element('canvas', 'sx-intro-canvas', overlay)
    overlay.insertBefore(canvas, text)
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('No 2D canvas')

    let dpr = 1
    let width = 0
    let height = 0
    const size = () => {
      unit = layout()
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
    }
    size()
    listen('resize', size)

    const buffer = audio ? await audio.buffer : null
    let gain: GainNode | null = null
    if (audio && buffer) {
      const source = audio.context.createBufferSource()
      source.buffer = buffer
      gain = audio.context.createGain()
      source.connect(gain).connect(audio.context.destination)
      source.onended = () => void audio.context.close().catch(() => {})
      source.start()
    }

    const skip = () => {
      if (finished) return
      if (gain && audio) {
        const now = audio.context.currentTime
        gain.gain.setValueAtTime(gain.gain.value, now)
        gain.gain.linearRampToValueAtTime(0, now + SKIP_FADE / 1000)
        window.setTimeout(() => void audio.context.close().catch(() => {}), SKIP_FADE + 50)
      }
      fadeAway(SKIP_FADE)
    }
    // The click that started the intro is still on its way; listen from the next frame.
    await nextFrame()
    listen('keydown', event => (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') && skip())
    listen('pointerdown', skip)
    const safety = window.setTimeout(skip, SAFETY_NET)
    cleanups.push(() => window.clearTimeout(safety))

    const amplitudes = new Float32Array(BARS_PER_VISUALISER)
    const temporal = new Float32Array(BARS_PER_VISUALISER)
    let indexOffset = 0
    let nextUpdate = TIME_BETWEEN_UPDATES
    const start = performance.now()
    let last = start

    const barWidth = (CIRCLE_SIZE * SCALE_ADJUST * Math.sqrt(2 * (1 - Math.cos((2 * Math.PI) / BARS_PER_VISUALISER)))) / 2
    const radius = (CIRCLE_SIZE * SCALE_ADJUST) / 2

    // LogoVisualisation.updateAmplitudes, every 50 ms without catching up.
    const updateAmplitudes = (time: number) => {
      const frame = Math.min(LEVEL_FRAMES - 1, Math.max(0, Math.round(time / TIME_BETWEEN_UPDATES) - 1))
      temporal.set(levels.subarray(frame * BARS_PER_VISUALISER, (frame + 1) * BARS_PER_VISUALISER))
      for (let i = 0; i < BARS_PER_VISUALISER; i++) {
        const target = temporal[(i + indexOffset) % BARS_PER_VISUALISER] * KIAI_MULTIPLIER
        if (target > amplitudes[i]) amplitudes[i] = target
      }
      indexOffset = (indexOffset + INDEX_CHANGE) % BARS_PER_VISUALISER
    }

    const draw = (now: number) => {
      if (finished) return
      const time = now - start
      if (time >= DELAY_STEP_TWO) {
        // The sequence expires and the menu fades in over the black.
        canvas.remove()
        text.remove()
        fadeAway(MENU_FADE_IN)
        return
      }

      while (time >= nextUpdate) {
        updateAmplitudes(nextUpdate)
        nextUpdate = time - nextUpdate >= TIME_BETWEEN_UPDATES ? time + TIME_BETWEEN_UPDATES : nextUpdate + TIME_BETWEEN_UPDATES
      }
      const decay = (now - last) * DECAY_PER_MILLISECOND
      last = now
      for (let i = 0; i < BARS_PER_VISUALISER; i++) {
        // 3% of extra bar length so a bar near its end drops a little faster.
        amplitudes[i] = Math.max(0, amplitudes[i] - decay * (amplitudes[i] + 0.03))
      }

      // scaleContainer.ScaleTo(0.9f).ScaleTo(1, delay_step_two); scaleContainer.FadeInFromZero(1800);
      // welcomeText.ScaleTo(new Vector2(1, 0)).ScaleTo(Vector2.One, 400, Easing.Out);
      const scale = 0.9 + 0.1 * progress(time, 0, DELAY_STEP_TWO, easeNone)
      const alpha = progress(time, 0, FADE_IN_SEQUENCE, easeNone)
      const textOpen = progress(time, 0, TEXT_OPEN, easeOut)

      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 1
      ctx.fillStyle = '#000'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.setTransform(dpr * unit * scale, 0, 0, dpr * unit * scale, (dpr * width) / 2, (dpr * height) / 2)
      ctx.globalAlpha = alpha

      const bars = new Path2D()
      let any = false
      for (let i = 0; i < BARS_PER_VISUALISER; i++) {
        const length = BAR_LENGTH * amplitudes[i]
        if (amplitudes[i] < AMPLITUDE_DEAD_ZONE) continue
        any = true
        const rotation = (i / BARS_PER_VISUALISER) * 2 * Math.PI
        const cos = Math.cos(rotation)
        const sin = Math.sin(rotation)
        const x = cos * radius
        const y = sin * radius
        const bx = (-sin * barWidth) / 2
        const by = (cos * barWidth) / 2
        bars.moveTo(x - bx, y - by)
        bars.lineTo(x - bx + cos * length, y - by + sin * length)
        bars.lineTo(x + bx + cos * length, y + by + sin * length)
        bars.lineTo(x + bx, y + by)
        bars.closePath()
      }
      if (any) {
        ctx.globalCompositeOperation = 'lighter'
        ctx.fillStyle = BAR_COLOUR
        for (let j = 0; j < VISUALISER_ROUNDS; j++) {
          ctx.fill(bars)
          ctx.rotate((2 * Math.PI) / VISUALISER_ROUNDS)
        }
        ctx.globalCompositeOperation = 'source-over'
      }
      ctx.fillStyle = '#000'
      ctx.beginPath()
      ctx.arc(0, 0, CIRCLE_SIZE / 2, 0, 2 * Math.PI)
      ctx.fill()

      text.style.opacity = String(alpha)
      text.style.transform = `translate(-50%, -50%) scale(${scale}, ${scale * textOpen})`
      requestAnimationFrame(draw)
    }
    requestAnimationFrame(draw)
    await done
  } finally {
    finished = true
    for (const cleanup of cleanups) cleanup()
  }
}

interface PreparedAudio {
  context: AudioContext
  buffer: Promise<AudioBuffer>
}

async function prepareAudio(cleanups: (() => void)[]): Promise<PreparedAudio> {
  const context = new AudioContext()
  const buffer = fetch(audioUrl)
    .then(response => {
      if (!response.ok) throw new Error(`The intro sound answered ${response.status}`)
      return response.arrayBuffer()
    })
    .then(bytes => context.decodeAudioData(bytes))
  // Surfaced where it is awaited; this keeps an early failure from being reported as unhandled.
  buffer.catch(() => {})
  cleanups.push(() => {
    if (context.state !== 'closed' && context.state !== 'running') void context.close().catch(() => {})
  })
  return { context, buffer }
}

/** Resolves true on a click, tap or key press, false on Escape. */
function askToStart(overlay: HTMLElement, cleanups: (() => void)[]): Promise<boolean> {
  const prompt = element('button', 'sx-intro-prompt', overlay)
  prompt.type = 'button'
  const touch = typeof window.matchMedia === 'function' && window.matchMedia('(hover: none)').matches
  prompt.textContent = touch ? 'Tap Anywhere' : 'Click or Press Any Key'
  if (!touch) element('span', 'sx-intro-hint', prompt).textContent = 'Esc to Skip'
  prompt.focus({ preventScroll: true })
  return new Promise(resolve => {
    const answer = (start: boolean) => {
      window.removeEventListener('keydown', onKey, true)
      prompt.removeEventListener('pointerdown', onPointer)
      prompt.remove()
      resolve(start)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || ['Shift', 'Control', 'Alt', 'Meta'].includes(event.key)) return
      event.preventDefault()
      answer(event.key !== 'Escape')
    }
    const onPointer = () => answer(true)
    window.addEventListener('keydown', onKey, true)
    prompt.addEventListener('pointerdown', onPointer)
    cleanups.push(() => window.removeEventListener('keydown', onKey, true))
  })
}
