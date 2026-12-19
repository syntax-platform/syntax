import { getDemoSchool, getDemoTeacher, type DemoClass } from '../../student/demoData'

/** The few facts about a class that several screens say the same way. */

export function schoolPath(schoolId: string): string {
  return `/school/${encodeURIComponent(schoolId)}`
}

export function classPath(cls: Pick<DemoClass, 'id' | 'schoolId'>): string {
  return `${schoolPath(cls.schoolId)}/class/${encodeURIComponent(cls.id)}`
}

/** The teacher, or for a class a student made, who made it. */
export function classMaker(cls: DemoClass): string {
  return cls.standing === 'official' ? getDemoTeacher(cls.teacherId).name : `Made by ${cls.creatorName ?? 'a Student'}`
}

/** "Grades 9 to 12" */
export function gradesWords(grades: readonly string[]): string {
  const numbers = grades.map(grade => grade.replace(/^Grade\s+/i, ''))
  return numbers.length > 1 ? `Grades ${numbers[0]} to ${numbers[numbers.length - 1]}` : (grades[0] ?? '')
}

export function classLink(cls: DemoClass): string {
  const { origin, pathname } = window.location
  return `${origin}${pathname}#/join/${encodeURIComponent(cls.schoolId)}/${encodeURIComponent(cls.id)}`
}

export function schoolGrades(schoolId: string): readonly string[] {
  return getDemoSchool(schoolId)?.grades ?? []
}
