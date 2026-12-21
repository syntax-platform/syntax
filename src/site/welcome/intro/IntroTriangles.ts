// Converted from vendor/osu/osu/osu.Game/Screens/Menu/IntroTriangles.cs (MIT, see LICENCE here), with
//   vendor/osu/osu-framework/osu.Framework/Graphics/Shapes/Triangle.cs: the triangle's shape
//   vendor/osu/osu-framework/osu.Framework/Utils/RNG.cs: NextBool and NextSingle
//   vendor/osu/osu/osu.Game/Graphics/OsuColour.cs: OsuColour.Gray
// Changes: drawn on a 2D canvas, with the logo in LogoAnimation.ts's WebGL canvas. "welcome to osu!" says "welcome to
// Syntax" and the LazerLogo is Syntax's S mark. osu!'s font, Torus, needs a commercial licence, so the words use Plus
// Jakarta Sans, the font Syntax already ships, weighted, sized and placed to look as Torus does at 42. The
// ruleset icons are osu!resources' own pictures. The track that carries the voice is in audio/intro.m4a, played by
// IntroScreen.ts, which also shows the GameWideFlash and Syntax arriving at logo_2.

import { LogoAnimationRenderer } from './LogoAnimation'
import { Easing, Transformable } from './Transforms'
import type { IntroFrame, IntroSequence } from './IntroScreen'
import rulesetOsuUrl from './textures/RulesetOsu.png'
import rulesetTaikoUrl from './textures/RulesetTaiko.png'
import rulesetCatchUrl from './textures/RulesetCatch.png'
import rulesetManiaUrl from './textures/RulesetMania.png'

const text_1 = 200
const text_2 = 400
const text_3 = 700
const text_4 = 900
const text_glitch = 1060

const rulesets_1 = 1450
const rulesets_2 = 1650
const rulesets_3 = 1850

const logo_scale_duration = 920
const logo_1 = 2080
const logo_2 = logo_1 + logo_scale_duration

/**
 * OsuFont.GetFont(weight: FontWeight.Light, size: 42), in Syntax's font. Plus Jakarta Sans runs larger than Torus: at
 * 32 and weight 200 its letters are as tall, wide and thin as osu!'s at 42, measured side by side.
 */
export const WELCOME_FONT = `200 32px "Plus Jakarta Sans Variable", system-ui, sans-serif`
/** Where osu!'s words sit: Padding = new MarginPadding { Bottom = 10 } puts Torus's baseline 11 below the centre. */
const WELCOME_BASELINE = 11

/** RulesetStore.AvailableRulesets, in their order: osu!, osu!taiko, osu!catch, osu!mania. */
export async function loadTrianglesTextures(): Promise<HTMLImageElement[]> {
  await document.fonts?.load(WELCOME_FONT).catch(() => [])
  return Promise.all(
    [rulesetOsuUrl, rulesetTaikoUrl, rulesetCatchUrl, rulesetManiaUrl].map(async url => {
      const image = new Image()
      image.src = url
      await image.decode()
      return image
    }),
  )
}

/** RNG.NextSingle() and RNG.NextBool() */
const nextSingle = () => Math.random()
const nextBool = () => Math.random() < 0.5

interface OutlineTriangle {
  outlineOnly: boolean
  size: number
  x: number
  y: number
  /** triangle.FadeOutFromOne(120) starts here. */
  time: number
}

/** GlitchingTriangles: a new triangle every 22 ms, each fading out over 120 ms. */
class GlitchingTriangles {
  private lastGenTime: number | null = null
  private readonly triangles: OutlineTriangle[] = []

  private static readonly time_between_triangles = 22

  update(time: number): void {
    if (this.lastGenTime === null || time - this.lastGenTime > GlitchingTriangles.time_between_triangles) {
      this.lastGenTime = (this.lastGenTime ?? time) + GlitchingTriangles.time_between_triangles
      this.triangles.push({ outlineOnly: nextBool(), size: (nextSingle() + 0.2) * 80, x: nextSingle(), y: nextSingle(), time })
    }
    // Faded triangles are left in osu!; here they are let go.
    while (this.triangles.length && time - this.triangles[0].time >= 120) this.triangles.shift()
  }

