// One course shape. Every course the site shows, from Syntax's own files, a file a person adds,
// Syntax Create or Syntax Canvas, is a course document from the course core. The site's course is
// worked out from that document here and nowhere else, so a course an AI writes plays with no
// translation step, and an edit to the document is what every screen sees.
import { SCHEMA_VERSION, type CourseDoc } from '@syntax-platform/course'
import { resolveSharedCourseCoverStyle } from '../components/courseColors'
import type { CourseArtKind, CourseCoverHue } from '../library/libraryModel'
import type { SiteCourse, SiteCourseCover, SiteCourseLesson, SiteCourseProgress } from './types'

const ARTS = new Set<CourseArtKind>([
  'slope', 'path', 'wave', 'dice', 'dots', 'gate', 'bars', 'tree', 'orbit', 'angle', 'arc', 'sort', 'pen', 'formula', 'letter',
])

export const EMPTY_PROGRESS: SiteCourseProgress = {
  completedLessonIds: [],
  lastOpenedLessonId: null,
  lastOpenedAt: null,
  finishedAt: null,
}

/** The course's colour and picture: its own when it names them, else the one picked from its id. */
export function coverOfDoc(doc: Pick<CourseDoc, 'id' | 'name' | 'colour' | 'picture'>): SiteCourseCover {
  const fallback = resolveSharedCourseCoverStyle(doc.id, undefined, true)
  const hue = (doc.colour as CourseCoverHue | undefined) ?? fallback.hue
  const art = doc.picture && ARTS.has(doc.picture as CourseArtKind) ? (doc.picture as CourseArtKind) : fallback.art
  return { hue, art, description: `Picture for ${doc.name}` }
}

/** The lessons as the site plays them: each with its pages, straight from the document. */
export function lessonsOfDoc(doc: Pick<CourseDoc, 'lessons'>): SiteCourseLesson[] {
  return doc.lessons.map(lesson => ({
    id: lesson.id,
    name: lesson.name,
    ...(lesson.pages.length > 0
      ? { pages: lesson.pages.map(page => ({ id: page.id, kind: page.kind, ...(page.task ? { task: page.task } : {}), input: page.input })) }
      : {}),
  }))
}

export interface SiteCourseMeta {
  progress?: SiteCourseProgress
  addedAt?: number
  enabled?: boolean
  isSample?: boolean
  /** Who made it when the document does not say. */
  author?: string
  /** The line under the name when the document has no description. */
  quietLine?: string
}

/** The site's course for one course document. */
export function siteCourseFromDoc(doc: CourseDoc, meta: SiteCourseMeta = {}): SiteCourse {
  return {
    id: doc.id,
    name: doc.name,
    subject: doc.subject?.trim() || null,
    author: doc.author?.trim() || meta.author || 'Syntax',
    quietLine: doc.description?.trim() || meta.quietLine || 'Interactive lessons.',
    cover: coverOfDoc(doc),
    lessons: lessonsOfDoc(doc),
    progress: meta.progress ?? EMPTY_PROGRESS,
    addedAt: meta.addedAt ?? 0,
    enabled: meta.enabled ?? true,
    isSample: meta.isSample ?? false,
    needsConnection: false,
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
      pages: (lesson.pages ?? []).map(page => ({ id: page.id, kind: page.kind, ...(page.task ? { task: page.task } : {}), input: page.input })),
    })),
  }
}

/** A site course written out by hand (tests, preview fixtures) with its document made from its fields. */
export function withDoc(course: Omit<SiteCourse, 'doc'>): SiteCourse {
  return { ...course, doc: docFromLegacy(course) }
}
