import { useLayoutEffect, type RefObject } from 'react'

/** Says on the lesson itself that code is being typed, for what makes room for a phone's keyboard. Styles that looked for
 *  it inside the lesson had all of the lesson styled again whenever a page of it changed. */
export function useLessonTyping(page: RefObject<HTMLElement | null>, into: 'code' | 'workspace', typing: boolean): void {
  useLayoutEffect(() => {
    const lesson = typing ? page.current?.closest<HTMLElement>('.sx-lesson') : null
    if (!lesson) return
    lesson.dataset.typing = into
    return () => { delete lesson.dataset.typing }
  }, [page, into, typing])
}