  /** Draws into a box `width` by `height` whose top left is the canvas's current origin. */
  draw(ctx: CanvasRenderingContext2D, time: number, width: number, height: number, alpha: number): void {
    ctx.save()
    // OutlineTriangle: Blending = BlendingParameters.Additive
    ctx.globalCompositeOperation = 'lighter'
    ctx.fillStyle = '#fff'
    for (const triangle of this.triangles) {
      const fade = 1 - Math.min(1, Math.max(0, (time - triangle.time) / 120))
      if (fade <= 0) continue
      ctx.globalAlpha = fade * alpha
      const { size } = triangle
      const left = triangle.x * width
      const top = triangle.y * height
      const path = new Path2D()
      trianglePath(path, left, top, size)
      // An inner black triangle, 5 smaller and centred, cut out of the white one.
      if (triangle.outlineOnly) trianglePath(path, left + 2.5, top + 2.5, size - 5)
      ctx.fill(path, 'evenodd')
    }
    ctx.restore()
  }
}

/** Triangle.toTriangle: the middle of the top edge, the bottom left and the bottom right. */
function trianglePath(path: Path2D, left: number, top: number, size: number): void {
  path.moveTo(left + size / 2, top)
  path.lineTo(left, top + size)
  path.lineTo(left + size, top + size)
  path.closePath()
}

export class TrianglesIntroSequence implements IntroSequence {
  readonly length = logo_2

  private readonly triangles = new GlitchingTriangles()
  private readonly trianglesAlpha = new Transformable(0)

  private readonly welcomeTextAlpha = new Transformable(1)
  private readonly welcomeTextSpacing = new Transformable(5)

  private readonly rulesetsScaleScale = new Transformable(1)
  private readonly rulesetsAlpha = new Transformable(1)
  private readonly rulesetsScale = new Transformable(1)
  private readonly rulesetsSpacing = new Transformable(0)

  private readonly logoContainerSecondaryScale = new Transformable(1)
  private readonly lazerLogoAlpha = new Transformable(1)
  private readonly lazerLogoScale = new Transformable(1)
  private readonly lazerLogoProgress = new Transformable(0)

  constructor(
    private readonly rulesetIcons: HTMLImageElement[],
    private readonly logo: LogoAnimationRenderer,
  ) {
    const scale_start = 1.2
    const scale_adjust = 0.8

    // rulesets.Hide(); lazerLogo.Hide();
    this.rulesetsAlpha.to(0, 0)
    this.lazerLogoAlpha.to(0, 0)

    // using (BeginDelayedSequence(text_4))
    this.welcomeTextSpacing.to(text_4, 50, 5000)

    // using (BeginDelayedSequence(text_glitch))
    this.trianglesAlpha.to(text_glitch, 1)

    // using (BeginDelayedSequence(rulesets_1))
    this.rulesetsScaleScale.to(rulesets_1, 0.8, 1000)
    this.rulesetsAlpha.to(rulesets_1, 1)
    this.rulesetsScale.to(rulesets_1, 1)
    this.rulesetsSpacing.to(rulesets_1, 200)
    this.welcomeTextAlpha.to(rulesets_1, 0)
    this.trianglesAlpha.to(rulesets_1, 0)

    // using (BeginDelayedSequence(rulesets_2))
    this.rulesetsScale.to(rulesets_2, 2)
    this.rulesetsSpacing.to(rulesets_2, 30)

    // using (BeginDelayedSequence(rulesets_3))
    this.rulesetsScale.to(rulesets_3, 4)
    this.rulesetsSpacing.to(rulesets_3, 10)
    this.rulesetsScaleScale.to(rulesets_3, 1.3, 1000)

    // using (BeginDelayedSequence(logo_1))
    this.rulesetsAlpha.to(logo_1, 0)
    // matching flyte curve y = 0.25x^2 + (max(0, x - 0.7) / 0.3) ^ 5
    this.lazerLogoAlpha.to(logo_1, 1)
    this.lazerLogoScale
      .to(logo_1, scale_start)
      .to(logo_1 + logo_scale_duration * 0.7, scale_start - scale_adjust, logo_scale_duration * 0.3, Easing.InQuint)
    this.lazerLogoProgress.to(logo_1, 1, logo_scale_duration)
    this.logoContainerSecondaryScale
      .to(logo_1, scale_start)
      .to(logo_1, scale_start - scale_adjust * 0.25, logo_scale_duration, Easing.InQuad)

    // using (BeginDelayedSequence(logo_2)): lazerLogo.FadeOut(), then IntroScreen.ts brings Syntax in.
    this.lazerLogoAlpha.to(logo_2, 0)
  }

