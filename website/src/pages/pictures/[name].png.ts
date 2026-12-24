import { fileURLToPath } from 'node:url'
import type { APIRoute } from 'astro'
import { buildPixelPalette } from '../../../../src/site/pixelCards/palette'
import { renderPixelScene } from '../../../../src/site/pixelCards/scenes'
import { PixelStage } from '../../../../src/site/pixelCards/stage'
import { shippedCourses } from '../../lib/courses'
import { drawLand, drawStar, drawUnder, type Look } from '../../lib/land'
import { picture, png } from '../../lib/pixels'
import type { Shape } from '../../lib/world'

const SHAPES = ['wide', 'narrow'] satisfies Shape[]
const NIGHT_SKY = fileURLToPath(new URL('../../art/night-sky.png', import.meta.url))

/** The moment of a course's moving picture that stands on its tile. */
const STILL_AT = 1.2

/** Every picture on the website that is ours, drawn when it is built. */
export function getStaticPaths() {
  const drawn = (name: string, draw: () => PixelStage | Promise<PixelStage>) => ({ params: { name }, props: { draw } })
  return [
    ...(['day', 'night', 'moon', 'mars'] satisfies Look[]).flatMap(look => SHAPES.map(shape => drawn(`${look}-${shape}`, async () => drawLand(look, shape, await picture(NIGHT_SKY))))),
    ...(['day', 'night', 'moon'] satisfies Look[]).flatMap(look => SHAPES.map(shape => drawn(`under-${look}-${shape}`, () => drawUnder(look, shape)))),
    ...shippedCourses().map(({ id, scene, hue }) =>
      drawn(id, () => {
        const stage = new PixelStage()
        renderPixelScene(stage, scene, buildPixelPalette(hue, true), STILL_AT)
        return stage
      }),
    ),
    drawn('star', drawStar),
  ]
}

/** On Dev the pictures are asked for again and again. */
const kept = new Map<string, Promise<Uint8Array<ArrayBuffer>>>()

export const GET: APIRoute = async ({ params, props }) => {
  const name = params.name!
  if (!kept.has(name)) kept.set(name, Promise.resolve((props as { draw: () => PixelStage | Promise<PixelStage> }).draw()).then(png))
  return new Response(await kept.get(name), { headers: { 'Content-Type': 'image/png' } })
}
