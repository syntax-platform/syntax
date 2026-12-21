// Converted from vendor/osu/osu/osu.Game/Screens/Menu/IntroWelcome.cs (MIT, see LICENCE here).
// Changes: drawn on a 2D canvas. The welcome voice and piano are mixed into audio/intro.m4a with the spoken "osu!"
// cut (audio/LICENCE.md), so IntroScreen.ts plays them; the welcome track that would start at delay_step_two is not
// played, because Syntax goes on to the triangles intro there. welcome_text.png is osu!resources' own picture.

import { LogoVisualisation } from './LogoVisualisation'
import { Easing, Transformable } from './Transforms'
import type { IntroFrame, IntroSequence } from './IntroScreen'
import welcomeTextUrl from './textures/welcome_text.png'

export const delay_step_two = 2142

/** osuTK Color4.DarkBlue */
const DARK_BLUE = [0, 0, 139] as const
/** OsuLogo.SCALE_ADJUST */
const SCALE_ADJUST = 0.94
const CIRCLE_SIZE = 480
/** osu-framework's TextureStore loads textures at half their pixel size (ScaleAdjust = 2). */
const TEXTURE_SCALE_ADJUST = 2

export async function loadWelcomeTextures(): Promise<HTMLImageElement> {
  const image = new Image()
  image.src = welcomeTextUrl
  await image.decode()
  return image
}

export class WelcomeIntroSequence implements IntroSequence {
  readonly length = delay_step_two

  // scaleContainer is sized by its circle (480); the visualiser fills it at OsuLogo.SCALE_ADJUST.
  readonly logoVisualisation = new LogoVisualisation(CIRCLE_SIZE * SCALE_ADJUST, DARK_BLUE)

  private readonly scaleContainerScale = new Transformable(1)
  private readonly scaleContainerAlpha = new Transformable(1)
  private readonly welcomeTextScaleY = new Transformable(1)

  constructor(private readonly welcomeText: HTMLImageElement) {
    // LoadComplete, using (BeginDelayedSequence(0))
    this.scaleContainerScale.to(0, 0.9).to(0, 1, delay_step_two)
    this.scaleContainerAlpha.to(0, 0).to(0, 1, 1800)
    this.welcomeTextScaleY.to(0, 0).to(0, 1, 400, Easing.Out)
  }

  draw(time: number, { ctx, unit, width, height }: IntroFrame): void {
    const scale = this.scaleContainerScale.at(time)
    const alpha = this.scaleContainerAlpha.at(time)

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
    const textWidth = this.welcomeText.naturalWidth / TEXTURE_SCALE_ADJUST
    const textHeight = this.welcomeText.naturalHeight / TEXTURE_SCALE_ADJUST
    const scaleY = this.welcomeTextScaleY.at(time)
    if (scaleY > 0) {
      ctx.scale(1, scaleY)
      ctx.drawImage(this.welcomeText, -textWidth / 2, -textHeight / 2, textWidth, textHeight)
    }
    ctx.restore()
  }
}
