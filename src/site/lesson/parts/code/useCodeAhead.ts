// Starts the language of a coding lesson before the lesson's own screen has come.
import { useEffect } from 'react'
import type { WorkspaceInput } from '@syntax-platform/course/parts/workspace/declaration'
import type { SiteCourse } from '../../../courses'
import { whenIdle } from '../../../core/whenIdle'
import { fetchReaders } from './reader'

const pagesOf = (course: SiteCourse | null | undefined, lessonId: string | null | undefined) => course?.lessons.find(lesson => lesson.id === lessonId)?.pages

/** For a page that opens a lesson: when there is code in it, its language is started while that page is still looked at. */
export function useCodeAhead(course: SiteCourse | null | undefined, lessonId: string | null | undefined): void {
  const pages = pagesOf(course, lessonId)
  useEffect(() => (pages ? whenIdle(() => void fetchReaders(pages)) : undefined), [pages])
  useEffect(() => {
    if (!pages?.some(page => page.kind === 'workspace' || page.kind === 'write-code')) return
    return whenIdle(() => void import('./ahead').then(({ fetchCode }) => fetchCode({ later: pages }), () => undefined))
  }, [pages])
}

/** For the way into a lesson: its language starts beside the lesson's screen, not after it. A large one takes as long as
 *  reading the task does. */
export function useCodeOfOpen(course: SiteCourse | null | undefined, lessonId: string | null | undefined): void {
  const pages = pagesOf(course, lessonId)
  useEffect(() => {
    if (pages) void fetchReaders(pages)
    const work = pages?.find(page => page.kind === 'workspace')
    if (work) void import('./runner').then(({ warmUpWork }) => warmUpWork(work.input as unknown as WorkspaceInput), () => undefined)
  }, [pages])
}
