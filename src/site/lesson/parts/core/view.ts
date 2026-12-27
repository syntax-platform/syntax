// What a lesson type's drawing is given, and how a lesson type and its drawing travel together.
import type { ComponentType } from 'react'
import type { PageDoc } from '@syntax-platform/course'
import type { ActionCall, Kind, Standing } from '@syntax-platform/course/parts/core/contract'

export interface ViewProps<Input, State> {
  input: Input
  /** What stands before the question, for a drawing that takes its colours from it. */
  before?: PageDoc['before']
  state: State
  /** Where the problem stands, so the drawing can mark right, wrong and shown. */
  standing: Standing
  /** Ask for one of the lesson type's own actions. The player decides what it leads to. */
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
