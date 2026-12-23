import type { APIRoute } from 'astro'
import type { PixelStage } from '../../../../src/site/pixelCards/stage'
import { drawLand, drawStar, type Look } from '../../lib/land'
import { png } from '../../lib/pixels'
import type { Shape } from '../../lib/world'

/** Every picture on the website, drawn when it is built. */
export function getStaticPaths() {
  const picture = (name: string, draw: () => PixelStage) => ({ params: { name }, props: { draw } })
  return [
    ...(['day', 'night'] satisfies Look[]).flatMap(look => (['wide', 'narrow'] satisfies Shape[]).map(shape => picture(`${look}-${shape}`, () => drawLand(look, shape)))),
    picture('star', drawStar),
  ]
}

export const GET: APIRoute = async ({ props }) =>
  new Response(await png((props as { draw: () => PixelStage }).draw()), { headers: { 'Content-Type': 'image/png' } })
