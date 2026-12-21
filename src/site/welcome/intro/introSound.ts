import welcomeAudioUrl from './audio/welcome.m4a?url'
import trianglesAudioUrl from './audio/triangles.m4a?url'

/** How long a skip takes to go quiet. */
const SKIP_FADE_SEC = 0.2
/** On a first open the held "welcome" rings on until the second piece's glitch, so its own "welcome" stays silent. */
const GLITCH_SEC = 1.04
const CROSSFADE_SEC = 0.05
/** The music carries into Syntax for a moment, then glides to silence. */
const TAIL_HOLD_SEC = 1
const TAIL_FADE_SEC = 4.5
/** A browser that allows sound answers well within this. */
const ALLOWED_WAIT_MS = 250
const LOAD_WAIT_MS = 1500

const wait = <T,>(ms: number, value: T) => new Promise<T>(resolve => window.setTimeout(resolve, ms, value))

export interface IntroSound {
  /** Starts the music `leadMs` from now. `openingMs` is how long the first-open word has to itself, or 0 without it. */
  start(leadMs: number, openingMs: number): void
  /** Syntax has arrived: the music fades out slowly by itself. */
  arrive(): void
  /** Skipped or failed: quiet at once. Does nothing once Syntax has arrived. */
  stop(): void
}

const SILENT: IntroSound = { start() {}, arrive() {}, stop() {} }

/** The easing is gentle at both ends, so neither the start of the fade nor the silence is noticed. */
const TAIL_CURVE = Float32Array.from({ length: 128 }, (_, i) => ((1 + Math.cos((Math.PI * i) / 127)) / 2) ** 1.6)

async function load(context: AudioContext, url: string): Promise<AudioBuffer> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`The intro sound answered ${response.status}`)
  return context.decodeAudioData(await response.arrayBuffer())
}

/**
 * Gets the music ready, or answers with silence: browsers hold sound back until the first press on a page, and the
 * intro neither waits nor asks for one. `context` is made inside a click when the intro starts from Settings.
 */
export async function prepareSound(first: boolean, context?: AudioContext): Promise<IntroSound> {
  if (typeof AudioContext === 'undefined') return SILENT
  let audio: AudioContext
  try {
    audio = context ?? new AudioContext()
  } catch {
    return SILENT
  }
  const close = () => void audio.close().catch(() => {})
  const ready = Promise.all([first ? load(audio, welcomeAudioUrl) : null, load(audio, trianglesAudioUrl)]).catch(() => null)
  const allowed = await Promise.race([audio.resume().then(() => true, () => false), wait(ALLOWED_WAIT_MS, false)])
  const music = allowed ? await Promise.race([ready, wait(LOAD_WAIT_MS, null)]) : null
  if (!music) {
    close()
    return SILENT
  }
  const [welcome, triangles] = music
  const master = audio.createGain()
  master.connect(audio.destination)
  let over = false

  const play = (buffer: AudioBuffer, at: number) => {
    const source = audio.createBufferSource()
    const gain = audio.createGain()
    source.buffer = buffer
    source.connect(gain).connect(master)
    source.start(at)
    return gain.gain
  }

  return {
    start(leadMs, openingMs) {
      const begin = audio.currentTime + leadMs / 1000
      const turn = begin + openingMs / 1000
      const main = play(triangles, turn)
      if (!welcome) return
      const glitch = turn + GLITCH_SEC
      play(welcome, begin)
      main.setValueAtTime(0, audio.currentTime)
      main.setValueAtTime(0, glitch)
      main.linearRampToValueAtTime(1, glitch + CROSSFADE_SEC)
    },
    arrive() {
      if (over) return
      over = true
      master.gain.setValueCurveAtTime(TAIL_CURVE, audio.currentTime + TAIL_HOLD_SEC, TAIL_FADE_SEC)
      window.setTimeout(close, (TAIL_HOLD_SEC + TAIL_FADE_SEC) * 1000 + 250)
    },
    stop() {
      if (over) return
      over = true
      master.gain.setValueAtTime(1, audio.currentTime)
      master.gain.linearRampToValueAtTime(0, audio.currentTime + SKIP_FADE_SEC)
      window.setTimeout(close, SKIP_FADE_SEC * 1000 + 100)
    },
  }
}
