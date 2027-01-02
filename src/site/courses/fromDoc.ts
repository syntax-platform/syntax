// One course shape. Every course the site shows, from Syntax's own files, a file a person adds,
// Syntax Create or Syntax Canvas, is a course document from the course core. The site's course is
// worked out from that document here and nowhere else, so a course an AI writes plays with no
// translation step, and an edit to the document is what every screen sees.
import { levelName, upgradeCourse, SCHEMA_VERSION, type CourseDoc } from '@syntax-platform/course'
import { isLabEnabled } from '../core/labs'
import { resolveSharedCourseCoverStyle } from '../components/courseColors'
import type { CourseArtKind, CourseCoverHue } from '../library/libraryModel'
import { makerName, type Maker } from './maker'
import type { CourseOrigin, SiteCourse, SiteCourseCover, SiteCourseLesson, SiteCourseProgress } from './types'

const ARTS = new Set<CourseArtKind>([
  'slope', 'path', 'wave', 'dice', 'dots', 'gate', 'bars', 'tree', 'orbit', 'angle', 'arc', 'sort', 'pen', 'formula', 'letter',
])

export const EMPTY_PROGRESS: SiteCourseProgress = {
  completedLessonIds: [],
  lastOpenedLessonId: null,
  lastOpenedAt: null,
  lastPlayedAt: null,
  finishedAt: null,
}

/** The course's colour and picture: its own when it names them, else the one picked from its id. */
/** The picture a course chose for itself, or null when it has none that Syntax knows. */
export function ownArt({ picture = '' }: Pick<CourseDoc, 'picture'>): CourseArtKind | null {
  return ARTS.has(picture as CourseArtKind) ? (picture as CourseArtKind)
    : /-in-[a-z]+$/.test(picture) && isLabEnabled('coursePictures') ? `sculpted:${picture}` : null
}

export function coverOfDoc(doc: Pick<CourseDoc, 'id' | 'name' | 'colour' | 'picture'>): SiteCourseCover {
  const fallback = resolveSharedCourseCoverStyle(doc.id, undefined, true)
  const hue = (doc.colour as CourseCoverHue | undefined) ?? fallback.hue
  return { hue, art: ownArt(doc) ?? fallback.art, description: `Picture for ${doc.name}` }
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
