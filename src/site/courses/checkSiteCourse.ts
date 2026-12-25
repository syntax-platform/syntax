import { checkCourse, upgradeCourse, withLevel } from '@syntax-platform/course'
import { siteCourseKinds } from '../course/kinds'

/**
 * Checks a course from outside against every page kind Syntax can play. The checker is large, and a Library that is up to
 * date never needs it, so import this file only where a course has just arrived. `level` is what stood beside the course.
 */
export const checkSiteCourse = (input: unknown, level?: unknown) => checkCourse(upgradeCourse(withLevel(input, level)).input, siteCourseKinds)
