import type { Arrival } from '../core/sync/syncState'
import type { CourseDoc, PageDoc } from '@syntax-platform/course'
import type { Maker } from './maker'
import type { CourseArtKind, CourseCoverHue } from '../library/libraryModel'

type SiteCoursePage = PageDoc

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

export type CourseOrigin = 'madeWithAi' | 'community' | 'builtin' | 'imported'

export interface SiteCourseProgress {
  completedLessonIds: string[]
  lastOpenedLessonId: string | null
  lastOpenedAt: number | null
  /** Set only when a learner opens or finishes a lesson, not when merely viewing or adding a course. */
  lastPlayedAt?: number | null
  finishedAt: number | null
}

export interface SiteCourse {
  id: string
  name: string
  subject: string | null
  /** The maker's name to show. Empty when nobody is named. */
  author: string
  /** The account that made it. Null when only the file says who did. */
  maker?: Maker | null
  quietLine: string
  cover: SiteCourseCover
  lessons: readonly SiteCourseLesson[]
  progress: SiteCourseProgress
  addedAt: number
  /** When the course was created, when distinct from when it was added to this Library. */
  createdAt?: number
  /** Where this course came from so Library and Home can prioritize cleanly. */
  origin?: CourseOrigin
  enabled: boolean
  isSample: boolean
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
  createdAt?: number
  origin?: CourseOrigin
  source: 'file' | 'link' | 'sample' | 'device'
  isSample: boolean
  brokenReason?: string | null
  /** A course's document. Courses saved before documents were stored have none and are read from the fields above. */
  doc?: CourseDoc
  /** The course's id on Syntax's course server, once it is saved to the person's account. */
  serverId?: string
  serverVersion?: number
  pendingSave?: boolean
  /** The account it belongs to on the course server, as the server last said. */
  maker?: Maker | null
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
  /** The signed-in account has not yet said what is in its Library: screens show they are loading. */
  /** Whether all of this is here (index.ts). */
  state: Arrival
}
