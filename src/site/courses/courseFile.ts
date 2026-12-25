import { withPassages, type CourseDoc } from '@syntax-platform/course'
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

/** What the server everyone has does not save yet: passages, and the longer answers. */
function needsNewerServer(doc: CourseDoc): boolean {
  return doc.lessons.some(lesson => lesson.pages?.some(({ kind, mark, input }) => {
    const { choices = [], pairs = [], items = [] } = input as { choices?: { label: string }[]; pairs?: { left: string; right: string }[]; items?: { label: string }[] }
    const longest = Math.max(0, ...[...choices, ...items].map(one => one.label.length), ...pairs.flatMap(pair => [pair.left.length, pair.right.length]))
    return kind === 'passage' || mark !== undefined || longest > (kind === 'choose-one' ? 120 : 60)
  }))
}

/** A course a person adds. One the server would refuse is refused here, or it would stay on this device and nobody would say so. */
export function readAddedCourse(raw: unknown): Read {
  const read = readCourse(raw)
  return read.ok && needsNewerServer(read.course.doc) ? { ok: false, errors: ['This course needs a newer Syntax server to be saved.'] } : read
}

export async function readCourseFile(file: File): Promise<Read> {
  try {
    return readAddedCourse(JSON.parse(await file.text()))
  } catch {
    return { ok: false, errors: ['File could not be parsed as JSON.'] }
  }
}
