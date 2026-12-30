import { checkCourse, upgradeCourse, withLevel } from '@syntax-platform/course'
import { siteLessonTypes } from '../course/lessonTypes'

/**
 * Checks a course from outside against every lesson type Syntax can play. The checker is large, and a Library that is up to
 * date never needs it, so import this file only where a course has just arrived. `level` and `chapters` are what stood beside the course.
 */
export const checkSiteCourse = (input: unknown, level?: unknown, chapters?: unknown, order?: unknown) => checkCourse(upgradeCourse(withLevel(input, level, chapters, order)).input, siteLessonTypes)
