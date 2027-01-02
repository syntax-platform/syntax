// One course shape. Every course the site shows, from Syntax's own files, a file a person adds,
// Syntax Create or Syntax Canvas, is a course document from the course core. The site's course is
// worked out from that document here and nowhere else, so a course an AI writes plays with no
// translation step, and an edit to the document is what every screen sees.
import { levelName, upgradeCourse, SCHEMA_VERSION, type CourseDoc } from '@syntax-platform/course'
import { iconOf, iconsFor, type IconName } from '@syntax-platform/course/icons'
import { hueOf } from '../components/courseColors'
import type { CourseCoverHue } from '../library/libraryModel'
import { makerName, type Maker } from './maker'
import type { CourseOrigin, SiteCourse, SiteCourseCover, SiteCourseLesson, SiteCourseProgress } from './types'

export const EMPTY_PROGRESS: SiteCourseProgress = {
  completedLessonIds: [],
  lastOpenedLessonId: null,
  lastOpenedAt: null,
  lastPlayedAt: null,
  finishedAt: null,
}

/** The course's colour and icon: its own when it names them, else the ones that fit its name. */
export function coverOfDoc(doc: Pick<CourseDoc, 'id' | 'name' | 'colour' | 'picture' | 'subject'>): SiteCourseCover {
  return { hue: (doc.colour as CourseCoverHue | undefined) ?? hueOf(doc.id), art: iconOf(doc), description: `Picture for ${doc.name}` }
}

const fitting = new WeakMap<CourseDoc, IconName[]>()
const dressed = new WeakMap<SiteCourse, SiteCourse>()

/**
 * The same courses, and where two would wear one icon, the one that came later wears the next that fits it. With none left
 * they share it, in their own colours.
 */
export function withOwnIcons(courses: readonly SiteCourse[]): SiteCourse[] {
  const taken = new Set<string>()
  const wears = new Map<SiteCourse, SiteCourse>()
  for (const course of [...courses].sort((a, b) => a.addedAt - b.addedAt)) {
    let fits = fitting.get(course.doc)
    if (!fits) fitting.set(course.doc, (fits = iconsFor(course.doc)))
    const art = fits.find(icon => !taken.has(icon)) ?? course.cover.art
    taken.add(art)
    if (art === course.cover.art) continue
    let own = dressed.get(course)
    if (own?.cover.art !== art) dressed.set(course, (own = { ...course, cover: { ...course.cover, art } }))
    wears.set(course, own)
  }
  return courses.map(course => wears.get(course) ?? course)
}

/** The lessons as the site plays them: each with its pages, straight from the document. */
function lessonsOfDoc(doc: Pick<CourseDoc, 'lessons'>): SiteCourseLesson[] {
  return (upgradeCourse(doc).input as CourseDoc).lessons

}

export interface SiteCourseMeta {
  progress?: SiteCourseProgress
  newLessons?: number
  addedAt?: number
  createdAt?: number
  origin?: CourseOrigin
  enabled?: boolean
  isSample?: boolean
  /** The account that made it, when a server or the website itself says so. */
  maker?: Maker | null
  /** Who made it when the document does not say. */
  author?: string
  /** The line under the name when the document has no description. */
  quietLine?: string
}

/** What older saves put where a course had no description. It says nothing, so it is not shown. */
const NO_LINE = 'Interactive lessons.'

/** The site's course for one course document. */
export function siteCourseFromDoc(doc: CourseDoc, meta: SiteCourseMeta = {}): SiteCourse {
  const addedAt = meta.addedAt ?? 0
  const line = doc.description?.trim() || meta.quietLine || ''
  return {
    id: doc.id,
    name: doc.name,
    subject: doc.subject?.trim() || null,
    level: levelName(doc),
    author: makerName(meta.maker, doc.author || meta.author),
    maker: meta.maker ?? null,
    quietLine: line === NO_LINE ? '' : line,
    cover: coverOfDoc(doc),
    lessons: lessonsOfDoc(doc),
    progress: meta.progress ?? EMPTY_PROGRESS,
    newLessons: meta.newLessons ?? 0,
    addedAt,
    createdAt: meta.createdAt ?? addedAt,
    origin: meta.origin ?? (meta.isSample ? 'builtin' : 'imported'),
    enabled: meta.enabled ?? true,
    isSample: meta.isSample ?? false,
    doc,
  }
}

/**
 * A course document for a course saved before documents were stored (names, a cover and lessons).
 * Lessons keep their ids, so progress saved against them still counts.
 */
export function docFromLegacy(input: {
  id: string
  name: string
  subject?: string | null
  author?: string
  quietLine?: string
  cover?: Partial<SiteCourseCover>
  lessons?: readonly SiteCourseLesson[]
}): CourseDoc {
  const lessons = input.lessons && input.lessons.length > 0 ? input.lessons : [{ id: 'lesson-1', name: `${input.name} basics` }]
  return {
    schemaVersion: SCHEMA_VERSION,
    kind: 'course',
    id: input.id,
    name: input.name,
    ...(input.quietLine ? { description: input.quietLine.slice(0, 280) } : {}),
    ...(input.subject ? { subject: input.subject.slice(0, 40) } : {}),
    ...(input.author ? { author: input.author.slice(0, 80) } : {}),
    ...(input.cover?.hue ? { colour: input.cover.hue } : {}),
    ...(input.cover?.art ? { picture: input.cover.art } : {}),
    levelSize: 4,
    lessons: lessons.map(lesson => ({
      id: lesson.id,
      name: lesson.name,
      pages: [...(lesson.pages ?? [])],
    })),
  }
}

/** A site course written out by hand (tests, preview fixtures) with its document made from its fields. */
export function withDoc(course: Omit<SiteCourse, 'doc'>): SiteCourse {
  return { ...course, doc: docFromLegacy(course) }
}
