// Put items in order. The author lists them in the right order; the player shuffles them.
import { z } from 'zod'
import { advice } from '../problems.js'
import type { LessonType } from '../lesson-types.js'
import { numberIn } from '../said-number.js'

export const putInOrderFixes = {
  'put-in-order-duplicate-item': 'Give each item a unique id.',
}

// The spaces before a line of a program are part of it.
const Label = z.string().overwrite(label => label.replace(/^\s*\n|\s+$/g, '')).min(1, 'An item needs a label.').max(160, 'An item is at most 160 characters. A few words is best.')
const ItemId = z.string().trim().min(1, 'Give this item an id.')

const CALLS = /^(?:await\s+)?[\w.]+\(.*\);?$/
const OPENS = /^(?:(?:for|while|if|elif|def|class|with|except)\s.+|else|try):$/
const KEEPS = /^(?:(?:const|let|var)\s+)?[\w.[\]]+\s*[-+*/]?=(?!=)\s*\S.*$|^(?:return|import|from)\s+\S.*$|^(?:break|continue|pass|return);?$/
/** The lines of a program sent as plain words are put between backticks, so that they are drawn, and spoken of, as code. */
function programSaid<T extends { label: string }>(items: T[]): T[] {
  const lines = items.map(({ label }) => label.trim())
  const isCode = lines.every(line => CALLS.test(line) || OPENS.test(line) || KEEPS.test(line)) && lines.some(line => CALLS.test(line) || OPENS.test(line))
  return isCode ? items.map(item => ({ ...item, label: `\`${item.label}\`` })) : items
}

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
      .max(6, 'Give at most 6 items.')
      .overwrite(programSaid),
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
const codeOf = (label: string) => label.trim().replace(/^`(.*)`$/, '$1').trim()

