// The kind and its drawing, as one part a lesson can place.
import type { Part } from '../core/view'
import { ChooseOneView } from './ChooseOneView'
import { chooseOne } from './declaration'
import type { ChooseOneInput, ChooseOneState } from './declaration'

export const chooseOnePart: Part<ChooseOneInput, ChooseOneState> = { kind: chooseOne, View: ChooseOneView }
export { chooseOne, chooseOneJsonSchema, ChooseOneInput } from './declaration'
export type { ChooseOneState } from './declaration'
export { examples } from './examples'
