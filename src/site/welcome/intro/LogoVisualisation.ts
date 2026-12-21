// Converted from vendor/osu/osu/osu.Game/Screens/Menu/LogoVisualisation.cs (MIT, see LICENCE here).
// Changes: drawn on a 2D canvas, with 'lighter' for osu!'s additive blending. The amplitude source is the welcome
// piano measured once ahead of time (audio/pianoLevels.ts) rather than live audio, so the bars move the same with
// sound off. The beatmap's own track adds nothing here: in the welcome intro it has not started yet.

import { PIANO_LEVELS } from './audio/pianoLevels'

/** The number of bars to jump each update iteration. */
const index_change = 5
/** The maximum length of each bar in the visualiser. Will be reduced when kiai is not activated. */
const bar_length = 600
/** The number of bars in one rotation of the visualiser. */
const bars_per_visualiser = 200
/** How many times we should stretch around the circumference (overlapping overselves). */
const visualiser_rounds = 5
/** How much should each bar go down each millisecond (based on a full bar). */
const decay_per_millisecond = 0.0024
/** Number of milliseconds between each amplitude update. */
const time_between_updates = 50
/** The minimum amplitude to show a bar. */
const amplitude_dead_zone = 1 / bar_length

const LEVEL_FRAMES = 43
const LEVEL_TOP = 0.5

function decodeLevels(): Float32Array {
  const raw = atob(PIANO_LEVELS)
  const out = new Float32Array(raw.length)
  for (let i = 0; i < raw.length; i++) {
    const q = raw.charCodeAt(i) / 255
    out[i] = q * q * LEVEL_TOP
  }
  return out
}

export class LogoVisualisation {
  private indexOffset = 0
  private readonly frequencyAmplitudes = new Float32Array(bars_per_visualiser)
  private readonly temporalAmplitudes = new Float32Array(bars_per_visualiser)
  private readonly levels = decodeLevels()
  private nextUpdate = time_between_updates
  private lastTime: number | null = null

  /**
   * @param size The visualiser's DrawSize.X; osu! draws it as a circle of that size.
   * @param colour The drawable's Colour, multiplied by transparent_white (white at 0.2 alpha).
   */
  constructor(
    private readonly size: number,
    private readonly colour: readonly [number, number, number],
  ) {}

  private updateAmplitudes(time: number): void {
    // addAmplitudesFromSource(reverbChannel): the piano's levels at this moment.
    const frame = Math.min(LEVEL_FRAMES - 1, Math.max(0, Math.round(time / time_between_updates) - 1))
    this.temporalAmplitudes.set(this.levels.subarray(frame * bars_per_visualiser, (frame + 1) * bars_per_visualiser))

    // The intro is never in kiai time.
    const kiaiMultiplier = 0.5

    for (let i = 0; i < bars_per_visualiser; i++) {
      const targetAmplitude = this.temporalAmplitudes[(i + this.indexOffset) % bars_per_visualiser] * kiaiMultiplier
      if (targetAmplitude > this.frequencyAmplitudes[i]) this.frequencyAmplitudes[i] = targetAmplitude
    }

    this.indexOffset = (this.indexOffset + index_change) % bars_per_visualiser
  }

  /** Update(), with the Scheduler's repeating updateAmplitudes (PerformRepeatCatchUpExecutions = false) folded in. */
  update(time: number): void {
    while (time >= this.nextUpdate) {
      this.updateAmplitudes(this.nextUpdate)
      this.nextUpdate =
        time - this.nextUpdate >= time_between_updates ? time + time_between_updates : this.nextUpdate + time_between_updates
    }

    const elapsed = this.lastTime === null ? 0 : time - this.lastTime
    this.lastTime = time
    const decayFactor = elapsed * decay_per_millisecond

    for (let i = 0; i < bars_per_visualiser; i++) {
      // 3% of extra bar length to make it a little faster when bar is almost at it's minimum
      this.frequencyAmplitudes[i] -= decayFactor * (this.frequencyAmplitudes[i] + 0.03)
      if (this.frequencyAmplitudes[i] < 0) this.frequencyAmplitudes[i] = 0
    }
  }

  /** VisualisationDrawNode.Draw, centred on the canvas's current origin. `alpha` is the parent's. */
  draw(ctx: CanvasRenderingContext2D, alpha: number): void {
    const size = this.size
    const rounds: Path2D[] = []
    let any = false

    for (let j = 0; j < visualiser_rounds; j++) {
      const path = new Path2D()
      rounds.push(path)
      for (let i = 0; i < bars_per_visualiser; i++) {
        if (this.frequencyAmplitudes[i] < amplitude_dead_zone) continue
        any = true

        const rotation = ((i / bars_per_visualiser) * 360 + (j * 360) / visualiser_rounds) * (Math.PI / 180)
        const rotationCos = Math.cos(rotation)
        const rotationSin = Math.sin(rotation)
        // taking the cos and sin to the 0..1 range, then centred
        const barPositionX = (rotationCos / 2) * size
        const barPositionY = (rotationSin / 2) * size

        const barWidth = (size * Math.sqrt(2 * (1 - Math.cos((360 / bars_per_visualiser) * (Math.PI / 180))))) / 2
        const barHeight = bar_length * this.frequencyAmplitudes[i]
        // The distance between the position and the sides of the bar.
        const bottomOffsetX = (-rotationSin * barWidth) / 2
        const bottomOffsetY = (rotationCos * barWidth) / 2
        // The distance between the bottom side of the bar and the top side.
        const amplitudeOffsetX = rotationCos * barHeight
        const amplitudeOffsetY = rotationSin * barHeight

        path.moveTo(barPositionX - bottomOffsetX, barPositionY - bottomOffsetY)
        path.lineTo(barPositionX - bottomOffsetX + amplitudeOffsetX, barPositionY - bottomOffsetY + amplitudeOffsetY)
        path.lineTo(barPositionX + bottomOffsetX + amplitudeOffsetX, barPositionY + bottomOffsetY + amplitudeOffsetY)
        path.lineTo(barPositionX + bottomOffsetX, barPositionY + bottomOffsetY)
        path.closePath()
      }
    }

    if (!any) return
    // Each bar of each round is its own quad, added on top of the others (Blending = Additive).
    const [r, g, b] = this.colour
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${0.2 * alpha})`
    for (const path of rounds) ctx.fill(path)
    ctx.restore()
  }
}
