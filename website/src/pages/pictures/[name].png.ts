import type { APIRoute } from 'astro'
import { buildPixelPalette } from '../../../../src/site/pixelCards/palette'
import { renderPixelScene } from '../../../../src/site/pixelCards/scenes'
import { PixelStage } from '../../../../src/site/pixelCards/stage'
import { shippedCourses } from '../../lib/courses'
import { png } from '../../lib/pixels'
import { drawSlingshot, drawStar } from '../../lib/things'

/** The moment of a course's moving picture that stands on its tile. */
const STILL_AT = 1.2

/** Every picture on the website that is ours, drawn when it is built. */
export function getStaticPaths() {
  const drawn = (name: string, draw: () => PixelStage | Promise<PixelStage>) => ({ params: { name }, props: { draw } })
  return [
    ...shippedCourses().map(({ id, scene, hue }) =>
      drawn(id, () => {
        const stage = new PixelStage()
        renderPixelScene(stage, scene, buildPixelPalette(hue, true), STILL_AT)
        return stage
      }),
    ),
    // The object alone, and the room it stands in, for the large pictures.
    ...shippedCourses().map(({ id, scene, hue }) =>
      drawn(`${id}-bare`, () => {
        const stage = new PixelStage()
        stage.bare = true
        renderPixelScene(stage, scene, buildPixelPalette(hue, true), STILL_AT)
        return stage
      }),
    ),
    ...shippedCourses().map(({ id, hue }) =>
      drawn(`${id}-room`, () => {
        const stage = new PixelStage(330, 200)
        stage.oy = 116
        stage.drawStudioBackdrop(buildPixelPalette(hue, true), 54)
        return stage
      }),
    ),
    drawn('star', drawStar),
    drawn('slingshot', drawSlingshot),
  ]
}

/** On Dev the pictures are asked for again and again. */
const kept = new Map<string, Promise<Uint8Array<ArrayBuffer>>>()

export const GET: APIRoute = async ({ params, props }) => {
  const name = params.name!
  if (!kept.has(name)) kept.set(name, Promise.resolve((props as { draw: () => PixelStage | Promise<PixelStage> }).draw()).then(png))
  return new Response(await kept.get(name), { headers: { 'Content-Type': 'image/png' } })
}
