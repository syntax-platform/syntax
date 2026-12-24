// Fill the gaps in a line of code or a sentence, from a set of tiles. The author writes the text with ___ where a
// tile goes, the right tiles in that order, and a few that do not belong. Tiles are judged by what they say, so two
// tiles that say the same thing can stand in for each other.
import { z } from 'zod'
import { advice } from '../problems.js'
import type { KindDeclaration } from '../kinds.js'
import type { ActionCall, ActionOffer, Outcome } from '../parts/core/contract.js'
import { CodeLanguage } from '../parts/core/code.js'

export const fillGapsFixes = {
  'fill-gaps-count': 'Write ___ once for each answer, and list the answers in the same order.',
  'fill-gaps-extra-is-answer': 'Give each extra tile words that no answer has.',
  'fill-gaps-mistake-tile': 'Copy "put" exactly from an answer or an extra tile.',
  'fill-gaps-mistake-is-right': 'Say in "gap" where this tile is wrong, or move the words to "why".',
  'fill-gaps-also': 'Give one tile for each gap, using only tiles on the page.',
  'fill-gaps-too-long': 'Keep the text to 12 lines. Leave out what the learner does not need to see.',
}

const GAP = /_{3,}/
export const MOST_GAPS = 5
const Tile = z.string().trim().min(1, 'A tile needs words.').max(40, 'A tile is at most 40 characters. Leave the rest of the line in "text".')

export const fillGapsInput = z
  .strictObject({
    prompt: z.string().min(1, 'The question cannot be empty.').max(400).describe('What the finished text should do or say.'),
    language: CodeLanguage.optional().describe('Only for code. Use "text" for a language that is not listed.'),
    text: z.string().min(1, 'Write the text, with ___ where each tile goes.').max(700, 'Keep the text under 700 characters.')
      .describe('The code or sentence, with ___ (three underscores) in place of each missing piece.'),
    answers: z.array(Tile).min(1, 'Give the tile for each gap.').max(MOST_GAPS, `Leave at most ${MOST_GAPS} gaps.`)
      .describe('The right tile for each ___, in order.'),
    extra: z.array(Tile).min(1, 'Give at least one tile that does not belong.').max(5, 'Give at most 5 extra tiles.')
      .describe('Tiles that fit nowhere: what a learner might really write by mistake.'),
    mistakes: z.array(z.strictObject({
      put: Tile.describe('The wrong tile, copied exactly.'),
      gap: z.int().min(1).max(MOST_GAPS).optional().describe('Which gap it was put in, from 1. Leave it out for any gap.'),
      say: z.string().trim().min(1, 'A reply needs words.').max(200, 'A reply is at most 200 characters.').describe('What this tile would do there, and what to look at.'),
    })).max(8, 'Give at most 8 replies.').optional().describe('What to say when a wrong tile is used.'),
    also: z.array(z.array(Tile)).max(6, 'Give at most 6 other right ways.').optional()
      .describe('Other right ways to fill every gap, each a whole list in order.'),
    why: z.string().max(400).optional().describe('Shown after answering: why this is right.'),
  })
  .superRefine((q, ctx) => {
    const say = (code: keyof typeof fillGapsFixes, path: (string | number)[], message: string) =>
      ctx.addIssue({ code: 'custom', path, message, params: advice(fillGapsFixes, code) })
    const gaps = q.text.split(GAP).length - 1
    if (gaps !== q.answers.length) say('fill-gaps-count', ['text'], `The text has ${gaps} ${gaps === 1 ? 'gap' : 'gaps'} (___) and "answers" has ${q.answers.length}.`)
    if (q.text.split('\n').length > 12) say('fill-gaps-too-long', ['text'], `The text is ${q.text.split('\n').length} lines long.`)
    const tiles = [...q.answers, ...q.extra]
    const right = [q.answers, ...(q.also ?? [])]
    q.extra.forEach((tile, i) => {
      if (q.answers.includes(tile)) say('fill-gaps-extra-is-answer', ['extra', i], `"${tile}" is an answer and an extra tile.`)
    })
    q.mistakes?.forEach(({ put, gap }, i) => {
      if (!tiles.includes(put)) say('fill-gaps-mistake-tile', ['mistakes', i, 'put'], `"${put}" is not a tile on this page.`)
      else if (gap !== undefined ? right.some(fill => fill[gap - 1] === put) : right[0]!.every(tile => tile === put)) {
        say('fill-gaps-mistake-is-right', ['mistakes', i], `"${put}" is right ${gap === undefined ? 'here' : `in gap ${gap}`}, so this reply would never be seen.`)
      }
    })
    q.also?.forEach((fill, i) => {
      const left = [...tiles]
      const there = fill.every(tile => left.includes(tile) && left.splice(left.indexOf(tile), 1))
      if (fill.length !== q.answers.length || !there) say('fill-gaps-also', ['also', i], `This way of filling the gaps needs ${q.answers.length} of the tiles on the page.`)
    })
  })

