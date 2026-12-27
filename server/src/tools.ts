// What the tools of an AI can make. A person's own page may be of any lesson type.
import { offeredOf, type LessonTypes } from '@syntax-platform/course'
import { courseLessonTypes } from '@syntax-platform/course/parts'
import type { Actor } from './events.ts'

export const lessonTypes = courseLessonTypes()
/** The finished lesson types (packages/course/src/offered.ts). */
export const OFFERED = offeredOf(lessonTypes)

export const lessonTypesFor = (actor?: Pick<Actor, 'kind'> | null): LessonTypes => (actor?.kind === 'person' ? lessonTypes : OFFERED)
