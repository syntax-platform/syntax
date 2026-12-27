import welcomeAudioUrl from './audio/welcome.m4a?url'

/** How long a skip takes to go quiet. */
const SKIP_FADE_SEC = 0.5
/** A browser that allows sound answers well within this. */
const ALLOWED_WAIT_MS = 250
/** After a press it is allowed, and only the device can still be slow. */
const PRESSED_WAIT_MS = 1500
const LOAD_WAIT_MS = 1500

const wait = <T,>(ms: number, value: T) => new Promise<T>(resolve => window.setTimeout(resolve, ms, value))

/** How long audio/welcome.m4a builds up before the voice in it begins. */
const RISE_MS = 3500

export interface IntroSound {
  /** How long it builds up before it says "welcome". Silence has nothing to wait for. */
  riseMs: number
  /** The browser holds sound back until somebody presses something. */
  held: boolean
  /** Called inside that press. False when there is still no sound. */
  allow(): Promise<boolean>
  /** Begins to build up `leadMs` from now. It ends by itself. */
  start(leadMs: number): void
  /** Skipped: quiet at once. */
  stop(): void
}

const SILENT: IntroSound = { riseMs: 0, held: false, allow: async () => false, start() {}, stop() {} }

async function load(context: AudioContext, url: string): Promise<AudioBuffer> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`The intro sound answered ${response.status}`)
  return context.decodeAudioData(await response.arrayBuffer())
}

/** Gets the voice ready, or answers with silence. `context` is made inside a click when the intro was asked for. */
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
  const resumed = (most: number) => Promise.race([audio.resume().then(() => true, () => false), wait(most, false)])
  const [allowed, voice] = await Promise.all([
    resumed(ALLOWED_WAIT_MS),
    Promise.race([load(audio, welcomeAudioUrl).catch(() => null), wait(LOAD_WAIT_MS, null)]),
  ])
  if (!voice) {
    close()
    return SILENT
  }
  const gain = audio.createGain()
  gain.connect(audio.destination)

  return {
    riseMs: RISE_MS,
    held: !allowed,
    allow: () => resumed(PRESSED_WAIT_MS),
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
