// SPDX-License-Identifier: AGPL-3.0-or-later
// Undo and redo of the course core's edits. Each edit returns the call that undoes it, so the history
// holds calls, never copies of the course: one step per change, and a new change clears what was undone.
import type { CourseDoc, OpCall } from '@syntax-platform/course'
import { editCourse } from '../flow/edits'

export interface History {
  done: readonly OpCall[]
  undone: readonly OpCall[]
}

export const EMPTY_HISTORY: History = { done: [], undone: [] }

/** The most steps kept. Older ones fall off the end. */
const KEEP = 200

export type Step = { ok: true; doc: CourseDoc; history: History } | { ok: false; say: string }

/** Applies a change and remembers how to take it back. */
export function change(doc: CourseDoc, history: History, call: OpCall): Step {
  const result = editCourse(doc, call)
  if (!result.ok) return { ok: false, say: result.say }
  return { ok: true, doc: result.course, history: { done: [...history.done, result.undo].slice(-KEEP), undone: [] } }
}

/** Takes back the last change. */
export function undo(doc: CourseDoc, history: History): Step | null {
  const call = history.done.at(-1)
  if (!call) return null
  const result = editCourse(doc, call)
  if (!result.ok) return { ok: false, say: result.say }
  return { ok: true, doc: result.course, history: { done: history.done.slice(0, -1), undone: [...history.undone, result.undo] } }
}

/** Makes the last change taken back again. */
export function redo(doc: CourseDoc, history: History): Step | null {
  const call = history.undone.at(-1)
  if (!call) return null
  const result = editCourse(doc, call)
  if (!result.ok) return { ok: false, say: result.say }
  return { ok: true, doc: result.course, history: { done: [...history.done, result.undo], undone: history.undone.slice(0, -1) } }
}
