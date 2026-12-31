import { EXPERIENCES, LENGTHS, type FirstQuestions } from '@syntax-platform/course/first-questions'

const one = <T extends string>(list: readonly T[], value: unknown) => list.find(item => item === value)

/** What to ask, from the answer of start_course; or from its call, in a chat that keeps `_meta` to itself. */
export function questionsIn(result: { isError?: boolean; _meta?: Record<string, unknown> }, args: Record<string, unknown>): FirstQuestions | null {
  if (result.isError) return null
  const given = result._meta?.syntaxQuestions as FirstQuestions | undefined
  if (given) return given
  const experience = one(EXPERIENCES, args.experience)
  const length = one(LENGTHS, args.length)
  const asks = [...(args.experience ? [] : ['experience' as const]), ...(length ? [] : ['length' as const])]
  return typeof args.topic === 'string' && asks.length ? { topic: args.topic, asks, ...(experience ? { experience } : {}), ...(length ? { length } : {}) } : null
}
