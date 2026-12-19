// Goes to the lesson an AI changed, with the AI's newest version brought onto this device first.
import { logInfo, logWarn } from '../core/log'
import { readInstalledExtensions } from '../courses/deviceStore'
import { syncCoursesWithServer } from '../courses/serverCourses'
import { notify } from '../notice/notify'
import type { Place } from './types'

const copyOf = (serverId: string) => readInstalledExtensions().find(record => record.serverId === serverId)

export async function openPlace(place: Place, onNavigate: (path: string) => void): Promise<void> {
  // The newest version first, so the page shows what the AI just did.
  await syncCoursesWithServer()
  const copy = copyOf(place.courseId)
  if (!copy) {
    logWarn('ai', 'ai.place_missing', 'This course is not on this device.', { courseId: place.courseId })
    notify('That course is not on this device yet. Check your connection, then try again.', { tone: 'error', source: 'ai' })
    return
  }
  const course = `/course/${encodeURIComponent(copy.id)}`
  const lesson = copy.doc?.lessons.some(item => item.id === place.lessonId)
  logInfo('ai', 'ai.place_opened', 'Opened a page an AI changed.', { courseId: copy.id, lessonId: place.lessonId })
  onNavigate(lesson ? `${course}/lesson/${encodeURIComponent(place.lessonId!)}` : course)
}
