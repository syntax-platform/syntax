// Fill the gaps in a line of code or a sentence, from a set of tiles. The author writes the text with ___ where a
// tile goes, the right tiles in that order, and a few that do not belong. Tiles are judged by what they say, so two
// tiles that say the same thing can stand in for each other.
import { z } from 'zod'
import { advice } from '../problems.js'
import type { KindDeclaration } from '../kinds.js'
import { actOnSpaces, eachOnce, offersForSpaces, type Spaces } from '../parts/core/spaces.js'
import { numberIn } from '../said-number.js'
import { CodeLanguage } from '../parts/core/code.js'

export const fillGapsFixes = {
  'fill-gaps-count': 'Write ___ once for each answer, and list the answers in the same order.',
  'fill-gaps-extra-is-answer': 'Give each extra tile words that no answer has.',
  'fill-gaps-mistake-tile': 'Copy "put" exactly from an answer or an extra tile.',
  'fill-gaps-mistake-is-right': 'Say in "gap" where this tile is wrong, or move the words to "why".',
  'fill-gaps-also': 'Give one tile for each gap, using only tiles on the page.',
  'fill-gaps-lists': 'Give "instead" one list for each ___, in order, with the wrong words for that gap, or leave it out and use "extra".',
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
    extra: z.array(Tile).max(5, 'Give at most 5 extra tiles.').default([])
      .describe('Tiles that fit nowhere: what a learner might really write by mistake. At least one, unless "instead" is given.'),
    instead: z.array(z.array(Tile).min(1, 'Give at least one wrong word for each gap.').max(4, 'Give at most 4 wrong words for a gap.')).optional()
      .describe('In place of "extra": the wrong tiles for each ___, in order. Each gap then offers only its own, such as [["falls"], ["steeper", "level"]].'),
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
    if (q.instead ? q.instead.length !== q.answers.length || !!q.extra.length : !q.extra.length) {
      say('fill-gaps-lists', [q.instead ? 'instead' : 'extra'], !q.instead ? 'There is no tile that does not belong.' : q.extra.length ? 'The page has both "extra" and "instead".' : `"instead" has ${q.instead.length} lists for ${q.answers.length} gaps.`)
    }
    q.instead?.forEach((words, i) => {
      const double = words.find((word, at) => word === q.answers[i] || words.indexOf(word) !== at)
      if (double !== undefined) say('fill-gaps-extra-is-answer', ['instead', i], `"${double}" is offered twice in gap ${i + 1}.`)
    })
    const tiles = [...q.answers, ...q.extra, ...(q.instead ?? []).flat()]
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
      const there = q.instead ? fill.every((tile, at) => tile === q.answers[at] || q.instead![at]?.includes(tile)) : fill.every(tile => left.includes(tile) && left.splice(left.indexOf(tile), 1))
      if (fill.length !== q.answers.length || !there) say('fill-gaps-also', ['also', i], `This way of filling the gaps needs ${q.answers.length} of the tiles on the page.`)
    })
  })

export type FillGapsInput = z.infer<typeof fillGapsInput>
/** The tile in each gap, by its id, or null for a gap that is still open. */
export type FillGapsAnswer = Spaces

/** `only` is the one gap (from 0) a tile is for, where each gap has words of its own. */
export interface GapTile { id: string; says: string; only?: number }

/** The tiles in the order they are offered. Sorted, so where a tile lies says nothing about where it goes. */
export function gapTiles(q: Pick<FillGapsInput, 'answers' | 'extra' | 'instead'>): GapTile[] {
  const inOrder = (words: string[]) => words.sort((a, b) => a.localeCompare(b, 'en', { numeric: true }) || (a < b ? -1 : 1))
  const all: Omit<GapTile, 'id'>[] = q.instead
    ? q.answers.flatMap((right, only) => inOrder([right, ...(q.instead![only] ?? [])]).map(says => ({ says, only })))
    : inOrder([...q.answers, ...q.extra]).map(says => ({ says }))
  return all.map((tile, i) => ({ id: `t${i + 1}`, ...tile }))
}

