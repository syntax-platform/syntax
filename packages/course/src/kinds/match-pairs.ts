// Match each left side with its right side. The answer maps a left id to a right id.
import { z } from 'zod'
import { advice } from '../problems.js'
import type { KindDeclaration } from '../kinds.js'
import { named } from './put-in-order.js'

export const matchPairsFixes = {
  'match-pairs-duplicate-id': 'Give each pair a unique id.',
  'match-pairs-duplicate-left': 'Make each left side different.',
  'match-pairs-duplicate-right': 'Make each right side different.',
}

const Label = z.string().trim().min(1, 'This side needs words.').max(160, 'A side is at most 160 characters. A few words is best.')
const PairId = z.string().trim().min(1, 'Give this pair an id.')

function listed(parts: readonly string[]): string {
  if (parts.length <= 1) return parts[0] ?? ''
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`
  return `${parts.slice(0, -1).join(', ')}, and ${parts[parts.length - 1]}`
}

export const matchPairsInput = z
  .object({
    prompt: z.string().min(1, 'The question cannot be empty.').max(400),
    pairs: z
      .array(z.object({
        id: PairId, left: Label, right: Label,
        hint: z.string().trim().min(1, 'A hint needs words.').max(200, 'A hint is at most 200 characters.').optional()
          .describe('Said when this left side is joined to a wrong right side: what to see in the left side, never its partner. "This climbs less than it goes along."'),
      }).strict())
      .min(3, 'Give at least 3 pairs.')
      .max(5, 'Give at most 5 pairs.'),
    why: z.string().max(400).optional(),
  })
  .strict()
  .superRefine((input, ctx) => {
    const ids = input.pairs.map(pair => pair.id)
    if (new Set(ids).size !== ids.length) {
      ctx.addIssue({ code: 'custom', params: advice(matchPairsFixes, 'match-pairs-duplicate-id'), path: ['pairs'], message: 'Two pairs share an id. Give each pair its own id.' })
    }
    const lefts = input.pairs.map(pair => pair.left)
    if (new Set(lefts).size !== lefts.length) {
      ctx.addIssue({ code: 'custom', params: advice(matchPairsFixes, 'match-pairs-duplicate-left'), path: ['pairs'], message: 'Two pairs have the same words on the left. Make each left side different.' })
    }
    const rights = input.pairs.map(pair => pair.right)
    if (new Set(rights).size !== rights.length) {
      ctx.addIssue({ code: 'custom', params: advice(matchPairsFixes, 'match-pairs-duplicate-right'), path: ['pairs'], message: 'Two pairs have the same words on the right. Make each right side different.' })
    }
  })

export type MatchPairsInput = z.infer<typeof matchPairsInput>

/**
 * The answer maps each pair id (that pair's left side) to the id of the pair whose right side it
 * matches. The right answer maps every id to itself.
 */
export function judge(input: MatchPairsInput, answer: Readonly<Record<string, string>>): { right: boolean; rightAnswer: string } {
  const ids = input.pairs.map(pair => pair.id)
  const right = Object.keys(answer).length === ids.length && ids.every(id => answer[id] === id)
  return { right, rightAnswer: listed(input.pairs.map(pair => `${pair.left} matches ${pair.right}`)) }
}

/** The one wrong pair that the reply is about, by its left side: the first that the author has a hint for. */
export function pairToldOf(q: MatchPairsInput, a: Readonly<Record<string, string>>): string | undefined {
  const wrong = q.pairs.filter(pair => a[pair.id] !== undefined && a[pair.id] !== pair.id)
  return (wrong.find(pair => pair.hint) ?? wrong[0])?.id
}

type Pair = MatchPairsInput['pairs'][number]
const notTogether = (left: Pair, right: Pair) => left.hint ?? `${named(left.left)} does not go with ${named(right.right)}.`

/** The page for a Syntax that has no hints on its pairs. */
export function withoutPairHints<P extends { kind?: unknown; input?: unknown }>(page: P): P {
  const pairs = page?.kind === 'match-pairs' ? (page.input as { pairs?: unknown } | null)?.pairs : undefined
  if (!Array.isArray(pairs) || !pairs.some(pair => pair?.hint !== undefined)) return page
  return { ...page, input: { ...page.input as object, pairs: pairs.map(({ hint: _, ...pair }) => pair) } }
}

export const matchPairsKind: KindDeclaration<MatchPairsInput, Record<string, string>> = {
  kind: 'match-pairs',
  name: 'Match Pairs',
  purpose: 'The learner matches each left side with its right side.',
  task: 'Match the pairs',
  warnWithoutWhy: true,
  input: matchPairsInput,
  question: {
    first: 'Match Every Pair First',
    inParts: true,
    answer: z.record(z.string(), z.string()),
    begin: () => ({}),
    valid(q, a) {
      const ids = q.pairs.map(pair => pair.id)
      return new Set(Object.values(a)).size === Object.keys(a).length &&
        Object.entries(a).every(([l, r]) => ids.includes(l) && ids.includes(r))
    },
    canCheck: (q, a) => q.pairs.every(pair => Object.hasOwn(a, pair.id)),
    judge(q, a) {
      if (judge(q, a).right) return { outcome: 'right' }
      const left = q.pairs.find(pair => pair.id === pairToldOf(q, a))
      const right = left && q.pairs.find(pair => pair.id === a[left.id])
      return { outcome: 'wrong', ...(left && right ? { note: notTogether(left, right) } : {}) }
    },
    retry: (_, a) => Object.fromEntries(Object.entries(a).filter(([l, r]) => l === r)),
    rightWords: q => judge(q, {}).rightAnswer,
    why: q => q.why ?? '',
    everyNote: q => q.pairs.flatMap(left => q.pairs.filter(right => right !== left).map(right => notTogether(left, right))),
  },
  example: {
    prompt: 'Match each rise and run with its slope.',
    pairs: [
      { id: 'half', left: 'Rise 2, run 4', right: '1/2', hint: 'This climbs less than it goes along, so its slope is under 1.' },
      { id: 'one', left: 'Rise 3, run 3', right: '1', hint: 'This climbs just as much as it goes along.' },
      { id: 'two', left: 'Rise 6, run 3', right: '2', hint: 'This climbs more than it goes along, so its slope is over 1.' },
    ],
    why: 'Slope is rise over run, in lowest terms.',
  },
  advice: [
    'Write 3 to 5 pairs. No two left sides, and no two right sides, say the same thing.',
    'Give each pair a "hint", said when its left side got a wrong partner. Say what to see in the left side, so that it fits whichever partner they chose, and never name the right one: "This climbs less than it goes along."',
    'Say why in "why"; the learner sees it after answering.',
  ],
}