export type FillGapsInput = z.infer<typeof fillGapsInput>
/** The tile in each gap, by its id, or null for a gap that is still open. */
export type FillGapsAnswer = (string | null)[]

/** The tiles in the order they are offered. Sorted, so where a tile lies says nothing about where it goes. */
export function gapTiles(q: Pick<FillGapsInput, 'answers' | 'extra'>): { id: string; says: string }[] {
  return [...q.answers, ...q.extra]
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }) || (a < b ? -1 : 1))
    .map((says, i) => ({ id: `t${i + 1}`, says }))
}

/** The text cut at its gaps: one more piece than there are gaps. */
export const gapPieces = (text: string): string[] => text.split(GAP)

const saysOf = (q: FillGapsInput, a: FillGapsAnswer) => {
  const says = new Map(gapTiles(q).map(tile => [tile.id, tile.says]))
  return a.map(id => (id === null ? null : says.get(id) ?? null))
}

/** The gaps (from 0) that are wrong, against the right way of filling them that is nearest to this one. */
export function wrongGaps(q: FillGapsInput, a: FillGapsAnswer): number[] {
  const said = saysOf(q, a)
  return [q.answers, ...(q.also ?? [])]
    .map(fill => fill.flatMap((tile, i) => (said[i] === tile ? [] : [i])))
    .reduce((best, next) => (next.length < best.length ? next : best))
}

function act(q: FillGapsInput, a: FillGapsAnswer, call: ActionCall): Outcome<FillGapsAnswer> {
  const next = [...a]
  const gap = (value: unknown) => {
    const at = Number(value) - 1
    return Number.isInteger(at) && at >= 0 && at < a.length ? at : -1
  }
  if (call.action === 'clear') return { ok: true, value: next.fill(null) }
  if (call.action === 'place') {
    const at = gap(call.space)
    const id = String(call.tile)
    if (at < 0) return { ok: false, fix: `"space" is a gap from 1 to ${a.length}.` }
    if (!gapTiles(q).some(tile => tile.id === id)) return { ok: false, fix: `"tile" is one of: ${gapTiles(q).map(tile => tile.id).join(', ')}.` }
    if (next.includes(id)) return { ok: false, fix: 'That tile is in a gap already. Use "move".' }
    next[at] = id
    return { ok: true, value: next }
  }
  if (call.action === 'take-out') {
    const at = gap(call.space)
    if (at < 0 || next[at] === null) return { ok: false, fix: 'Name a gap that holds a tile.' }
    next[at] = null
    return { ok: true, value: next }
  }
  if (call.action === 'move') {
    const [from, to] = [gap(call.from), gap(call.to)]
    if (from < 0 || to < 0 || next[from] === null) return { ok: false, fix: 'Move a tile "from" a gap that holds one "to" another gap.' }
    ;[next[from], next[to]] = [next[to]!, next[from]!]
    return { ok: true, value: next }
  }
  return { ok: false, fix: 'The actions are place, take-out, move and clear.' }
}

