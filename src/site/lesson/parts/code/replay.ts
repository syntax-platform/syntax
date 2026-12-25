// A recorded program, ready to be shown: one frame for each line that ran, with what that line did already done.
import type { Told } from './steps'

export interface Held { name: string; value: string }
export interface Frame {
  line: number
  /** What stands beside a line: the name it set last, with its value. */
  beside: Record<number, Held>
  /** How often the loop has started its lines again, 0 before the first time. */
  turn: number
  printed: string[]
}
export interface Replay { frames: Frame[]; turns: number; loop: number | null }

const linesOf = (text: string) => (text ? text.replace(/\n$/, '').split('\n') : [])
export const LOOP = /^\s*(?:for|while)\b/

export function replayOf(code: string, told: Told): Replay {
  const lines = code.split('\n')
  const { steps } = told
  const loop = steps.find(step => LOOP.test(lines[step.line - 1] ?? ''))?.line ?? null
  // The line of the loop runs once more than its turns, to find that there is nothing left. A program cut off never does.
  const visits = steps.filter(step => step.line === loop).length
  const turns = Math.max(0, told.last ? visits - 1 : visits)
  // A name that only counts the loop and is read nowhere else says nothing a learner needs.
  const quiet = new Set([...new Set(steps.flatMap(step => Object.keys(step.values)))].filter(name => (code.match(new RegExp(`\\b${name}\\b`, 'g')) ?? []).length < 2))
  const at = new Map<string, number>()
  let turn = 0
  const frames = steps.map((step, i): Frame => {
    const next = steps[i + 1]
    const values = next?.values ?? told.last ?? step.values
    if (step.line === loop) turn += 1
    for (const [name, value] of Object.entries(values)) if (step.values[name] !== value && !quiet.has(name)) at.set(name, step.line)
    return {
      line: step.line, turn: Math.min(turn, turns), printed: linesOf(next?.printed ?? told.printed),
      beside: Object.fromEntries([...at].flatMap(([name, line]) => (name in values ? [[line, { name, value: values[name]! }]] : []))),
    }
  })
  return { frames, turns, loop }
}

const [EACH, SLOW, ALL] = [350, 230, 1900]
/** When each frame begins, and at the end when all is over, in ms. The first turn can be followed; the rest is quick. */
export function beatsOf({ frames, loop }: Replay): number[] {
  const count = frames.length
  if (count * EACH <= ALL) return Array.from({ length: count + 1 }, (_, i) => i * EACH)
  const again = frames.findIndex((frame, i) => frame.line === loop && frames.slice(0, i).some(one => one.line === loop))
  const slow = Math.min(again < 0 ? 4 : again, 5)
  const quick = (ALL - slow * SLOW) / (count - slow)
  return Array.from({ length: count + 1 }, (_, i) => (i <= slow ? i * SLOW : slow * SLOW + (i - slow) * quick))
}
