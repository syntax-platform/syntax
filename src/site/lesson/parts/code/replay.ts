// A recorded program, ready to be shown: one frame for each line that ran, with what that line did already done.
import type { Told } from './steps'

export interface Held { name: string; value: string }
export interface Frame {
  line: number
  /** What stands beside a line: the name it set last, with its value. */
  beside: Record<number, Held>
  /** How often the loop has started its lines again, 0 before the first time. */
  turn: number
  /** What each name holds once the line has run. */
  values: Record<string, string>
  printed: string[]
}
export interface Replay {
  frames: Frame[]
  turns: number
  loop: number | null
  /** The first and the last line inside the loop. */
  inside: [number, number] | null
}

const linesOf = (text: string) => (text ? text.replace(/\n$/, '').split('\n') : [])
export const LOOP = /^\s*(?:for|while)\b/

export function replayOf(code: string, told: Told): Replay {
  const lines = code.split('\n')
  const { steps } = told
  const loop = steps.find(step => LOOP.test(lines[step.line - 1] ?? ''))?.line ?? null
  // The line of the loop runs once more than its turns, to find that there is nothing left. A program cut off never does.
  const visits = steps.filter(step => step.line === loop).length
  const turns = Math.max(0, told.last ? visits - 1 : visits)
  const at = new Map<string, number>()
  let turn = 0
  const frames = steps.map((step, i): Frame => {
    const next = steps[i + 1]
    const values = next?.values ?? told.last ?? step.values
    if (step.line === loop) turn += 1
    for (const [name, value] of Object.entries(values)) if (step.values[name] !== value) at.set(name, step.line)
    return {
      line: step.line, turn: Math.min(turn, turns), values, printed: linesOf(next?.printed ?? told.printed),
      beside: Object.fromEntries([...at].flatMap(([name, line]) => (name in values ? [[line, { name, value: values[name]! }]] : []))),
    }
  })
  const deep = (line: string) => line.length - line.trimStart().length
  let end = loop ?? 0
  while (loop && end < lines.length && (!lines[end]!.trim() || deep(lines[end]!) > deep(lines[loop - 1]!))) end += 1
  return { frames, turns, loop, inside: loop && end > loop ? [loop + 1, end] : null }
}

/** What changes from one run of the loop to the next, and the frame at which each run ends. */
export interface Turns { ends: number[]; names: { name: string; values: string[] }[] }
const MOST_NAMES = 3
const LONGEST_VALUE = 10

/** A loop that prints less often than it runs hides what it does, so each run is told. Nothing where it is seen already. */
export function turnsOf({ frames, turns, inside }: Replay): Turns | null {
  if (turns < 2 || !inside || (frames.at(-1)?.printed.length ?? 0) >= turns) return null
  const ends = Array.from({ length: turns }, () => -1)
  frames.forEach(({ turn, line }, i) => { if (line >= inside[0] && line <= inside[1]) ends[turn - 1] = i })
  if (ends.includes(-1)) return null
  const names = Object.keys(frames[ends.at(-1)!]!.values).map(name => ({ name, values: ends.map(end => frames[end]!.values[name] ?? '') }))
    .filter(({ values }) => new Set(values).size > 1 && values.every(value => value.length <= LONGEST_VALUE)).slice(0, MOST_NAMES)
  return names.length ? { ends, names } : null
}

const [EACH, SLOW, BEAT, ALL] = [350, 200, 130, 2300]
const MIDDLE = 1200

/** The runs between the first and the last, where there are too many to follow each line. */
export const isMiddle = ({ frames, turns }: Replay, at: number) => frames.length * SLOW > ALL && turns > 2 && frames[at]!.turn > 1 && frames[at]!.turn < turns

/** When each frame begins, and at the end when all is over, in ms. The first run and the last go line by line, because
 *  that is where one too few or too many is seen. Each run between them is one beat: all its lines at once. */
export function beatsOf(replay: Replay): number[] {
  const { frames, turns } = replay
  const each = Math.min(EACH, ALL / Math.max(1, frames.length))
  const cut = frames.some((_, i) => isMiddle(replay, i))
  const beat = Math.min(BEAT, MIDDLE / Math.max(1, turns - 2))
  const slow = cut ? Math.min(SLOW, 1600 / frames.filter((_, i) => !isMiddle(replay, i)).length) : each
  let now = 0
  const beats = frames.map((frame, i) => {
    if (!isMiddle(replay, i)) { now += slow; return now - slow }
    const from = now
    if (frames[i + 1]?.turn !== frame.turn) now += beat
    return from
  })
  return [...beats, now]
}
