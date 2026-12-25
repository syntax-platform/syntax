// "Which Gym Is Cheaper?", the lesson every AI is shown for maths, as the bench plays it: each picture whole, each page named.
import { withPicturesLike } from '@syntax-platform/course'
import { EXAMPLE_LESSONS } from '../../../packages/course/src/example-lessons'

const IDS = ['three', 'ten', 'bill', 'price', 'one', 'same', 'scale', 'again', 'phone']
const whole = withPicturesLike(EXAMPLE_LESSONS.maths.pages)
if ('fix' in whole) throw new Error(whole.fix)

type Page = { kind: string; input: Record<string, unknown>; before?: Record<string, unknown>[] }
export const GYM = {
  id: 'gym',
  name: EXAMPLE_LESSONS.maths.name,
  pages: (whole.pages as Page[]).map(({ kind, input, before }, i) => ({ id: IDS[i]!, kind, input, ...(before ? { before: before.map(figure => ({ figure })) } : {}) })),
}
