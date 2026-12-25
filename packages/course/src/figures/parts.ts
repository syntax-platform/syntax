// The words of a text page in parts, each lighting the part of the picture it speaks of. What a picture needs for it is
// one line in PARTS: the names it has, and how one is said to a listener. Its drawing is given the name as `lit`.
import { z } from 'zod'
import type { PageContent, PageDoc } from '../doc.js'
import { drawingParts } from '../drawing/lights.js'
import { programParts } from './program.js'

export interface PartName { on: string; nth?: number }

export interface PartsOf<F> {
  /** What can be lit, as an author who named something else is told. */
  names(figure: F): readonly string[]
  /** How often it stands there: 0 is refused, and `nth` picks one of several. */
  times(figure: F, on: string): number
  /** How a listener hears where it is. Left out, the name itself. */
  inWords?(figure: F, part: PartName): string
}

type FigureItem = Extract<PageContent, { figure: unknown }>
type Figure = FigureItem['figure']

/** For a picture whose parts are found by a whole name. */
export const byName = <F>(names: (figure: F) => readonly string[]): PartsOf<F> => ({
  names,
  times: (figure, on) => names(figure).filter(name => name === on).length,
})

const PARTS: { [T in Figure['type']]?: PartsOf<Extract<Figure, { type: T }>> } = {
  program: programParts,
  drawing: drawingParts,
}
const partsOf = (figure: Figure) => PARTS[figure.type] as PartsOf<Figure> | undefined

export const TextParts = z.array(z.strictObject({
  say: z.string().trim().min(1, 'A part needs words.').max(220, 'A part is at most 220 characters.').describe('One idea, in one or two short sentences.'),
  on: z.string().trim().min(1).max(120).optional().describe('The part of the picture it speaks of, which is lit: a piece of the program copied exactly, words copied from a drawing, or a name the picture has. Only the last part may leave it out.'),
  nth: z.int().min(1).max(50).optional().describe('Where that piece stands more than once, all of them are lit. This picks one: 1 for the first.'),
})).min(2, 'Give two or three parts. One alone is a "body".').max(3, 'Give at most 3 parts.')
  .superRefine((parts, ctx) => parts.forEach(({ on, nth }, i) => {
    if (!on && i < parts.length - 1) ctx.addIssue({ code: 'custom', path: [i, 'on'], message: 'Only the last part may leave "on" out. Name the part of the picture these words speak of.' })
    if (!on && nth !== undefined) ctx.addIssue({ code: 'custom', path: [i, 'nth'], message: '"nth" says which "on" is meant, and there is no "on".' })
  }))
  .describe('Instead of "body", under a picture in "before": two or three parts, about 35 words in all, each lighting what it speaks of.')
export type TextPart = z.infer<typeof TextParts>[number]

/** The picture whose parts the words light. */
export const litPicture = (before: readonly PageContent[] = []): FigureItem | undefined =>
  before.find((item): item is FigureItem => 'figure' in item && !!partsOf(item.figure))

function troubleIn(figure: Figure, { on, nth }: PartName): string | null {
  const parts = partsOf(figure)!
  const times = parts.times(figure, on)
  if (!times) return `"${on}" is not in the picture above. It has: ${parts.names(figure).map(name => `"${name}"`).join(', ') || 'nothing that can be lit'}.`
  return nth !== undefined && nth > times ? `"nth" is ${nth}, and "${on}" is in the picture ${times === 1 ? 'once' : `${times} times`}.` : null
}

/** What is wrong with a name, or null. A page with no picture that has parts is told so. */
export function partTrouble(page: Pick<PageDoc, 'before'>, part: PartName): string | null {
  const picture = litPicture(page.before)
  return picture ? troubleIn(picture.figure, part) : `These parts light a picture, and "before" has none that can be lit. Those that can: ${Object.keys(PARTS).join(', ')}.`
}

export const partInWords = (figure: Figure, part: PartName): string | null =>
  !partsOf(figure) || troubleIn(figure, part) ? null : partsOf(figure)!.inWords?.(figure, part) ?? part.on

/** All the words of a text page, whichever way it has them. */
export const saysOf = ({ body, parts }: { body?: unknown; parts?: unknown }): string =>
  typeof body === 'string' ? body : Array.isArray(parts) ? parts.map(part => String(part?.say ?? '')).join('\n') : ''

const asOlder = (figure: Figure): PageContent | null =>
  figure?.type === 'program' ? { figure: { type: 'code', language: figure.language, code: figure.code } } : figure?.type === 'drawing' ? { text: figure.says } : null

/** A page as a Syntax that knows no parts can show it: the same words as plain text, a program as code, a drawing as what it says. */
export function withoutParts<P extends { kind?: unknown; before?: unknown; input?: unknown }>(page: P): P {
  const before = Array.isArray(page?.before) ? page.before.map(item => asOlder(item?.figure) ?? item) : undefined
  const { parts, ...input } = (page?.input ?? {}) as { parts?: unknown }
  const said = page?.kind === 'text' && Array.isArray(parts)
  if (!said && !before?.some((item, i) => item !== (page.before as unknown[])[i])) return page
  return { ...page, ...(before ? { before } : {}), ...(said ? { input: { ...input, body: saysOf({ parts }) } } : {}) }
}
