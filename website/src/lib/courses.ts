import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { CourseArtKind, CourseCoverHue } from '../../../src/site/library/libraryModel'
import { sceneForLesson } from '../../../src/site/pixelCards/courseSceneMap'
import { HUE_BASE_HEX } from '../../../src/site/pixelCards/palette'
import type { SceneId } from '../../../src/site/pixelCards/scenes'

const COURSES = fileURLToPath(new URL('../../../courses', import.meta.url))

interface ShippedCourse {
  id: string
  name: string
  hue: CourseCoverHue
  /** That colour itself. */
  colour: string
  scene: SceneId
  lessons: number
}

/** Every course in courses/, with the colour and pixel picture the Library gives it. */
export function shippedCourses(): ShippedCourse[] {
  return readdirSync(COURSES)
    .filter(file => file.endsWith('.syntax'))
    .sort()
    .map(file => {
      const doc = JSON.parse(readFileSync(`${COURSES}/${file}`, 'utf8'))
      const hue: CourseCoverHue = doc.colour ?? 'blue'
      return { id: doc.id, name: doc.name, hue, colour: HUE_BASE_HEX[hue].light, scene: sceneForLesson(doc.id, doc.picture as CourseArtKind) as SceneId, lessons: doc.lessons.length }
    })
}
