import { withoutParts, withPassages, type CourseDoc } from '@syntax-platform/course'
import { checkSiteCourse } from './checkSiteCourse'
import { makerName } from './maker'

export interface CourseFromFile {
  id: string
  name: string
  author: string
  quietLine: string
  /** What Syntax changed as it read the file, in one line, or empty. */
  changed: string
  /** The checked document. */
  doc: CourseDoc
}

type Read = { ok: true; course: CourseFromFile } | { ok: false; errors: string[] }

/** A course file a person adds. Older course files are upgraded, and every problem comes back with where it is and what to write. */
export function readCourse(raw: unknown): Read {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, errors: ['Expected a JSON object.'] }
  const { course, notes } = withPassages(raw)
  const checked = checkSiteCourse(course)
  if (!checked.ok) return { ok: false, errors: checked.problems.slice(0, 8).map(problem => `${problem.at}: ${problem.message}`) }
  const doc = checked.course
  return {
    ok: true,
    course: {
      id: doc.id,
      name: doc.name,
      author: makerName(null, doc.author),
      quietLine: doc.description ?? 'Interactive lessons on this device.',
      changed: !notes.length ? '' : notes.length === 1 ? 'One long text is now read in short pages.' : `${notes.length} long texts are now read in short pages.`,
      doc,
    },
  }
}

/** A course a person adds. The server everyone has does not save words in parts yet, so they are added as plain text. */
export function readAddedCourse(raw: unknown): Read {
  const read = readCourse(raw)
  if (read.ok) read.course.doc = { ...read.course.doc, lessons: read.course.doc.lessons.map(lesson => ({ ...lesson, pages: lesson.pages.map(withoutParts) })) }
  return read
}

export async function readCourseFile(file: File): Promise<Read> {
  try {
    return readAddedCourse(JSON.parse(await file.text()))
  } catch {
    return { ok: false, errors: ['File could not be parsed as JSON.'] }
  }
}
