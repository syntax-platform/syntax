// Converted from (MIT, see LICENCE here):
//   vendor/osu/osu/osu.Game/Screens/Menu/IntroScreen.cs: the black background, the track the intro's clock follows,
//     and ensureEventuallyArrivingAtMenu's 8 second safety net
//   vendor/osu/osu/osu.Game/Screens/Menu/IntroTriangles.cs: GameWideFlash, white and added on top, fading out over
//     1000 ms as the menu loads
//   vendor/osu/osu/osu.Game/Screens/Menu/MainMenu.cs: OnEntering's Buttons.FadeInFromZero(500)
//   vendor/osu/osu/osu.Game/Graphics/Containers/ScalingContainer.cs: the 1024x768 layout scaled to fit the screen
// Changes: Syntax plays the welcome intro and then the triangles intro, back to back, and its own interface stands in
// for osu!'s main menu. Syntax's own behaviour is added: a quiet start when the browser holds sound back, skipping with
// a click, a tap or Escape at any moment, a short calm fade for reduced motion, and silence when sound is off. On a
// portrait phone the layout is enlarged so the circle is not tiny.

import audioUrl from './audio/intro.m4a?url'
import { delay_step_two, loadWelcomeTextures, WelcomeIntroSequence } from './IntroWelcome'
import { loadTrianglesTextures, TrianglesIntroSequence } from './IntroTriangles'
import { LogoAnimationRenderer } from './LogoAnimation'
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

/** IntroScreen.ensureEventuallyArrivingAtMenu */
const SAFETY_NET = 8000
/** GameWideFlash.flash_length */
const FLASH_LENGTH = 1000
/** MainMenu.OnEntering: Buttons.FadeInFromZero(500) */
const MENU_FADE_IN = 500
const SKIP_FADE = 200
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

const nextFrame = () => new Promise<number>(resolve => requestAnimationFrame(resolve))

/**
 * Plays both intros inside `overlay` and resolves once Syntax has arrived and the overlay can go.
 * Rejects when something cannot load, so the caller can log it and simply remove the overlay.
 */
export async function playIntro({ overlay, sound, reducedMotion, gesture }: IntroOptions): Promise<void> {
  const cleanups: (() => void)[] = []
  let finished = false
  let finish: () => void = () => {}
  const done = new Promise<void>(resolve => {
    finish = resolve
  })
  const root = document.getElementById('root')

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

  try {
    if (reducedMotion) {
      // A short calm fade instead of motion: the welcome words appear, rest, and Syntax fades in.
      const welcomeText = await loadWelcomeTextures()
      const image = element('img', 'sx-intro-still', overlay)
      image.src = welcomeText.src
      image.alt = ''
      image.style.width = `${(welcomeText.naturalWidth / 2) * layoutUnit()}px`
      listen('keydown', event => event.key === 'Escape' && fadeAway(SKIP_FADE))
      listen('pointerdown', () => fadeAway(SKIP_FADE))
      image.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, easing: 'ease-out', fill: 'both' })
      window.setTimeout(() => fadeAway(MENU_FADE_IN), 1400)
      await done
      return
    }

    const audio = sound ? prepareAudio(cleanups) : null
    const [welcomeText, rulesetIcons] = await Promise.all([loadWelcomeTextures(), loadTrianglesTextures()])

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

    const welcome = new WelcomeIntroSequence(welcomeText)
    const triangles = new TrianglesIntroSequence(rulesetIcons, logo)

    // The intros follow the track, as osu!'s intro clock does: both start the moment the sound does.
    const buffer = audio ? await audio.buffer : null
    let gain: GainNode | null = null
    let start = performance.now()
    if (audio && buffer) {
      const source = audio.context.createBufferSource()
      source.buffer = buffer
      gain = audio.context.createGain()
      source.connect(gain).connect(audio.context.destination)
      source.onended = () => void audio.context.close().catch(() => {})
      const lead = 0.05
      source.start(audio.context.currentTime + lead)
      start = performance.now() + lead * 1000
    }

    const stopSound = (duration: number) => {
      if (!gain || !audio) return
      const now = audio.context.currentTime
      gain.gain.setValueAtTime(gain.gain.value, now)
      gain.gain.linearRampToValueAtTime(0, now + duration / 1000)
      window.setTimeout(() => void audio.context.close().catch(() => {}), duration + 50)
    }

    const skip = () => {
      if (finished) return
      stopSound(SKIP_FADE)
      fadeAway(SKIP_FADE)
    }

    // LoadMenu: Syntax arrives as osu!'s main menu does, under a white flash. The music plays on and fades by itself.
    const arrive = () => {
      if (finished) return
      finished = true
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
    listen('keydown', event => (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') && skip())
    listen('pointerdown', skip)
    const safety = window.setTimeout(() => {
      if (finished) return
      stopSound(SKIP_FADE)
      arrive()
    }, delay_step_two + SAFETY_NET)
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

      if (time < welcome.length) welcome.draw(time, frame)
      else if (time < welcome.length + triangles.length) triangles.draw(time - welcome.length, frame)
      else {
        arrive()
        return
      }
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

function prepareAudio(cleanups: (() => void)[]): PreparedAudio {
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
