import type { CourseDoc } from '@syntax-platform/course'
import type { CourseArtKind, CourseCoverHue } from '../library/libraryModel'

/** One page of a lesson, in the course core's format: a kind and that kind's input. */
export interface SiteCoursePage {
  id: string
  kind: string
  /** One line telling the learner what to do. Left out, the kind's usual line is used. */
  task?: string
  input: unknown
}

export interface SiteCourseLesson {
  id: string
  name: string
  /** Pages from a course file checked by the course core. A lesson without pages shows its graph. */
  pages?: readonly SiteCoursePage[]
}

export interface SiteCourseCover {
  hue: CourseCoverHue
  art: CourseArtKind
  description: string
}

export interface SiteCourseProgress {
  completedLessonIds: string[]
  lastOpenedLessonId: string | null
  lastOpenedAt: number | null
  finishedAt: number | null
}

export interface SiteCourse {
  id: string
  name: string
  subject: string | null
  author: string
  quietLine: string
  cover: SiteCourseCover
  lessons: readonly SiteCourseLesson[]
  progress: SiteCourseProgress
  addedAt: number
  enabled: boolean
  isSample: boolean
  needsConnection?: boolean
  /** The course document every other field is worked out from (courses/fromDoc.ts). */
  doc: CourseDoc
}

export type SiteExtensionKind = 'course' | 'tool'

export interface SiteExtensionRecord {
  id: string
  kind: SiteExtensionKind
  name: string
  subject: string | null
  author: string
  quietLine: string
  cover?: SiteCourseCover
  lessons?: readonly SiteCourseLesson[]
  enabled: boolean
  installedAt: number
  source: 'file' | 'link' | 'sample' | 'device'
  isSample: boolean
  brokenReason?: string | null
  /** A course's document. Courses saved before documents were stored have none and are read from the fields above. */
  doc?: CourseDoc
  /** The course's id on Syntax's course server, once it is saved to the person's account. */
  serverId?: string
  serverVersion?: number
  pendingSave?: boolean
}

export interface SiteCourseSourceSnapshot {
  /** Courses currently in the learner's Library. */
  courses: SiteCourse[]
  /** Courses available to add on Add and Search. */
  available: SiteCourse[]
  /** All known courses (installed and available), for resolving routes and titles. */
  allKnown: SiteCourse[]
  /** Extensions installed through the new system on this device. */
  extensions: SiteExtensionRecord[]
  /** Whether the demo account's sample dataset is active (account/accountState.ts). */
  samplesEnabled: boolean
}
