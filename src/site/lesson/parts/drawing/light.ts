// What a sentence beside the drawing speaks of stays as it is, and the rest goes quieter. Nothing moves for it.
import { partsOf, type Lights, type Lit, type Thing } from '@syntax-platform/course'

/** Left out where no sentences stand beside it, and null while nothing is spoken of. */
export type Spoken = Lights | null | undefined
/** For anything that can go quieter: its class says that it changes softly. */
export const quietly = (lights: Spoken, lit: boolean) => (lights === undefined ? {} : { 'data-part': '', 'data-quiet': lights && !lit ? '' : undefined })
export const partQuiet = (lights: Spoken, part: object) => quietly(lights, !!lights?.has(part))
/** Whether one line, piece or column of a part is spoken of. */
export const lineLit = (lit: Lit | undefined, ...lines: number[]) => lit === true || (!!lit && 'lines' in lit && lines.some(line => lit.lines.includes(line)))
/** For the lines and pieces inside a part. Where the whole part is quiet, they are not quiet once more. */
export const inside = (lights: Spoken, lit: Lit | undefined, ...lines: number[]) => quietly(lit ? lights : lights && null, lineLit(lit, ...lines))
/** Whether a block or anything inside it is spoken of. */
export const holdsLit = (lights: Spoken, thing: Thing): boolean => !!lights && [...partsOf([thing])].some(part => lights.has(part) || (part.type === 'bars' && part.bars.some(bar => lights.has(bar))) || (part.type === 'beam' && part.weights.some(weight => lights.has(weight))))