/** A line and how many spaces it is pushed in, whether they stand inside its backticks, before them, or there are none. */
export function pushedIn(label: string): { spaces: number; text: string } {
  const [, outside, tick, inside, rest] = /^([ \t]*)(`?)([ \t]*)([^]*)$/.exec(label)!
  return { spaces: (outside! + inside!).replace(/\t/g, '    ').length, text: tick! + rest! }
}

/** `print("Hi")`: fixed words, so it does not matter what is stored by then. An f-string is not fixed. */
const SHOWS_WORDS = /^(?:print|console\.log|System\.out\.println)\((?:"[^"]*"|'[^']*')\);?$/

/** Two lines of a program that only store something, neither of them using the other, or one that stores and one that
 *  shows fixed words: either may come first. */
function eitherWay(one: string, other: string): boolean {
  if ([[one, other], [other, one]].some(([store, show]) => STORES.test(codeOf(store!)) && SHOWS_WORDS.test(codeOf(show!)))) return true
  const [a, b] = [STORES.exec(codeOf(one)), STORES.exec(codeOf(other))]
  return !!a && !!b && a[1] !== b[1] && !uses(a[2]!, b[1]!) && !uses(b[2]!, a[1]!)
}
const uses = (said: string, name: string) => new RegExp(`\\b${name}\\b`).test(said.replace(/"[^"]*"|'[^']*'/g, ''))

/** `guess = int(input())` or `import random`: a line that gives a name something. */
const NAMES = /^(?:import\s+([A-Za-z_]\w*)|([A-Za-z_]\w*)\s*=(?!=)\s*(.+))$/
/** At the top of a program, before its first block: a plain value and a line that names something else, neither using
 *  the other, may come in either order. `secret = 7` and `guess = int(input())` are set up in any order. */
function eitherAtTop(one: string, other: string): boolean {
  const plain = [one, other].find(label => STORES.test(codeOf(label)))
  if (!plain) return false
  const [, name, value] = STORES.exec(codeOf(plain))!
  const named = NAMES.exec(codeOf(plain === one ? other : one))
  const otherName = named?.[1] ?? named?.[2]
  return !!otherName && otherName !== name && !uses(value!, otherName) && !uses(named![3] ?? '', name!)
}

/** The number a step ends on: 80 in "Four 10%s = 4 × £20 = £80". */
const endsOn = (label: string) => /(?:^|[^\d.,])(\d+(?:[.,]\d+)*)[^\d]{0,3}$/.exec(codeOf(label))?.[1]
const holds = (label: string, number: string) => [...label.matchAll(/\d+(?:[.,]\d+)*/g)].some(([found]) => found === number)
/** Two steps that each work out a number for a later step, neither of them needing the other: either may come first. */
function bothForLater(one: string, other: string, later: readonly string[]): boolean {
  const [a, b] = [endsOn(one), endsOn(other)]
  return !!a && !!b && a !== b && !holds(one, b) && !holds(other, a) && later.some(label => holds(label, a) && holds(label, b))
}

/** Whether the item at `i` may also come after the later one at `j`. */
function eitherFirst(labels: readonly string[], i: number, j: number): boolean {
  // Inside a block a line may depend on where it stands without naming anything.
  const opens = labels.findIndex(label => /[:{]$/.test(codeOf(label)))
  const flat = opens < 0
  const atTop = (k: number) => (flat || k < opens) && pushedIn(labels[k]!).spaces === 0
  return (flat && eitherWay(labels[i]!, labels[j]!)) || (atTop(i) && atTop(j) && eitherAtTop(labels[i]!, labels[j]!)) || bothForLater(labels[i]!, labels[j]!, labels.slice(j + 1))
}

/** Lines of a program whose blocks are told by how far they are pushed in. */
const isProgram = (labels: readonly string[]) => labels.some(label => /:$/.test(codeOf(label))) && labels.some(label => pushedIn(label).spaces > 0) && firstPushed(labels) === null

/** Two items that say the same are one and the same to the learner, so whichever was put first counts as the first. */
function sameSaidInTurn(items: PutInOrderInput['items'], answer: readonly string[]): string[] {
  const says = new Map(items.map(({ id, label }) => [id, label]))
  const left = items.map(item => item.id)
  return answer.map(id => left.splice(left.findIndex(one => says.get(one) === says.get(id)), 1)[0] ?? id)
}

/** The answer is the item ids in the order the learner arranged. The input lists the right order, and an order that
 *  does exactly the same is right too. */
export function judge(input: PutInOrderInput, given: readonly string[]): { right: boolean; rightAnswer: string } {
  const answer = new Set(given).size === given.length && given.every(id => input.items.some(item => item.id === id)) ? sameSaidInTurn(input.items, given) : given
  const at = input.items.map(item => answer.indexOf(item.id))
  const labels = input.items.map(item => item.label)
  const right = answer.length === labels.length && !at.includes(-1) &&
    labels.every((_, i) => labels.every((_, j) => j <= i || at[i]! < at[j]! || eitherFirst(labels, i, j)))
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

/** The mix a learner starts from. One that would already be right is no question. */
export function dealt(input: PutInOrderInput, seed: number): string[] {
  for (let next = seed; next < seed + 20; next++) {
    const mix = shuffled(input, next)
    if (!judge(input, mix).right) return mix
  }
  return shuffled(input, seed)
}

/** Which places hold what belongs there. */
export const placesRight = (input: PutInOrderInput, answer: readonly string[]): boolean[] => {
  const label = new Map(input.items.map(item => [item.id, item.label]))
  return answer.map((id, i) => label.get(id) === input.items[i]?.label)
}

const MOST_SAID = 60
/** An item as a reply names it: code and maths whole, long words cut after one of them. */
export function named(label: string): string {
  const { text } = pushedIn(label)
  if (/[`$]/.test(text)) return text
  return `"${text.length > MOST_SAID ? `${text.slice(0, MOST_SAID).replace(/\s+\S*$/, '')}...` : text}"`
}
const comesBefore = (first: string, then: string) => `${named(first)} comes before ${named(then)}.`

