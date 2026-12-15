import {
  DEMO_FRIEND_INVITES,
  getDemoClass,
  getDemoSchool,
  getDemoTeacher,
  type DemoClass,
  type DemoSchool,
  type DemoTeacher,
} from '../v3/demoData'
import { getUnitCircleStarterCourse } from '../v3/installCourse'
import { realCourses } from '../courses/realCourses'

export type OnboardingStepParam =
  | 'scene-1'
  | 'scene-2'
  | 'scene-3'
  | 'mode'
  | 'find-school'
  | 'school-search'
  | 'circle-join'
  | 'grade'
  | 'classes'
  | 'starters'
  | 'all-set'
  | 'friend-after'

export type OnboardingEntry =
  | { kind: 'general'; initialStep?: OnboardingStepParam | null }
  | { kind: 'class-link'; schoolId: string; classId: string }
  | { kind: 'school'; schoolId: string }
  | { kind: 'friend'; inviteId: string }

export function parseOnboardingStepParam(raw: string | null): OnboardingStepParam | null {
  switch (raw) {
    case 'scene-1':
    case 'scene-2':
    case 'scene-3':
    case 'mode':
    case 'find-school':
    case 'school-search':
    case 'circle-join':
    case 'grade':
    case 'classes':
    case 'starters':
    case 'all-set':
    case 'friend-after':
      return raw
    default:
      return null
  }
}

function safeDecodeSegment(raw: string): string {
  try {
    return decodeURIComponent(raw)
  } catch {
    return raw
  }
}

/**
 * Parses an app route into an OnboardingEntry (AGREED.md section 1):
 * - /join/<schoolId>/<classId> -> Teacher's class link
 * - /join/<schoolId> -> School-wide link
 * - /invite/<inviteId> -> Friend's link (or expired invite if unknown)
 * - /welcome -> Plain visit (with optional ?step=... for dev state preview)
 */
export function parseOnboardingEntry(
  cleanPath: string,
  stepParam: OnboardingStepParam | null = null,
): OnboardingEntry | null {
  if (cleanPath.startsWith('/join/')) {
    const segments = cleanPath
      .slice('/join/'.length)
      .split('/')
      .filter(Boolean)
      .map(safeDecodeSegment)
    const schoolId = segments[0] ?? 'expired'
    const classId = segments[1] ?? null
    if (classId) {
      return { kind: 'class-link', schoolId, classId }
    }
    return { kind: 'school', schoolId }
  }

  if (cleanPath.startsWith('/invite/')) {
    const inviteId = safeDecodeSegment(cleanPath.slice('/invite/'.length).split('/')[0] || 'expired')
    return { kind: 'friend', inviteId }
  }

  if (cleanPath === '/welcome') {
    return { kind: 'general', initialStep: stepParam }
  }

  return null
}

export type ArrivalStripInfo =
  | { kind: 'class-link'; school: DemoSchool; cls: DemoClass; teacher: DemoTeacher }
  | { kind: 'school'; school: DemoSchool }
  | { kind: 'friend'; friend: DemoTeacher; lessonTitle: string }

/**
 * Resolves the context strip shown above Sign Up / Sign In when arriving from
 * a teacher's class link, a school-wide link, or a friend's link (AGREED.md section 1).
 */
export function describeArrivalStrip(route: string | null | undefined): ArrivalStripInfo | null {
  if (!route) return null
  const cleanPath = route.split('?')[0] ?? ''
  const entry = parseOnboardingEntry(cleanPath)
  if (!entry || entry.kind === 'general') return null

  if (entry.kind === 'class-link') {
    const school = getDemoSchool(entry.schoolId)
    const cls = getDemoClass(entry.classId)
    if (!school || !cls || cls.schoolId !== school.id || cls.past) return null
    return {
      kind: 'class-link',
      school,
      cls,
      teacher: getDemoTeacher(cls.teacherId),
    }
  }

  if (entry.kind === 'school') {
    const school = getDemoSchool(entry.schoolId)
    if (!school) return null
    return { kind: 'school', school }
  }

  const invite = DEMO_FRIEND_INVITES[entry.inviteId]
  if (!invite) return null
  const friend = getDemoTeacher(invite.friendId)
  const unitCourse = getUnitCircleStarterCourse()
  const lessonTitle =
    invite.courseId === unitCourse.id
      ? unitCourse.name
      : realCourses().get(invite.courseId)?.name ?? 'A Lesson'
  return { kind: 'friend', friend, lessonTitle }
}

/**
 * Session flag set when a student starts a friend-shared lesson without a school yet.
 * Returning from that lesson prompts the single "Does Your School Use Syntax?" screen once.
 */
const FRIEND_AFTER_KEY = 'syntax.v3.friend-after-lesson.v1'

export function markFriendAfterLessonPending(courseId: string): void {
  try {
    sessionStorage.setItem(FRIEND_AFTER_KEY, courseId)
  } catch {
    // Ignore storage unavailability.
  }
}

export function readFriendAfterLessonPending(): string | null {
  try {
    return sessionStorage.getItem(FRIEND_AFTER_KEY)
  } catch {
    return null
  }
}

export function clearFriendAfterLessonPending(): void {
  try {
    sessionStorage.removeItem(FRIEND_AFTER_KEY)
  } catch {
    // Ignore storage unavailability.
  }
}
