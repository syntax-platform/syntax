// Lesson tones are generated here so nothing is borrowed from another product.
// Every voice starts and ends at silence so a buffer never clicks.

export type LessonSound = 'select' | 'lift' | 'step' | 'drop' | 'correct' | 'wrong' | 'progress' | 'finish' | 'flip' | 'press'

export interface SoundOptions {
  step?: number
}

/** Musical length before the shared reverb tail, in seconds. */
const SOUND_LENGTH: Record<LessonSound, number> = {
  select: 0.08,
  lift: 0.04,
  step: 0.02,
  drop: 0.04,
  correct: 0.36,
  wrong: 0.34,
  progress: 0.17,
  finish: 1.1,
  flip: 0.3,
  press: 0.055,
}

const TAIL = 0.22

function soundRenderSeconds(name: LessonSound): number {
  return SOUND_LENGTH[name] + TAIL
}

function clampStep(step: number | undefined): number {
  if (step == null || Number.isNaN(step)) return 1
  return Math.min(5, Math.max(1, Math.round(step)))
}

function noiseAt(index: number): number {
  let x = (index + 1) * 1664525 + 1013904223
  x ^= x << 13
  x ^= x >>> 17
  x ^= x << 5
  return ((x >>> 0) % 20001) / 10000 - 1
}

/** The echo is the same for every sound, so it is worked out once for each sample rate. */
const echoes = new Map<number, AudioBuffer>()

function impulse(ctx: BaseAudioContext): AudioBuffer {
  const made = echoes.get(ctx.sampleRate)
  if (made) return made
  const seconds = 0.2
  const length = Math.floor(ctx.sampleRate * seconds)
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate)
  for (let channel = 0; channel < 2; channel += 1) {
    const data = buffer.getChannelData(channel)
    for (let i = 0; i < length; i += 1) {
      const t = i / (length - 1)
      const window = Math.pow(1 - t, 2.6) * Math.sin(Math.PI * t)
      data[i] = noiseAt(i * 2 + channel * 97) * window * 0.55
    }
  }
  echoes.set(ctx.sampleRate, buffer)
  return buffer
}

/** One room for every sound that goes to the same place. Making its echo again for each press held the page up. */
const rooms = new WeakMap<AudioNode, GainNode>()

function bus(ctx: BaseAudioContext, destination: AudioNode): GainNode {
  const made = rooms.get(destination)
  if (made) return made
  const input = ctx.createGain()
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 2100
  filter.Q.value = 0.45
  const dry = ctx.createGain()
  dry.gain.value = 0.84
  const wet = ctx.createGain()
  wet.gain.value = 0.16
  const reverb = ctx.createConvolver()
  reverb.buffer = impulse(ctx)
  const master = ctx.createGain()
  master.gain.value = 0.72
  input.connect(filter)
  filter.connect(dry)
  dry.connect(master)
  filter.connect(reverb)
  reverb.connect(wet)
  wet.connect(master)
  master.connect(destination)
  rooms.set(destination, input)
  return input
}

function shape(gain: AudioParam, start: number, attack: number, peak: number, decay: number): number {
  const safePeak = Math.max(peak, 0.0001)
  const attackEnd = start + attack
  const bodyEnd = attackEnd + decay
  gain.setValueAtTime(0, start)
  gain.linearRampToValueAtTime(safePeak, attackEnd)
  gain.exponentialRampToValueAtTime(0.0001, bodyEnd)
  gain.linearRampToValueAtTime(0, bodyEnd + 0.012)
  return bodyEnd + 0.012
}

function tone(
  ctx: BaseAudioContext,
  destination: AudioNode,
  start: number,
  freq: number,
  freqEnd: number,
  attack: number,
  decay: number,
  level: number,
): void {
  const sine = ctx.createOscillator()
  const triangle = ctx.createOscillator()
  sine.type = 'sine'
  triangle.type = 'triangle'
  sine.frequency.setValueAtTime(freq, start)
  triangle.frequency.setValueAtTime(freq, start)
  const end = start + attack + decay
  if (freqEnd !== freq) {
    sine.frequency.linearRampToValueAtTime(freqEnd, end)
    triangle.frequency.linearRampToValueAtTime(freqEnd, end)
  }
  const sineGain = ctx.createGain()
  const triangleGain = ctx.createGain()
  const stopAt = shape(sineGain.gain, start, attack, level, decay)
  shape(triangleGain.gain, start, attack, level * 0.42, decay)
  sine.connect(sineGain)
  triangle.connect(triangleGain)
  sineGain.connect(destination)
  triangleGain.connect(destination)
  sine.start(start)
  triangle.start(start)
  sine.stop(stopAt + 0.01)
  triangle.stop(stopAt + 0.01)
}

/** A small thing touching another: a grain of noise about as long as `seconds`, over a low knock. No echo and no note, so
 *  many can follow each other. */
function tick(ctx: BaseAudioContext, destination: AudioNode, start: number, { seconds, bright, level, knock, body }: {
  seconds: number; /** Under this many hertz the grain is silent. */ bright: number; level: number; knock: number; /** How loud the knock is. */ body: number
}): void {
  const length = Math.ceil(ctx.sampleRate * seconds * 5)
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < length; i += 1) data[i] = noiseAt(i + 90) * Math.exp(-i / (ctx.sampleRate * seconds))
  const grain = ctx.createBufferSource()
  grain.buffer = buffer
  const high = ctx.createBiquadFilter()
  high.type = 'highpass'
  high.frequency.value = bright
  const loud = ctx.createGain()
  loud.gain.value = level
  grain.connect(high)
  high.connect(loud)
  loud.connect(destination)
  grain.start(start)
  const low = ctx.createOscillator()
  low.frequency.setValueAtTime(knock, start)
  const under = ctx.createGain()
  const end = shape(under.gain, start, 0.001, body, 0.018)
  low.connect(under)
  under.connect(destination)
  low.start(start)
  low.stop(end + 0.01)
}