/** Where a line of a program is pushed in, or not, against the line over it. */
const PUSHED = {
  under: (line: number) => `Line ${line} is pushed in, so it belongs under a line that ends with a colon.`,
  open: (line: number) => `Line ${line} ends with a colon, so the line under it has to be pushed in.`,
  last: (line: number) => `Line ${line} ends with a colon, so a line that is pushed in has to come under it.`,
}
function firstPushed(labels: readonly string[]): FirstWrong | null {
  const lines = labels.map(label => ({ spaces: pushedIn(label).spaces, opens: /:$/.test(codeOf(label)) }))
  for (const [i, { spaces, opens }] of lines.entries()) {
    const over = lines[i - 1]
    if (over?.opens && spaces <= over.spaces) return { note: PUSHED.open(i), places: [i - 1, i] }
    if (!over?.opens && spaces > (over?.spaces ?? 0)) return { note: PUSHED.under(i + 1), places: [i] }
    if (opens && i === lines.length - 1) return { note: PUSHED.last(i + 1), places: [i] }
  }
  return null
}

export interface FirstWrong { note: string; places: number[] }
/** The first thing in an order that cannot be: what is said of it, and the places it is about. */
export function firstWrong(input: PutInOrderInput, given: readonly string[]): FirstWrong | null {
  if (judge(input, given).right) return null
  const at = sameSaidInTurn(input.items, given).map(id => input.items.findIndex(item => item.id === id))
  if (at.includes(-1)) return null
  const labels = input.items.map(item => item.label)
  const pushed = isProgram(labels) ? firstPushed(at.map(place => labels[place]!)) : null
  if (pushed) return pushed
  for (let apart = 1; apart < at.length; apart++) {
    for (let i = 0; i + apart < at.length; i++) {
      const [over, under] = [at[i]!, at[i + apart]!]
      if (under < over && !eitherFirst(labels, under, over)) return { note: comesBefore(labels[under]!, labels[over]!), places: [i, i + apart] }
    }
  }
  return null
}

export const putInOrderType: LessonType<PutInOrderInput, string[]> = {
  kind: 'put-in-order',
  name: 'Put in Order',
  purpose: 'The learner puts the items in order. They are stored in the right order and shuffled for play.',
  task: 'Put these in order',
  warnWithoutWhy: true,
  input: putInOrderInput,
  question: {
    first: 'Finish the Order First',
    inParts: true,
    answer: z.array(z.string()),
    begin: () => [],
    valid: (q, a) => !a.length || (a.length === q.items.length && q.items.every(item => a.includes(item.id))),
    canCheck: (q, a) => a.length === q.items.length,
    judge(q, a) {
      return judge(q, a).right ? { outcome: 'right' } : { outcome: 'wrong', note: firstWrong(q, a)?.note, general: true }
    },
    rightWords: q => judge(q, []).rightAnswer,
    rightAnswer: q => q.items.map(item => item.id),
    says(q, a) {
      const at = a.map(id => q.items.findIndex(item => item.id === id)).filter(place => place >= 0)
      return {
        inTurn: at.map(place => numberIn(q.items[place]!.label) ?? q.items[place]!.label),
        against: at.flatMap((place, i) => (at[i + 1] !== undefined && at[i + 1]! < place ? [i] : [])),
      }
    },
    couldSay(q) {
      const names = q.items.map(({ label }) => numberIn(label) ?? label).sort((a, b) => String(b).length - String(a).length)
      return [{ inTurn: names.slice(0, 2), against: [0] }]
    },
    why: q => q.why ?? '',
    everyNote(q) {
      const labels = q.items.map(item => item.label)
      const [long, next] = [...labels].sort((a, b) => named(b).length - named(a).length)
      return [comesBefore(long!, next!), ...(isProgram(labels) ? Object.values(PUSHED).map(say => say(labels.length)) : [])]
    },
  },
  example: {
    prompt: 'How does sea water become rain?',
    items: [
      { id: 'warm', label: 'The sun warms the sea' },
      { id: 'rise', label: 'Water rises into the air as a gas' },
      { id: 'cool', label: 'High up it cools into tiny drops' },
      { id: 'fall', label: 'The drops join, grow heavy and fall' },
    ],
    why: 'The warmth of the sun lifts the water into the air, and the cold high up turns it back into drops, so each step needs the one before it.',
  },
  advice: [
    'List the items in the right order. The player shuffles them.',
    'Use 3 to 6 items, each one needing the item before it. If two could change places, ask it another way.',
    'Say why in "why"; the learner sees it after answering.',
  ],
}