/** The page for a Syntax that knows one tray for all the gaps: the wrong words of every gap lie in it together. */
export function withOneTray<P extends { kind?: unknown; input?: unknown }>(page: P): P {
  if (page?.kind !== 'fill-gaps' || !(page.input as { instead?: unknown } | null)?.instead) return page
  const { instead = [], ...input } = page.input as FillGapsInput
  const extra = [...new Set(instead.flat())].filter(word => !input.answers.includes(word)).slice(0, 5)
  const mistakes = input.mistakes?.filter(({ put }) => extra.includes(put) || input.answers.includes(put))
  return { ...page, input: { ...input, extra, ...(mistakes ? { mistakes } : {}) } }
}

/** The text cut at its gaps: one more piece than there are gaps. */
export const gapPieces = (text: string): string[] => text.split(GAP)

const saysOf = (q: FillGapsInput, a: FillGapsAnswer) => {
  const says = new Map(gapTiles(q).map(tile => [tile.id, tile.says]))
  return a.map(id => (id === null ? null : says.get(id) ?? null))
}

const TIMES = /^\s*(?:\*|×|·|\\times|\\cdot)\s*$/
/** The right ways to fill the gaps. `___ * ___` is the same sum either way round, unless something before it takes hold of the first. */
export function rightWays(q: Pick<FillGapsInput, 'text' | 'answers' | 'also' | 'instead'>): string[][] {
  const pieces = gapPieces(q.text)
  const ways = [q.answers, ...(q.also ?? [])]
  if (q.instead) return ways
  q.answers.forEach((_, i) => {
    if (!TIMES.test(pieces[i + 1] ?? '') || /[-/%÷*]\s*$/.test(pieces[i]!) || /^\s*(?:\*\*|\^|\(|\[|\.)/.test(pieces[i + 2] ?? '')) return
    for (const way of [...ways]) ways.push(way.map((tile, at) => (at === i ? way[i + 1]! : at === i + 1 ? way[i]! : tile)))
  })
  return ways
}

/** The gaps (from 0) that are wrong, against the right way of filling them that is nearest to this one. */
export function wrongGaps(q: FillGapsInput, a: FillGapsAnswer): number[] {
  const said = saysOf(q, a)
  return rightWays(q)
    .map(fill => fill.flatMap((tile, i) => (said[i] === tile ? [] : [i])))
    .reduce((best, next) => (next.length < best.length ? next : best))
}

/** The part of the sentence round a gap, as the learner made it, for saying it back. Null where it is too long to hear at once,
 *  and where another word of it is wrong too: with two changed it may well be true, as "Rome is warmer than Oslo" is. */
function partSaid(q: FillGapsInput, said: readonly (string | null)[], at: number, wrong: readonly number[] = []): string | null {
  const pieces = gapPieces(q.text)
  const alsoWrong = (gap: number) => gap !== at && wrong.includes(gap)
  let from = ''
  let to = ''
  for (let i = at; i >= 0; i -= 1) {
    const [whole] = /[^,.;:!?\n]*$/.exec(pieces[i]!)!
    from = whole + from
    if (whole !== pieces[i]) break
    if (i && alsoWrong(i - 1)) return null
    if (i) from = (said[i - 1] ?? '') + from
  }
  for (let i = at + 1; i < pieces.length; i += 1) {
    const [whole] = /^[^,.;:!?\n]*/.exec(pieces[i]!)!
    to += whole
    if (whole !== pieces[i]) break
    if (alsoWrong(i)) return null
    if (i < said.length) to += said[i] ?? ''
  }
  const part = `${from}${said[at] ?? ''}${to}`.trim()
  return part.length <= 80 && part !== said[at] ? part : null
}

const notSo = (part: string) => `"${part}"? That is not so.`

/** The longest part said back for each gap: every word it may hold, between the longest words of the others and between the shortest. */
function partsSaid(q: FillGapsInput): string[] {
  if (q.language) return []
  const may = q.answers.map((_, at) => gapTiles(q).filter(tile => (tile.only ?? at) === at).map(tile => tile.says).sort((a, b) => a.length - b.length))
  return may.flatMap((words, at) => words.flatMap(word => [0, -1].flatMap(end => {
    const part = partSaid(q, may.map((all, i) => (i === at ? word : all.at(end)!)), at)
    return part ? [notSo(part)] : []
  })))
}

function whichAreWrong({ answers }: FillGapsInput, wrong: readonly number[], said: string): string {
  if (answers.length === 1) return `"${said}" does not fit here. Read what is around the gap.`
  const which = wrong.length > 1 ? `Gaps ${wrong.slice(0, -1).map(at => at + 1).join(', ')} and ${wrong.at(-1)! + 1} are` : `Gap ${wrong[0]! + 1} is`
  return `${which} not right yet.${wrong.length < answers.length ? ' The rest can stay.' : ''}`
}

export const fillGapsKind: KindDeclaration<FillGapsInput, FillGapsAnswer> = {
  kind: 'fill-gaps',
  name: 'Fill the Gaps',
  purpose: 'The learner fills the gaps in a line of code or a sentence by picking tiles.',
  task: 'Fill the gaps',
  input: fillGapsInput,
  question: {
    first: 'Fill Every Gap First',
    inParts: true,
    answer: z.array(z.string().nullable()),
    begin: q => q.answers.map(() => null),
    valid: (q, a) => eachOnce(gapTiles(q), a, q.answers.length),
    // The words that were put in, each as the number or the name a picture knows it by.
    says: (q, a) => (q.language ? null : saysOf(q, a).flatMap(word => (word === null ? [] : [numberIn(word) ?? word]))),
    missed: (q, a) => { const said = saysOf(q, a); return wrongGaps(q, a).flatMap(at => (said[at] == null ? [] : [numberIn(said[at]!) ?? said[at]!])) },
    canCheck: (_, a) => a.every(id => id !== null),
    judge(q, a) {
      const wrong = wrongGaps(q, a)
      if (!wrong.length) return { outcome: 'right' }
      const said = saysOf(q, a)
      const reply = wrong.flatMap(at => q.mistakes?.find(m => m.put === said[at] && m.gap === at + 1) ?? [])[0]
        ?? wrong.flatMap(at => q.mistakes?.find(m => m.put === said[at] && m.gap === undefined) ?? [])[0]
      if (reply) return { outcome: 'wrong', note: reply.say }
      const part = q.language ? null : partSaid(q, said, wrong[0]!, wrong)
      return { outcome: 'wrong', general: true, note: part ? notSo(part) : whichAreWrong(q, wrong, said[0]!) }
    },
    // What was right stays where it is; the rest comes back out.
    retry(q, a) {
      const wrong = wrongGaps(q, a)
      return a.map((id, i) => (wrong.includes(i) ? null : id))
    },
    reveal(q) {
      const left = gapTiles(q)
      return q.answers.map((says, at) => left.splice(left.findIndex(tile => tile.says === says && (tile.only ?? at) === at), 1)[0]!.id)
    },
    rightWords: q => (q.language ? q.answers.map(tile => `\`${tile}\``) : q.answers).join(', '),
    why: q => q.why ?? '',
    everyNote: q => [
      ...(q.mistakes ?? []).map(m => m.say),
      ...gapTiles(q).map(tile => whichAreWrong(q, q.answers.map((_, at) => at).slice(q.answers.length > 1 ? 1 : 0), tile.says)),
      whichAreWrong(q, q.answers.map((_, at) => at), ''),
      ...partsSaid(q),
    ],
    act: (q, a, call) => actOnSpaces(gapTiles(q), a, call, 'gap'),
    offers: (q, a) => offersForSpaces(gapTiles(q), a, 'gap'),
  },
  example: {
    prompt: 'Make Java print Hello.',
    language: 'java',
    text: 'System.out.___("Hello")___',
    answers: ['println', ';'],
    extra: [],
    instead: [['printline'], [':']],
    mistakes: [
      { put: 'printline', say: 'Java has no `printline`. The name is shorter: print, then two letters for "line".' },
      { put: ':', say: 'A colon does not end a line in Java. The mark that does looks like a full stop on top of a comma.' },
    ],
    why: '`println` prints a line, and every statement in Java ends with `;`.',
  },
  advice: [
    'Leave out the piece this lesson is about, never a piece the learner has not met.',
    'Make each extra tile a mistake a real learner makes, and answer it in "mistakes" with its gap: "Gracias means thank you."',
    'Give each gap its own wrong tiles in "instead": the opposite, or the thing often mixed up with it. Use "extra" only where finding which tile goes where is the question.',
    'Use 1 to 3 gaps at first. The learner should see enough around a gap to work it out.',
    'If the tiles can go in another order and still be right, list that way in "also".',
    'Maths on a tile of a sentence stands between $ signs. On a tile of code a $ is only a $.',
  ],
}
