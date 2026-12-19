import type { APIRoute } from 'astro'
import type { SyntaxHue } from '../../../../src/site/pixelCards/palette'
import { shippedCourses } from '../../lib/courses'
import { scenePng } from '../../lib/pixels'

/** Each course's pixel picture, light and dark, drawn when the website is built by the code the Library draws it with. */
export function getStaticPaths() {
  return shippedCourses().flatMap(course =>
    [false, true].map(dark => ({ params: { name: dark ? `${course.id}-dark` : course.id }, props: { course, dark } })),
  )
}

export const GET: APIRoute = ({ props }) => {
  const { course, dark } = props as { course: ReturnType<typeof shippedCourses>[number]; dark: boolean }
  return new Response(new Uint8Array(scenePng(course.scene, course.hue as SyntaxHue, dark)), { headers: { 'Content-Type': 'image/png' } })
}
