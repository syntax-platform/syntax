import { createContext } from 'react'
import type { PageDoc } from '@syntax-platform/course'
import type { SolutionAnswer, SolutionInput } from '@syntax-platform/course/parts'
import type { Working } from '../../../settings/settingsModel'
import { useMedia } from '../../../ui/useMedia'
import { placeOfLine, placesOf } from './finals'

/** A phone, whichever way it is held: too small to write on by hand with ease, so a question opens typed there. */
export const usePenPoor = (): boolean => useMedia('(max-width: 639px), (pointer: coarse) and (max-height: 500px)')

interface Ways {
  /** What a question worked out in full opens on. */
  opensOn: Working
  /** The way the learner turned to in this lesson. It holds from question to question. */
  turned: Working | null
}
export const Solving = createContext<Ways & { lesson: string | null }>({ opensOn: 'paper', turned: null, lesson: null })

/** Lines were typed here, and not only a final answer. */
function wasTyped(input: SolutionInput, value: unknown): boolean {
  const { lines, mine } = (value ?? { lines: [] }) as SolutionAnswer, places = placesOf(input)
  return (mine ?? lines).some((row, i, all) => row.length > 0 && placeOfLine(places, all, i) < 0)
}
/** How this question is worked out now. Typed lines from another day are not hidden behind empty paper. */
export const wayOf = (page: Pick<PageDoc, 'input'>, value: unknown, { opensOn, turned }: Ways): Working =>
  turned ?? (opensOn === 'typed' || wasTyped(page.input as SolutionInput, value) ? 'typed' : 'paper')
