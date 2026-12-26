// The tools as they were last left, and how much of the window the question has: the same on every paper.
import { useCallback, useState } from 'react'
import { readJson, writeText } from '../core/storage/device'
import { COLOURS, STEPS, type Colour } from './drawing/shapes'

export const TOOLS = ['move', 'pen', 'point', 'line', 'circle', 'axes', 'label', 'eraser'] as const
export type Tool = (typeof TOOLS)[number]

export interface Tools {
  tool: Tool
  colour: Colour
  /** The pen writes wide. */
  wide: boolean
  /** A line goes on past its ends. */
  whole: boolean
  dashed: boolean
  /** What one square of new axes counts for. */
  step: number
  /** A pen has been used here, so a finger or a hand on the paper may mean something else. */
  penSeen: boolean
  /** With a pen in use a finger moves the paper, unless it is told to draw. */
  fingerDraws: boolean
  /** The question's part of the window, in hundredths. */
  question: number
}

export const SPLIT = { least: 24, usual: 36, most: 60 } as const
const KEY = 'syntax.assignments.tools.v1'
const USUAL: Tools = { tool: 'pen', colour: 'ink', wide: false, whole: false, dashed: false, step: 1, penSeen: false, fingerDraws: true, question: SPLIT.usual }

function read(): Tools {
  const kept = readJson(KEY)
  if (!kept || typeof kept !== 'object') return USUAL
  const was = { ...USUAL, ...(kept as Partial<Tools>) }
  return {
    tool: TOOLS.includes(was.tool) ? was.tool : USUAL.tool,
    colour: COLOURS.includes(was.colour) ? was.colour : USUAL.colour,
    wide: was.wide === true,
    whole: was.whole === true,
    dashed: was.dashed === true,
    step: (STEPS as readonly number[]).includes(was.step) ? was.step : USUAL.step,
    penSeen: was.penSeen === true,
    fingerDraws: was.fingerDraws !== false,
    question: typeof was.question === 'number' && was.question >= SPLIT.least && was.question <= SPLIT.most ? was.question : USUAL.question,
  }
}

export type SetTools = (change: Partial<Tools>, keep?: boolean) => void

export function useTools(): [Tools, SetTools] {
  const [tools, setTools] = useState(read)
  const set = useCallback<SetTools>((change, keep = true) => setTools(was => {
    const next = { ...was, ...change }
    if (keep) writeText(KEY, JSON.stringify(next))
    return next
  }), [])
  return [tools, set]
}
