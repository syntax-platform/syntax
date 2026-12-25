// Put items in order. The author lists them in the right order; the player shuffles them.
import { z } from 'zod'
import { advice } from '../problems.js'
import type { KindDeclaration } from '../kinds.js'

export const putInOrderFixes = {
  'put-in-order-duplicate-item': 'Give each item a unique id.',
}

const Label = z.string().trim().min(1, 'An item needs a label.').max(60, 'A label is at most 60 characters.')
const ItemId = z.string().trim().min(1, 'Give this item an id.')

function listed(parts: readonly string[]): string {
  if (parts.length <= 1) return parts[0] ?? ''
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`
  return `${parts.slice(0, -1).join(', ')}, and ${parts[parts.length - 1]}`
}

export const putInOrderInput = z
  .object({
    prompt: z.string().min(1, 'The question cannot be empty.').max(400),
    items: z
      .array(z.object({ id: ItemId, label: Label }).strict())
      .min(3, 'Give at least 3 items.')
      .max(6, 'Give at most 6 items.'),
    why: z.string().max(400).optional(),
  })
  .strict()
  .superRefine((input, ctx) => {
    const ids = input.items.map(item => item.id)
    if (new Set(ids).size !== ids.length) {
      ctx.addIssue({ code: 'custom', params: advice(putInOrderFixes, 'put-in-order-duplicate-item'), path: ['items'], message: 'Two items share an id. Give each item its own id.' })
    }
  })

export type PutInOrderInput = z.infer<typeof putInOrderInput>

/** `a = 1`, with plain words after the equals sign: nothing is called, so nothing else can happen when it runs. */
const STORES = /^(?:(?:let|const|var|int|double|float|boolean|String)\s+)?([A-Za-z_]\w*)\s*=\s*([^=()[\]{}]+?);?$/
const codeOf = (label: string) => label.replace(/^`(.*)`$/, '$1')

/** Two lines of a program that only store something, neither of them using the other: either may come first. */
function eitherWay(one: string, other: string): boolean {
  const [a, b] = [STORES.exec(codeOf(one)), STORES.exec(codeOf(other))]
  const uses = (said: string, name: string) => new RegExp(`\\b${name}\\b`).test(said.replace(/"[^"]*"|'[^']*'/g, ''))
  return !!a && !!b && a[1] !== b[1] && !uses(a[2]!, b[1]!) && !uses(b[2]!, a[1]!)
}

/** The answer is the item ids in the order the learner arranged. The input lists the right order, and in a program an
 *  order that does exactly the same is right too. */
export function judge(input: PutInOrderInput, answer: readonly string[]): { right: boolean; rightAnswer: string } {
  const at = input.items.map(item => answer.indexOf(item.id))
  // The spaces before a line may be gone, so inside a block nobody can tell what belongs to it.
  const flat = !input.items.some(({ label }) => /[:{]$/.test(codeOf(label).trim()))
  const right = answer.length === input.items.length && !at.includes(-1) &&
    input.items.every((item, i) => input.items.every((later, j) => j <= i || at[i]! < at[j]! || (flat && eitherWay(item.label, later.label))))
  return { right, rightAnswer: listed(input.items.map(item => item.label)) }
}

/**
 * A shuffle of the item ids for the player to show. It never returns the right order: a shuffle can
 * land on the answer, and that result is rotated so the learner does not see it.
 */
export function shuffled(input: { items: readonly { id: string }[] }, seed: number): string[] {
  const ids = input.items.map(item => item.id)
  const out = [...ids]
  let state = seed >>> 0
  const random = () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const swap = out[i]!
    out[i] = out[j]!
    out[j] = swap
  }
  if (out.length >= 2 && out.every((id, index) => id === ids[index])) {
    const first = out.shift()!
    out.push(first)
  }
  return out
}

export const putInOrderKind: KindDeclaration<PutInOrderInput, string[]> = {
  kind: 'put-in-order',
  purpose: 'The learner puts the items in order. They are stored in the right order and shuffled for play.',
  task: 'Put these in order',
  warnWithoutWhy: true,
  input: putInOrderInput,
  question: {
    answer: z.array(z.string()),
    begin: () => [],
    valid: (q, a) => !a.length || (a.length === q.items.length && q.items.every(item => a.includes(item.id))),
    canCheck: (q, a) => a.length === q.items.length,
    judge(q, a) {
      const placed = q.items.filter((item, i) => a[i] === item.id).length
      return judge(q, a).right ? { outcome: 'right' } :
        { outcome: 'wrong', note: `${placed} of ${q.items.length} are in the right place.` }
    },
    rightWords: q => judge(q, []).rightAnswer,
    why: q => q.why ?? '',
  },
  example: {
    prompt: 'Put these steps in order.',
    items: [
      { id: 'rise', label: 'Read the rise' },
      { id: 'run', label: 'Read the run' },
      { id: 'divide', label: 'Divide rise by run' },
    ],
    why: 'Slope is rise over run, so you read both before you divide.',
  },
  advice: [
    'List the items in the right order. The player shuffles them.',
    'Use 3 to 6 items, each a step a learner can read on its own.',
    'Say why in "why"; the learner sees it after answering.',
  ],
}
