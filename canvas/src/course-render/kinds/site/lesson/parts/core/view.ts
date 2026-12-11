// Copied from syntax src/site/lesson/parts/core/view.ts for the Canvas course renderer. Keep it identical to its source.
// What a kind's drawing is given, and how a kind and its drawing travel together.
import type { ComponentType } from 'react'
import type { ActionCall, Kind, Standing } from './contract'

export interface ViewProps<Input, State> {
  input: Input
  state: State
  /** Where the problem stands, so the drawing can mark right, wrong and shown. */
  standing: Standing
  /** Ask for one of the kind's own actions. The player decides what it leads to. */
  act(call: ActionCall): void
  /** The id to put on the question, so the problem is named by it. */
  promptId: string
  /** A name unique to this problem on the page, for native form controls. */
  name: string
}

export interface Part<Input, State> {
  kind: Kind<Input, State>
  View: ComponentType<ViewProps<Input, State>>
}
