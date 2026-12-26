import { withoutParts, withPassages, type ChooseOneInput, type CourseDoc, type PageContent, type PageDoc } from '@syntax-platform/course'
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

/** Kinds of page, and what may stand in one, that the server everyone has does not save yet. */
const UNSAVED = ['take-hold', 'run-code', 'choose-points', 'move-shape', 'logic-gates', 'drive-rover', 'workspace', 'problem']
type Graph = Extract<PageContent, { plot: unknown }>['plot']
const drawnLater = ({ curves = [] }: Partial<Pick<Graph, 'curves'>>) => curves.some(curve => curve.after)
const unsaved = ({ kind, before = [], input }: PageDoc) => UNSAVED.includes(kind)
  || (kind === 'keypad' && (input as { form?: string }).form === 'rounded')
  || (kind === 'fill-gaps' && 'instead' in (input as object)) || (kind === 'plot' && drawnLater(input as Graph))
  || (kind === 'choose-one' && (input as ChooseOneInput).choices.some(choice => choice.shows))
  || before.some(item => ('figure' in item && ['drawing', 'number-line'].includes(item.figure.type)) || ('plot' in item && (!!item.answer || !item.plot.prompt || drawnLater(item.plot))))
const needsNewerServer = (doc: CourseDoc) => doc.lessons.some(lesson => lesson.pages.some(unsaved))

/** A course a person adds. One the server would refuse is refused here, or it would stay on this device and nobody would say so. */
export function readAddedCourse(raw: unknown): Read {
  const read = readCourse(raw)
  if (!read.ok) return read
  if (needsNewerServer(read.course.doc)) return { ok: false, errors: ['This course needs a newer Syntax server to be saved.'] }
  read.course.doc = { ...read.course.doc, lessons: read.course.doc.lessons.map(lesson => ({ ...lesson, pages: lesson.pages.map(withoutParts) })) }
  return read
}

export async function readCourseFile(file: File): Promise<Read> {
  try {
    return readAddedCourse(JSON.parse(await file.text()))
  } catch {
    return { ok: false, errors: ['File could not be parsed as JSON.'] }
  }
}
