import { isOfficial, type SiteCourse, type SiteExtensionRecord } from '../courses'

/** Where a lesson in the Library came from. */
export type LessonOrigin = 'you' | 'community' | 'syntax'

export const ORIGIN_LABELS: ReadonlyArray<readonly [LessonOrigin, string]> = [
  ['you', 'Made by You'],
  ['community', 'Community'],
  ['syntax', 'Syntax'],
]

export function originOf(
  course: Pick<SiteCourse, 'id' | 'maker'>,
  record: Pick<SiteExtensionRecord, 'source'> | undefined,
): LessonOrigin {
  if (isOfficial(course)) return 'syntax'
  // A file or a link is someone else's lesson, even when it does not say who made it.
  if (record?.source === 'file' || record?.source === 'link') return 'community'
  return 'you'
}
