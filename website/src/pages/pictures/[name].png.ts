import type { APIRoute } from 'astro'
import type { SyntaxHue } from '../../../../src/site/pixelCards/palette'
import type { PixelStage } from '../../../../src/site/pixelCards/stage'
import { shippedCourses } from '../../lib/courses'
import { drawLand, drawMelt, drawThing, type Look, type Thing } from '../../lib/land'
import { courseStage, png } from '../../lib/pixels'
import type { Shape } from '../../lib/world'

/** Every picture on the website, drawn when it is built: the courses' by the Library's own code, the worlds and the things to throw. */
export function getStaticPaths() {
  const picture = (name: string, draw: () => PixelStage) => ({ params: { name }, props: { draw } })
  return [
    ...shippedCourses().flatMap(course =>
      [false, true].map(dark => picture(dark ? `${course.id}-dark` : course.id, () => courseStage(course.scene, course.hue as SyntaxHue, dark))),
    ),
    ...(['day', 'night', 'moon', 'mars'] satisfies Look[]).flatMap(look =>
      (['wide', 'narrow'] satisfies Shape[]).map(shape => picture(`${look}-${shape}`, () => drawLand(look, shape))),
    ),
    ...(['star', 'ball', 'anvil'] satisfies Thing[]).map(thing => picture(thing, () => drawThing(thing))),
    picture('melt', drawMelt),
  ]
}

export const GET: APIRoute = async ({ props }) =>
  new Response(await png((props as { draw: () => PixelStage }).draw()), { headers: { 'Content-Type': 'image/png' } })
