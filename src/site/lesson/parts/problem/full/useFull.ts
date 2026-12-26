// Whether a page is a whole question worked out by hand, and the screen has room for the question and paper side by side.
import { createContext } from 'react'
import type { PageDoc } from '@syntax-platform/course'
import { useLab } from '../../../../core/labs'
import { useMedia } from '../../../../ui/useMedia'

const ROOM = '(min-width: 900px) and (min-height: 540px)'

/** What the learner has beside the question: the lesson whose paper is open, once Draw is pressed, and the plan. */
export const FullShown = createContext<{ paper: string | null; plan: boolean }>({ paper: null, plan: false })

/** There can be paper here at all, so Draw Mode is offered. */
export function useCanDraw(): boolean {
  const on = useLab('fullLessons')
  return useMedia(ROOM) && on
}

export function useFull(page: Pick<PageDoc, 'kind' | 'input'> | undefined): boolean {
  return useCanDraw() && page?.kind === 'problem' && (page.input as { stage?: string }).stage === 'try'
}
