import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { CourseArtKind, CourseCoverHue } from '../../../src/site/library/libraryModel'
import { sceneForLesson } from '../../../src/site/pixelCards/courseSceneMap'
import type { SceneId } from '../../../src/site/pixelCards/scenes'

const COURSES = fileURLToPath(new URL('../../../courses', import.meta.url))

interface ShippedCourse {
  id: string
  name: string
  subject: string
  hue: CourseCoverHue
  scene: SceneId
}

/** Every course in courses/, with the colour and pixel picture the Library gives it. */
export function shippedCourses(): ShippedCourse[] {
  return readdirSync(COURSES)
    .filter(file => file.endsWith('.syntax'))
    .sort()
    .map(file => {
      const doc = JSON.parse(readFileSync(`${COURSES}/${file}`, 'utf8'))
      return { id: doc.id, name: doc.name, subject: doc.subject, hue: doc.colour ?? 'blue', scene: sceneForLesson(doc.id, doc.picture as CourseArtKind) }
    })
}
