import type { IconName } from '@syntax-platform/course/icons'
import type { Arrival } from '../core/sync/syncState'
import type { CourseDoc, PageDoc } from '@syntax-platform/course'
import type { Maker } from './maker'
import type { CourseCoverHue } from '../library/libraryModel'

type SiteCoursePage = PageDoc

export interface SiteCourseLesson {
  id: string
  name: string
  /** Pages from a course file checked by the course core. A lesson without pages shows its graph. */
  pages?: readonly SiteCoursePage[]
}

export interface SiteCourseCover {
  hue: CourseCoverHue
  art: IconName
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
  /** Who it is for, in the words on the screen: "High School". */
  level?: string | null
  /** The maker's name to show. Empty when nobody is named. */
  author: string
  /** The account that made it. Null when only the file says who did. */
  maker?: Maker | null
  quietLine: string
  cover: SiteCourseCover
  lessons: readonly SiteCourseLesson[]
  progress: SiteCourseProgress
  /** Lessons it has got since it was finished and last opened. */
  newLessons?: number
  /** When it was made or added, on whichever device that was. 0 when nobody can say. */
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

/** A course as this device saves it. Older builds read this too, so its fields stay. */
export interface SavedCourse {
  id: string
  kind: 'course'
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
  /** `checkout`: put in Dev by command (core/dev/setUpPage.ts), so the checkout keeps it and no account does. */
  source: 'file' | 'link' | 'sample' | 'device' | 'checkout'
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
  /** The same courses as they are saved on this device. */
  saved: SavedCourse[]
  /** Whether all of this is here (index.ts). */
  state: Arrival
  /** Whether a course that is not among them is known not to be: the account has one that was made elsewhere a minute ago. */
  others: Arrival
}
