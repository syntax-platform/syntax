import welcomeAudioUrl from './audio/welcome.m4a?url'

/** How long a skip takes to go quiet. */
const SKIP_FADE_SEC = 0.2
/** A browser that allows sound answers well within this. */
const ALLOWED_WAIT_MS = 250
const LOAD_WAIT_MS = 1500

const wait = <T,>(ms: number, value: T) => new Promise<T>(resolve => window.setTimeout(resolve, ms, value))

export interface IntroSound {
  /** Says "welcome" `leadMs` from now. It ends by itself. */
  start(leadMs: number): void
  /** Skipped: quiet at once. */
  stop(): void
}

const SILENT: IntroSound = { start() {}, stop() {} }

async function load(context: AudioContext, url: string): Promise<AudioBuffer> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`The intro sound answered ${response.status}`)
  return context.decodeAudioData(await response.arrayBuffer())
}

/**
 * Gets the voice ready, or answers with silence: browsers hold sound back until the first press on a page, and the
 * intro neither waits nor asks for one. `context` is made inside a click when the intro starts from Settings.
 */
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
  const ready = load(audio, welcomeAudioUrl).catch(() => null)
  const allowed = await Promise.race([audio.resume().then(() => true, () => false), wait(ALLOWED_WAIT_MS, false)])
  const voice = allowed ? await Promise.race([ready, wait(LOAD_WAIT_MS, null)]) : null
  if (!voice) {
    close()
    return SILENT
  }
  const gain = audio.createGain()
  gain.connect(audio.destination)

  return {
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
