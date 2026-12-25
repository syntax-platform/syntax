import { z } from 'zod'
import { findAll } from '../parts/core/code.js'
import type { PartName, PartsOf } from './parts.js'

/** Syntax runs it, so what stands beside its lines and on its screen is always what it really does. */
export const ProgramFigure = z.strictObject({
  type: z.literal('program'),
  language: z.literal('python'),
  code: z.string().min(1).max(500, 'Keep the program under 500 characters.').describe('The whole program. It prints something, and asks for nothing.'),
}).describe('A small program as it stands once it has run, with its values beside its lines and its screen under it.')
export type ProgramFigure = z.infer<typeof ProgramFigure>

const lineAt = (code: string, at: number) => code.slice(0, at).split('\n').length

/** The lines a part speaks of, counted from 1. A piece that stands there more than once is every one of them, unless `nth` picks one. */
export function linesOfPart(code: string, { on, nth }: PartName): number[] {
  const found = findAll(code, on)
  return [...new Set((nth === undefined ? found : found.slice(nth - 1, nth)).flatMap(({ from, to }) => {
    const first = lineAt(code, from)
    return Array.from({ length: lineAt(code, to - 1) - first + 1 }, (_, i) => first + i)
  }))]
}

/** Any piece of a program is a name in it. */
export const programParts: PartsOf<ProgramFigure> = {
  names: ({ code }) => code.split('\n').map(line => line.trim()).filter(Boolean),
  times: ({ code }, on) => findAll(code, on).length,
  inWords({ code }, part) {
    const lines = linesOfPart(code, part)
    return `${lines.length === 1 ? 'Line' : 'Lines'} ${lines.join(', ')}: ${part.on}`
  },
}
