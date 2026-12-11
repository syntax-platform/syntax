// Copied from syntax src/site/lesson/parts/keypad/index.ts for the Canvas course renderer. Keep it identical to its source.
// The kind and its drawing, as one part a lesson can place. This file does not bring the maths
// library with it: a page plays questions that were checked, and worked out, in authoring.ts.
import type { Part } from '../core/view'
import { keypadEntry } from './declaration'
import type { KeypadInput, KeypadState } from './declaration'
import { KeypadView } from './KeypadView'

export const keypadPart: Part<KeypadInput, KeypadState> = { kind: keypadEntry, View: KeypadView }
export { keypadEntry, keypadJsonSchema, KeypadInput, keysOf, padRows } from './declaration'
export type { KeypadInPlay, KeypadState, KeypadValue, Worked } from './declaration'
export { examples } from './examples'