  /** The words at `time`: each FadeIn().OnComplete(t => t.Text = ...) */
  private welcomeTextText(time: number): string {
    if (time >= text_4) return 'welcome to Syntax'
    if (time >= text_3) return 'welcome to'
    if (time >= text_2) return 'welcome'
    if (time >= text_1) return 'wel'
    return ''
  }

  draw(time: number, { ctx, unit, width, height, dpr }: IntroFrame): void {
    // The sequence's own size in osu!'s layout units.
    const drawWidth = width / unit
    const drawHeight = height / unit

    ctx.save()
    ctx.translate(width / 2, height / 2)
    ctx.scale(unit, unit)

    // triangles: Size = new Vector2(0.4f, 0.16f), relative, centred
    this.triangles.update(time)
    const trianglesAlpha = this.trianglesAlpha.at(time)
    if (trianglesAlpha > 0) {
      const w = drawWidth * 0.4
      const h = drawHeight * 0.16
      ctx.save()
      ctx.translate(-w / 2, -h / 2)
      this.triangles.draw(ctx, time, w, h, trianglesAlpha)
      ctx.restore()
    }

    // welcomeText: Padding = new MarginPadding { Bottom = 10 }, Spacing = new Vector2(5)
    const text = this.welcomeTextText(time)
    const textAlpha = this.welcomeTextAlpha.at(time)
    if (text && textAlpha > 0) {
      ctx.save()
      ctx.globalAlpha = textAlpha
      ctx.fillStyle = '#fff'
      ctx.font = WELCOME_FONT
      ctx.textBaseline = 'alphabetic'
      const spacing = this.welcomeTextSpacing.at(time)
      const advances = [...text].map(char => ctx.measureText(char).width)
      const total = advances.reduce((sum, advance) => sum + advance, 0) + spacing * (advances.length - 1)
      let x = -total / 2
      ;[...text].forEach((char, i) => {
        ctx.fillText(char, x, WELCOME_BASELINE)
        x += advances[i] + spacing
      })
      ctx.restore()
    }

    // rulesetsScale > rulesets: a row of ConstrainedIconContainers, Size = new Vector2(30)
    const rulesetsAlpha = this.rulesetsAlpha.at(time)
    if (rulesetsAlpha > 0) {
      const scale = this.rulesetsScaleScale.at(time) * this.rulesetsScale.at(time)
      const spacing = this.rulesetsSpacing.at(time)
      const icons = this.rulesetIcons
      const flowWidth = icons.length * 30 + (icons.length - 1) * spacing
      ctx.save()
      ctx.globalAlpha = rulesetsAlpha
      ctx.scale(scale, scale)
      icons.forEach((icon, i) => ctx.drawImage(icon, -flowWidth / 2 + i * (30 + spacing), -15, 30, 30))
      ctx.restore()
    }
    ctx.restore()

    // logoContainerSecondary > lazerLogo: Size = new Vector2(960)
    const logoAlpha = this.lazerLogoAlpha.at(time)
    const showLogo = logoAlpha > 0
    this.logo.canvas.style.visibility = showLogo ? 'visible' : 'hidden'
    if (showLogo) {
      const progress = this.lazerLogoProgress.at(time)
      const size = 960 * unit * dpr * this.logoContainerSecondaryScale.at(time) * this.lazerLogoScale.at(time)
      this.logo.draw(size, {
        highlight: { progress, colour: [1, 1, 1, logoAlpha] },
        // OsuColour.Gray(0.6f)
        background: { progress, colour: [0.6, 0.6, 0.6, logoAlpha] },
      })
    }
  }
}
