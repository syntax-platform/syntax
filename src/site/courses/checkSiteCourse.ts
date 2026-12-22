import { checkCourse, upgradeCourse } from '@syntax-platform/course'
import { siteCourseKinds } from '../course/kinds'

/**
 * Checks a course from outside against every page kind Syntax can play. The checker is large, and a Library that is up to
 * date never needs it, so import this file only where a course has just arrived.
 */
export const checkSiteCourse = (input: unknown) => checkCourse(upgradeCourse(input).input, siteCourseKinds)
