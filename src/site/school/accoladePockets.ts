import type { CourseCoverHue } from '../library/libraryModel'
import { finishedLessonCount, type SiteCourse } from '../courses'
import {
  allCourseIdsOfClass,
  getDemoSchool,
  getDemoTeacher,
  pastClassesForSchool,
  type DemoClass,
  type DemoSchool,
  type DemoTeacher,
} from '../student/demoData'
import { getAllJoinedActiveClasses, type StudentState } from '../student/studentStore'

/** A pouch of cards: one card for each course of a class, of a subject, or of what you added yourself. */
export interface AccoladePocket {
  id: string
  title: string
  subtitle?: string
  hue: CourseCoverHue
  kind: 'class' | 'own' | 'subject' | 'past'
  /** Its school, when the school made the class: the school's mark goes on the cards. */
  officialSchool: DemoSchool | null
  teacher?: DemoTeacher
  /** The courses whose cards you have first, then the rest in their own order. */
  courses: SiteCourse[]
  earned: number
}

const SUBJECT_HUES: Readonly<Record<string, CourseCoverHue>> = {
  Math: 'blue',
  Science: 'orange',
  Computing: 'emerald',
  Data: 'violet',
  English: 'rose',
}

export function isEarned(course: SiteCourse): boolean {
  return course.lessons.length > 0 && finishedLessonCount(course) >= course.lessons.length
}

const earnedAt = (course: SiteCourse) => (isEarned(course) ? course.progress.finishedAt ?? course.progress.lastOpenedAt ?? 1 : 0)
const newest = (pocket: AccoladePocket) => Math.max(0, ...pocket.courses.map(earnedAt))
const byNewest = (a: AccoladePocket, b: AccoladePocket) => newest(b) - newest(a)

function pocketOf(
  about: Pick<AccoladePocket, 'id' | 'title' | 'subtitle' | 'hue' | 'kind'> & Partial<AccoladePocket>,
  courses: readonly SiteCourse[],
): AccoladePocket {
  const have = courses.filter(isEarned)
  return { officialSchool: null, ...about, courses: [...have, ...courses.filter(course => !isEarned(course))], earned: have.length }
}

function classPocket(cls: DemoClass, kind: 'class' | 'past', subtitle: string, courses: readonly SiteCourse[]): AccoladePocket {
  return pocketOf(
    {
      id: `${kind}-${cls.id}`,
      title: cls.name,
      subtitle,
      hue: cls.colour,
      kind,
      officialSchool: cls.standing === 'official' ? getDemoSchool(cls.schoolId) : null,
      teacher: getDemoTeacher(cls.teacherId),
    },
    courses,
  )
}

/**
 * With a school: a pocket for each class, the newest card first, then your own lessons, then past
 * classes. On your own: a pocket for each subject. Every course is counted once.
 */
export function readAccoladePockets(all: readonly SiteCourse[], student: StudentState) {
  const count = { earned: all.filter(isEarned).length, total: all.length }

  if (student.mode !== 'school') {
    const bySubject = new Map<string, SiteCourse[]>()
    for (const course of all) {
      const subject = course.subject?.trim() || 'More Lessons'
      bySubject.set(subject, [...(bySubject.get(subject) ?? []), course])
    }
    const pockets = [...bySubject].map(([subject, courses]) =>
      pocketOf(
        {
          id: `topic-${subject.toLowerCase().replace(/\s+/g, '-')}`,
          title: subject,
          hue: SUBJECT_HUES[subject] ?? 'blue',
          kind: 'subject',
        },
        courses,
      ),
    )
    return { pockets: pockets.sort(byNewest), ...count }
  }

  const byId = new Map(all.map(course => [course.id, course]))
  const coursesOf = (cls: DemoClass) =>
    allCourseIdsOfClass(cls)
      .map(id => byId.get(id))
      .filter((course): course is SiteCourse => course !== undefined)

  const inClass = new Set<string>()
  const classes: AccoladePocket[] = []
  for (const cls of getAllJoinedActiveClasses(student)) {
    const courses = coursesOf(cls)
    if (courses.length === 0) continue
    courses.forEach(course => inClass.add(course.id))
    const by = cls.standing === 'community' ? `Made by ${cls.creatorName ?? 'a student'}` : getDemoTeacher(cls.teacherId).name
    classes.push(classPocket(cls, 'class', by, courses))
  }

  const own = all.filter(course => !inClass.has(course.id))
  const ownPocket = own.length > 0 ? [pocketOf({ id: 'installed', title: 'Your Own', hue: 'indigo', kind: 'own' }, own)] : []

  const pastClasses = new Map(student.joinedSchoolIds.flatMap(pastClassesForSchool).map(cls => [cls.id, cls]))
  const past: AccoladePocket[] = []
  for (const cls of pastClasses.values()) {
    const courses = coursesOf(cls)
    if (courses.length > 0) past.push(classPocket(cls, 'past', cls.noLongerUsed ? 'No Longer Used' : cls.pastTerm ?? 'Last Year', courses))
  }

  return { pockets: [...classes.sort(byNewest), ...ownPocket, ...past], ...count }
}
