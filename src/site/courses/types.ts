import type { CourseArtKind, CourseCoverHue } from '../library/libraryModel'

export interface SiteCourseLesson {
  id: string
  name: string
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