function offers(q: FillGapsInput, a: FillGapsAnswer): ActionOffer[] {
  const free = gapTiles(q).filter(tile => !a.includes(tile.id))
  const gaps = (holds: boolean) => a.flatMap((id, i) => ((id !== null) === holds ? [String(i + 1)] : []))
  const place: ActionOffer = { action: 'place', purpose: 'Put a tile in an open gap.', args: {
    tile: { purpose: `The tile: ${free.map(tile => `${tile.id} is "${tile.says}"`).join(', ')}.`, oneOf: free.map(tile => tile.id) },
    space: { purpose: 'The gap, counted from 1.', oneOf: gaps(false) },
  } }
  const back: ActionOffer[] = [
    { action: 'take-out', purpose: 'Take a tile back out.', args: { space: { purpose: 'The gap it is in.', oneOf: gaps(true) } } },
    { action: 'clear', purpose: 'Empty every gap.', args: {} },
  ]
  return [...(a.includes(null) ? [place] : []), ...(gaps(true).length ? back : [])]
}

export const fillGapsKind: KindDeclaration<FillGapsInput, FillGapsAnswer> = {
  kind: 'fill-gaps',
  purpose: 'The learner fills the gaps in a line of code or a sentence by picking tiles.',
  task: 'Fill the gaps',
  input: fillGapsInput,
  question: {
    answer: z.array(z.string().nullable()),
    begin: q => q.answers.map(() => null),
    valid(q, a) {
      const placed = a.filter(id => id !== null)
      const tiles = gapTiles(q).map(tile => tile.id)
      return a.length === q.answers.length && new Set(placed).size === placed.length && placed.every(id => tiles.includes(id))
    },
    canCheck: (_, a) => a.every(id => id !== null),
    judge(q, a) {
      const wrong = wrongGaps(q, a)
      if (!wrong.length) return { outcome: 'right' }
      const said = saysOf(q, a)
      const reply = wrong.flatMap(at => q.mistakes?.find(m => m.put === said[at] && m.gap === at + 1) ?? [])[0]
        ?? wrong.flatMap(at => q.mistakes?.find(m => m.put === said[at] && m.gap === undefined) ?? [])[0]
      const which = wrong.length > 1 ? `Gaps ${wrong.slice(0, -1).map(at => at + 1).join(', ')} and ${wrong.at(-1)! + 1} are` : `Gap ${wrong[0]! + 1} is`
      return { outcome: 'wrong', note: reply?.say ?? (q.answers.length > 1 ? `${which} not right yet.${wrong.length < q.answers.length ? ' The rest can stay.' : ''}` : `"${said[0]}" does not fit here. Read what is around the gap.`) }
    },
    // What was right stays where it is; the rest comes back out.
    retry(q, a) {
      const wrong = wrongGaps(q, a)
      return a.map((id, i) => (wrong.includes(i) ? null : id))
    },
    reveal(q) {
      const left = gapTiles(q)
      return q.answers.map(says => left.splice(left.findIndex(tile => tile.says === says), 1)[0]!.id)
    },
    rightWords: q => (q.language ? q.answers.map(tile => `\`${tile}\``) : q.answers).join(', '),
    why: q => q.why ?? '',
    act,
    offers,
  },
  example: {
    prompt: 'Make Java print Hello.',
    language: 'java',
    text: 'System.out.___("Hello")___',
    answers: ['println', ';'],
    extra: ['printline', ':'],
    mistakes: [
      { put: 'printline', say: 'Java has no `printline`. The name is shorter: print, then two letters for "line".' },
      { put: ':', say: 'A colon does not end a line in Java. The mark that does looks like a full stop on top of a comma.' },
    ],
    why: '`println` prints a line, and every statement in Java ends with `;`.',
  },
  advice: [
    'Leave out the piece this lesson is about, never a piece the learner has not met.',
    'Make each extra tile a mistake a real learner makes, and answer it in "mistakes".',
    'Use 1 to 3 gaps at first. The learner should see enough around a gap to work it out.',
    'If the tiles can go in another order and still be right, list that way in "also".',
  ],
}