function swish(ctx: BaseAudioContext, destination: AudioNode, start: number, seconds: number, level: number): void {
  const length = Math.max(2, Math.floor(ctx.sampleRate * seconds))
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < length; i += 1) {
    const t = i / (length - 1)
    data[i] = noiseAt(i + 400) * Math.sin(Math.PI * t)
  }
  const source = ctx.createBufferSource()
  source.buffer = buffer
  const band = ctx.createBiquadFilter()
  band.type = 'bandpass'
  band.Q.value = 0.7
  band.frequency.setValueAtTime(420, start)
  band.frequency.linearRampToValueAtTime(1400, start + seconds * 0.62)
  band.frequency.linearRampToValueAtTime(640, start + seconds)
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0, start)
  gain.gain.linearRampToValueAtTime(level, start + 0.04)
  gain.gain.linearRampToValueAtTime(0, start + seconds)
  source.connect(band)
  band.connect(gain)
  gain.connect(destination)
  source.start(start)
  source.stop(start + seconds + 0.02)
}

function playNamed(ctx: BaseAudioContext, destination: AudioNode, name: LessonSound, options: SoundOptions | undefined, when: number): void {
  if (name === 'select') {
    tone(ctx, destination, when, 680, 740, 0.006, 0.06, 0.22)
    return
  }
  if (name === 'correct') {
    tone(ctx, destination, when, 330, 370, 0.012, 0.16, 0.2)
    tone(ctx, destination, when + 0.15, 440, 494, 0.012, 0.18, 0.2)
    return
  }
  if (name === 'wrong') {
    const muffled = ctx.createBiquadFilter()
    muffled.type = 'lowpass'
    muffled.frequency.value = 420
    muffled.Q.value = 0.4
    muffled.connect(destination)
    tone(ctx, muffled, when, 156, 142, 0.03, 0.26, 0.214)
    return
  }
  if (name === 'progress') {
    const step = clampStep(options?.step)
    const freq = 460 + (step - 1) * 85
    tone(ctx, destination, when, freq, freq + 36, 0.005, 0.13, 0.2)
    return
  }
  if (name === 'finish') {
    const notes = [349, 440, 523, 659]
    notes.forEach((freq, index) => {
      tone(ctx, destination, when + index * 0.24, freq, freq * 1.02, 0.014, 0.26, 0.21)
    })
    return
  }
  if (name === 'flip') {
    swish(ctx, destination, when, 0.22, 0.245)
    tone(ctx, destination, when + 0.2, 880, 760, 0.004, 0.05, 0.2)
    return
  }
  tone(ctx, destination, when, 590, 540, 0.004, 0.04, 0.214)
}

const keyOf = (name: LessonSound, options?: SoundOptions) => (name === 'progress' ? `progress ${clampStep(options?.step)}` : name)

/** Every sound there is, `progress` once for each of its steps. */
const ALL: ReadonlyArray<readonly [LessonSound, SoundOptions?]> = [
  ['select'], ['lift'], ['step'], ['drop'], ['press'], ['correct'], ['wrong'], ['flip'], ['finish'], ...[1, 2, 3, 4, 5].map(step => ['progress', { step }] as const),
]

/** Each sound as it is heard, echo and all, ready to be played. A sound is some thirty parts, and a phone made them in the press. */
const ready = new WeakMap<BaseAudioContext, Map<string, AudioBuffer>>()

/** Has the browser work every sound out beside the page, one after another, each begun in a moment `later` gives. */
export async function prepareSounds(ctx: BaseAudioContext, later: (run: () => void) => void): Promise<void> {
  if (ready.has(ctx) || typeof OfflineAudioContext === 'undefined') return
  const made = new Map<string, AudioBuffer>()
  ready.set(ctx, made)
  for (const [name, options] of ALL) {
    await new Promise<void>(resolve => later(resolve))
    const aside = new OfflineAudioContext(2, Math.ceil(ctx.sampleRate * soundRenderSeconds(name)), ctx.sampleRate)
    schedule(aside, aside.destination, name, options, 0)
    made.set(keyOf(name, options), await aside.startRendering())
  }
}

function schedule(ctx: BaseAudioContext, destination: AudioNode, name: LessonSound, options: SoundOptions | undefined, when: number): void {
  // What the hand does is dry and comes at once: taken, one click for each step, and let go.
  if (name === 'lift') return tick(ctx, destination, when, { seconds: 0.002, bright: 900, level: 0.016, knock: 215, body: 0.04 })
  if (name === 'step') return tick(ctx, destination, when, { seconds: 0.0005, bright: 7500, level: 0.42, knock: 240, body: 0.007 })
  if (name === 'drop') return tick(ctx, destination, when, { seconds: 0.0011, bright: 3000, level: 0.085, knock: 250, body: 0.013 })
  const lead = 0.012
  playNamed(ctx, bus(ctx, destination), name, options, when + lead)
}

/** Plays one sound onto `destination`, the one worked out before if it is there. Returns when the tail has ended. */
export function scheduleSound(
  ctx: BaseAudioContext,
  destination: AudioNode,
  name: LessonSound,
  options?: SoundOptions,
  when = 0,
): number {
  const buffer = ready.get(ctx)?.get(keyOf(name, options))
  if (buffer) {
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.connect(destination)
    source.start(when)
  } else schedule(ctx, destination, name, options, when)
  return when + soundRenderSeconds(name)
}
