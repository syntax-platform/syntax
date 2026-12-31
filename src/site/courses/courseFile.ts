import { gateOf, withPassages, type CourseDoc } from '@syntax-platform/course'
import { isLabEnabled } from '../core/labs'
import { siteLessonTypes } from '../course/lessonTypes'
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

/**
 * Why a course file from outside is not added yet: it uses lesson types that are not finished, and the Lab for those is off.
 * Only what is being brought in is asked this. A course that is already in Syntax opens whatever it uses.
 */
export function unfinishedIn(doc: CourseDoc): string | null {
  if (isLabEnabled('unfinishedLessonTypes')) return null
  const names = new Set(doc.lessons.flatMap(lesson => lesson.pages).flatMap(page => {
    const gate = gateOf(page)
    if (!gate) return []
    const name = siteLessonTypes.get(page.kind)!.name
    // Where only a part of a lesson type is unfinished, the name alone would say too much.
    return [gate.what === page.kind ? name : `part of ${name}`]
  }))
  return names.size
    ? `This course uses lesson types that are not finished: ${[...names].join(', ')}. To add it, turn on Unfinished Lesson Types in Settings, under Labs.`
    : null
}

/** A file or a linked file a person brings in. `say` is for them, where there is more to say than that it is no course. */
export function readBroughtCourse(raw: unknown): Read & { say?: string } {
  const read = readCourse(raw)
  const say = read.ok ? unfinishedIn(read.course.doc) : null
  return say ? { ok: false, errors: [say], say } : read
}

export async function readCourseFile(file: File): Promise<Read & { say?: string }> {
  try {
    return readBroughtCourse(JSON.parse(await file.text()))
  } catch {
    return { ok: false, errors: ['File could not be parsed as JSON.'] }
  }
}
