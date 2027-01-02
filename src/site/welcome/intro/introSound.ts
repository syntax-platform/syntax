import welcomeAudioUrl from './audio/welcome.m4a?url'

/** How long a skip takes to go quiet. */
const SKIP_FADE_SEC = 0.5
/** A browser that allows sound answers well within this. */
const ALLOWED_WAIT_MS = 250
const LOAD_WAIT_MS = 1500

const wait = <T,>(ms: number, value: T) => new Promise<T>(resolve => window.setTimeout(resolve, ms, value))

/** How long audio/welcome.m4a builds up before the voice in it begins. */
const RISE_MS = 3500

export interface IntroSound {
  /** How long it builds up before it says "welcome". Silence has nothing to wait for. */
  riseMs: number
  /** Begins to build up `leadMs` from now. It ends by itself. */
  start(leadMs: number): void
  /** Skipped: quiet at once. */
  stop(): void
}

const SILENT: IntroSound = { riseMs: 0, start() {}, stop() {} }

async function load(context: AudioContext, url: string): Promise<AudioBuffer> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`The intro sound answered ${response.status}`)
  return context.decodeAudioData(await response.arrayBuffer())
}

/** Gets the voice ready, or answers with silence. A browser holds sound back until somebody has pressed something on the site,
 *  and nobody is asked to: the S then speaks without a voice. `context` is made inside a click when the intro was asked for. */
export async function prepareSound(context?: AudioContext): Promise<IntroSound> {
  if (typeof AudioContext === 'undefined') return SILENT
  let audio: AudioContext
  try {
    audio = context ?? new AudioContext()
  } catch {
    return SILENT
  }
  const close = () => {
    if (audio.state !== 'closed') void audio.close().catch(() => {})
  }
  const loading = Promise.race([load(audio, welcomeAudioUrl).catch(() => null), wait(LOAD_WAIT_MS, null)])
  const allowed = await Promise.race([audio.resume().then(() => true, () => false), wait(ALLOWED_WAIT_MS, false)])
  const voice = allowed ? await loading : null
  if (!voice) {
    close()
    return SILENT
  }
  const gain = audio.createGain()
  gain.connect(audio.destination)

  return {
    riseMs: RISE_MS,
    start(leadMs) {
      const source = audio.createBufferSource()
      source.buffer = voice
      source.connect(gain)
      source.onended = close
      source.start(audio.currentTime + leadMs / 1000)
    },
    stop() {
      if (audio.state === 'closed') return
      gain.gain.setValueAtTime(1, audio.currentTime)
      gain.gain.linearRampToValueAtTime(0, audio.currentTime + SKIP_FADE_SEC)
      window.setTimeout(close, SKIP_FADE_SEC * 1000 + 100)
    },
  }
}
