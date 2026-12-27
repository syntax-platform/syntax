// The lesson type and its drawing, as one part a lesson can place. This file does not bring the maths
// library with it: a page plays questions that were checked, and worked out, in authoring.ts.
import type { Part } from '../core/view'
import { keypadEntry } from '@syntax-platform/course/parts/keypad/declaration'
import type { KeypadInput, KeypadState } from '@syntax-platform/course/parts/keypad/declaration'
import { KeypadView } from './KeypadView'

export const keypadPart: Part<KeypadInput, KeypadState> = { kind: keypadEntry, View: KeypadView }
export { keypadEntry, KeypadInput } from '@syntax-platform/course/parts/keypad/declaration'
export type { KeypadState } from '@syntax-platform/course/parts/keypad/declaration'

