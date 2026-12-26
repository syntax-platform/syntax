// The question parts as course page kinds: keypad, build-from-tiles and write-code, framework-free. Each part is
// declared once (its declaration file); this entry reads that declaration into the course core's
// shape, so the checker, the JSON Schema and the kind reference all come from the same place.
// It carries no maths library: a page plays a question that `work` already worked out.
import { z } from 'zod'
import { advice } from '../problems.js'
import { builtInKinds, KindRegistry, type KindDeclaration } from '../kinds.js'
import type { Kind } from './core/contract.js'
import { buildFromTiles, tilesTask } from './build-from-tiles/declaration.js'
import { PADS, keypadEntry, keypadTask, type Pad } from './keypad/declaration.js'
import { WORKED_EXAMPLES } from './worked-examples.js'

export * from './core/contract.js'
export * from './core/problem.js'
export { checkInput, type Checked } from './core/check-input.js'
export type { Example } from './core/example.js'
export { Figure } from './core/figure.js'
export { buildFromTiles } from './build-from-tiles/declaration.js'
export type { BuildFromTilesInput, TilesState } from './build-from-tiles/declaration.js'
export { keypadEntry } from './keypad/declaration.js'
export type { KeypadInput, KeypadState } from './keypad/declaration.js'
export { WORKED_EXAMPLES } from './worked-examples.js'
export { CODE_LANGUAGES, placeNotes, type CodeLanguage, type CodeNote, type PlacedNote } from './core/code.js'
export { startingCode, writeCodeKind, type WriteCodeAnswer, type WriteCodeInput } from './write-code/declaration.js'
import { writeCodeKind } from './write-code/declaration.js'
export { workspaceKind, type WorkspaceAnswer, type WorkspaceInput } from './workspace/declaration.js'
import { workspaceKind } from './workspace/declaration.js'
import { runCodeKind } from '../kinds/run-code.js'

import { FN_WORDS, cursorFits, type FnBox, type Item } from './keypad/entry.js'
import { says } from './build-from-tiles/declaration.js'

const item: z.ZodType<Item> = z.lazy(() => z.union([
  z.string().length(1),
  z.strictObject({
    box: z.enum(['fraction', 'power', 'root', ...(Object.keys(FN_WORDS) as FnBox[])]),
    rows: z.array(z.array(item)),
  }).refine(b => b.rows.length === (b.box === 'fraction' ? 2 : 1)),
]))
const keypadAnswer = z.strictObject({
  entry: z.array(item),
  cursor: z.strictObject({ path: z.array(z.int().nonnegative()), at: z.int().nonnegative() }),
  tried: z.array(z.string()),
}).refine(a => a.cursor.path.length % 2 === 0 && cursorFits(a.entry, a.cursor))
const tilesAnswer = z.strictObject({
  spaces: z.array(z.string().nullable()),
  tried: z.array(z.string()),
})

export const workedFixes = {
  'answer-not-worked': 'Run syntax-course work on the course instead of writing worked by hand.',
}

export const NOT_WORKED =
  'This question has not been worked out. A keypad or tiles page carries its worked answer ("worked"). Run `syntax-course work <file>` to work every such page out; never write "worked" by hand.'

/**
 * The input a course page carries: what the author wrote plus "worked", the answer `work` worked
 * out. Checked without the maths library: the author's fields and that "worked" is there. Working
 * it out again is `work`'s job, not the page's.
 */
const keypadWork = z.object({
  target: z.array(item).min(1), shown: z.array(item).min(1),
  letters: z.array(z.string()), pad: z.enum(Object.keys(PADS) as Pad[]), extra: z.array(z.string()).optional(),
})
const tileWork = z.object({
  table: z.record(z.string(), z.looseObject({ is: z.enum(['right', 'wrong', 'undecided']) })),
  right: z.array(z.string()).min(1),
}).refine(w => w.right.every(key => w.table[key]?.is === 'right'))

export function playedInput(authorInput: z.ZodType, work: z.ZodType): z.ZodType {
  const inner = (authorInput as unknown as { in?: { shape?: z.ZodRawShape } }).in
  const shape = inner?.shape
  const worked = z.record(z.string(), z.unknown(), { error: NOT_WORKED }).refine(value => work.safeParse(value).success, {
    message: NOT_WORKED, params: advice(workedFixes, 'answer-not-worked'),
  })
  if (!shape) return z.looseObject({ worked })
  return z.strictObject({ ...shape, worked })
}

function asPage<I extends { whyRight?: string }, A>(
  kind: keyof typeof WORKED_EXAMPLES, task: string, part: Kind<I, A>,
  words: { name: string; does?: string; first: string }, work: z.ZodType, answer: z.ZodType<A>, valid?: (input: I, state: A) => boolean,
): KindDeclaration<I, A> {
  return {
    kind, name: words.name, does: words.does, task, purpose: part.purpose,
    input: playedInput(part.input, work) as z.ZodType<I>,
    example: WORKED_EXAMPLES[kind] as I,
    advice: [...part.notes.use, ...part.notes.avoid],
    question: {
      first: words.first, answer, valid, begin: part.begin, judge: part.judge,
      canCheck: (q, a) => part.read(q, a).canCheck,
      whyNoCheck: part.whyNoCheck, retry: part.afterWrong, reveal: part.reveal,
      rightWords: part.answerInWords, says: part.says, soFar: part.soFar, couldSay: part.couldSay, why: q => q.whyRight ?? '', everyNote: part.everyNote,
      act: part.act, offers: part.offers,
    },
  }
}

export function partKindDeclarations(): KindDeclaration[] {
  return [
    asPage('keypad', keypadTask, keypadEntry, { name: 'Keypad', does: 'Work It Out', first: 'Type an Answer First' }, keypadWork, keypadAnswer),
    asPage('build-from-tiles', tilesTask, buildFromTiles, { name: 'Build From Tiles', first: 'Fill the Space First' }, tileWork, tilesAnswer, (q, a) => {
      const ids = a.spaces.filter(id => id !== null)
      return a.spaces.length === buildFromTiles.begin(q).spaces.length &&
        ids.every(id => says(q, id) !== null) && (q.copies === 'any' || new Set(ids).size === ids.length)
    }),
  ]
}

/** Every page kind a course can use today: the core's own and the question parts. */
export function courseKinds(): KindRegistry {
  const kinds = builtInKinds()
  for (const declaration of partKindDeclarations()) kinds.register(declaration)
  kinds.register(writeCodeKind).register(runCodeKind).register(workspaceKind)
  return kinds
}
