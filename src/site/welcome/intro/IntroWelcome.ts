// Converted from vendor/osu/osu/osu.Game/Screens/Menu/IntroWelcome.cs (MIT, see LICENCE here).
// Changes: drawn on a 2D canvas. The welcome voice and piano are mixed into audio/welcome.m4a with the spoken "osu!"
// cut (audio/LICENCE.md), so IntroScreen.ts plays them and crossfades into audio/triangles.m4a at delay_step_two.
// Instead of osu!'s welcome_text.png (which only says "welcome"), "welcome to Syntax" is rendered on an offscreen
// canvas in the same thin glowing white-on-blue-halo style inside the 480-unit circle. A short ease-out fade at
// delay_step_two lets the circle melt smoothly into the triangles intro instead of snapping off on one frame.

import { LogoVisualisation } from './LogoVisualisation'
import { Easing, Transformable } from './Transforms'
import type { IntroFrame, IntroSequence } from './IntroScreen'

export const delay_step_two = 2142
/** Smooth visual fade-out duration into the triangles intro (matches osu!'s 200 ms fade_in_time). */
export const welcome_handoff_fade = 220

/** osuTK Color4.DarkBlue */
const DARK_BLUE = [0, 0, 139] as const
/** OsuLogo.SCALE_ADJUST */
const SCALE_ADJUST = 0.94
const CIRCLE_SIZE = 480
/** Rendered at 2x so scaling stays crisp, matching osu-framework's TextureStore ScaleAdjust = 2. */
const TEXTURE_SCALE_ADJUST = 2
const WELCOME_TEXT = 'welcome to Syntax'
const WELCOME_TEXT_FONT = '200 44px "Plus Jakarta Sans Variable", system-ui, sans-serif'

/**
 * Renders "welcome to Syntax" onto a 2x offscreen canvas in the same glowing white style as osu!'s welcome_text.png,
 * sized to sit cleanly inside the 480-unit black circle.
 */
export async function renderWelcomeText(): Promise<HTMLCanvasElement> {
  await document.fonts?.load(WELCOME_TEXT_FONT).catch(() => [])
  const width = 460
  const height = 110
  const canvas = document.createElement('canvas')
  canvas.width = width * TEXTURE_SCALE_ADJUST
  canvas.height = height * TEXTURE_SCALE_ADJUST
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('No 2D canvas for welcome text')

  ctx.scale(TEXTURE_SCALE_ADJUST, TEXTURE_SCALE_ADJUST)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  // Fit comfortably inside the 480-unit circle if the fallback font measures wider.
  let fontSize = 44
  ctx.font = `200 ${fontSize}px "Plus Jakarta Sans Variable", system-ui, sans-serif`
  const measured = ctx.measureText(WELCOME_TEXT).width
  if (measured > 416) {
    fontSize = Math.floor((fontSize * 416) / measured)
    ctx.font = `200 ${fontSize}px "Plus Jakarta Sans Variable", system-ui, sans-serif`
  }

  const cx = width / 2
  const cy = height / 2

  // Two soft blue halo passes matching osu!'s welcome_text.png glow, then crisp white letters on top.
  ctx.fillStyle = '#fff'
  ctx.shadowColor = 'rgba(72, 148, 255, 0.95)'
  ctx.shadowBlur = 24
  ctx.fillText(WELCOME_TEXT, cx, cy)
  ctx.shadowBlur = 12
  ctx.fillText(WELCOME_TEXT, cx, cy)
  ctx.shadowColor = 'transparent'
  ctx.shadowBlur = 0
  ctx.fillText(WELCOME_TEXT, cx, cy)

  return canvas
}

export class WelcomeIntroSequence implements IntroSequence {
  readonly length = delay_step_two
  readonly handoffDuration = welcome_handoff_fade

  // scaleContainer is sized by its circle (480); the visualiser fills it at OsuLogo.SCALE_ADJUST.
  readonly logoVisualisation = new LogoVisualisation(CIRCLE_SIZE * SCALE_ADJUST, DARK_BLUE)

  private readonly scaleContainerScale = new Transformable(1)
  private readonly scaleContainerAlpha = new Transformable(1)
  private readonly welcomeTextScaleY = new Transformable(1)

  constructor(private readonly welcomeText: HTMLCanvasElement) {
    // LoadComplete, using (BeginDelayedSequence(0))
    this.scaleContainerScale
      .to(0, 0.9)
      .to(0, 1, delay_step_two)
      .to(delay_step_two, 1.06, welcome_handoff_fade, Easing.Out)
    this.scaleContainerAlpha
      .to(0, 0)
      .to(0, 1, 1800)
      .to(delay_step_two, 0, welcome_handoff_fade, Easing.Out)
    this.welcomeTextScaleY.to(0, 0).to(0, 1, 400, Easing.Out)
  }

  draw(time: number, { ctx, unit, width, height }: IntroFrame): void {
    const alpha = this.scaleContainerAlpha.at(time)
    if (alpha <= 0) return
    const scale = this.scaleContainerScale.at(time)

    ctx.save()
    ctx.translate(width / 2, height / 2)
    ctx.scale(unit * scale, unit * scale)

    // LogoVisualisation, Colour = Color4.DarkBlue
    this.logoVisualisation.update(time)
    this.logoVisualisation.draw(ctx, alpha)

    // new Circle { Size = new Vector2(480), Colour = Color4.Black }
    ctx.globalAlpha = alpha
    ctx.fillStyle = '#000'
    ctx.beginPath()
    ctx.arc(0, 0, CIRCLE_SIZE / 2, 0, 2 * Math.PI)
    ctx.fill()

    // welcomeText, Anchor and Origin Centre
    const textWidth = this.welcomeText.width / TEXTURE_SCALE_ADJUST
    const textHeight = this.welcomeText.height / TEXTURE_SCALE_ADJUST
    const scaleY = this.welcomeTextScaleY.at(time)
    if (scaleY > 0) {
      ctx.scale(1, scaleY)
      ctx.drawImage(this.welcomeText, -textWidth / 2, -textHeight / 2, textWidth, textHeight)
    }
    ctx.restore()
  }
}
