/* Course frames change only through the course's operations (server/courses.ts). That module marks
   its own writes here; the frame actions refuse every other write to a course frame's HTML.
   Frame writes are synchronous, so a counter around them is enough. */
let courseWrites = 0

export function isCourseWrite(): boolean {
  return courseWrites > 0
}

export function asCourseWrite<T>(write: () => T): T {
  courseWrites++
  try {
    return write()
  } finally {
    courseWrites--
  }
}

export const COURSE_FRAME_REFUSAL =
  'Refused, nothing was written: this frame is a Syntax course page. Change it with the course operations (POST /api/courses/<canvasId>/ops).'
