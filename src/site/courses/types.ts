import type { CourseDoc, PageDoc } from '@syntax-platform/course'
import type { Maker } from './maker'
import type { CourseArtKind, CourseCoverHue } from '../library/libraryModel'

export type SiteCoursePage = PageDoc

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

export type CourseOrigin = 'ai' | 'you' | 'community' | 'syntax'

export type CourseStatus = 'not-started' | 'in-progress' | 'finished'

export interface SiteCourseProgress {
  completedLessonIds: string[]
  lastOpenedLessonId: string | null
  lastOpenedAt: number | null
  /** Exact timestamp when a lesson in this course was last played (entered or finished), distinct from merely viewing the course page. */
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
  /** When this course was first created or added on this device/account. */
  createdAt?: number
  /** Where this course came from: made by AI, made by you, from Community, or official Syntax. */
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
  /** When the course was created, if distinct from when it was installed on this device. */
  createdAt?: number
  source: 'file' | 'link' | 'sample' | 'device'
  /** Explicit provenance for courses (e.g. 'ai' when created with an AI). */
  origin?: CourseOrigin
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
  waiting: boolean
}
