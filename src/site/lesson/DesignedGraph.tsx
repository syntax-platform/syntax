// The graphs designed for Curves in Motion. Each is a plot like any a course can carry, with nothing of its own.
import { useMemo, useState } from 'react'
import { plotInput, type PlotInput } from '@syntax-platform/course'
import { EMPTY_ANSWER } from '../course/pageTypes'
import { Plot } from './parts/plot/PlotPage'

const trip = { prompt: 'Drag the point.', grid: false }

const GRAPHS = {
  'cm-1': {
    ...trip,
    caption: '{D.x} along the line',
    x: { min: 0, max: 10 }, y: { min: -1, max: 2 },
    points: [{ name: 'D', label: 'distance', x: 4, y: 0, drag: 'x', step: 0.5 }],
    shapes: [{ shape: 'segment', of: [[0, 0], 'D'] }],
  },
  'cm-2': {
    ...trip,
    caption: '{S.y} in 2, average speed {S.y / 2}',
    x: { min: 0, max: 8 }, y: { min: 0, max: 14 },
    points: [{ name: 'S', label: 'speed', x: 2, y: 10, drag: 'y', step: 2 }],
    shapes: [{ shape: 'segment', of: [[0, 0], 'S'] }],
  },
  'cm-3': {
    ...trip,
    caption: 'Rises {R.y} for the same step across',
    x: { min: 0, max: 8 }, y: { min: 0, max: 8 },
    points: [{ name: 'R', label: 'rise', x: 4, y: 4, drag: 'y', step: 1 }],
    shapes: [{ shape: 'segment', of: [[0, 0], [4, 2]], color: 'gray' }, { shape: 'segment', of: [[0, 0], 'R'] }],
  },
  'cm-4': {
    ...trip,
    caption: 'The peak is at {P.x}',
    x: { min: 0, max: 8 }, y: { min: -1, max: 6 },
    points: [{ name: 'P', label: 'peak', x: 4, y: 4, drag: 'x', step: 1 }],
    shapes: [{ shape: 'segment', of: [[0, 0], 'P'] }, { shape: 'segment', of: ['P', [8, 0]] }],
  },
  'cm-5': {
    ...trip,
    caption: 'Area {T.x * 2}, the distance',
    x: { min: 0, max: 10 }, y: { min: -1, max: 4 },
    points: [{ name: 'T', label: 'area', x: 4, y: 2, drag: 'x', step: 1 }],
    shapes: [{ shape: 'polygon', of: [[0, 0], ['T.x', 0], 'T', [0, 2]] }],
  },
  'cm-6': {
    ...trip,
    caption: 'The speed goes from 1 to {S.y}',
    x: { min: 0, max: 8 }, y: { min: 0, max: 7 },
    points: [{ name: 'S', label: 'speed', x: 6, y: 4, drag: 'y', step: 1 }],
    shapes: [{ shape: 'segment', of: [[0, 1], 'S'] }],
  },
  'cm-7': {
    ...trip,
    caption: 'The path bends {B.y} high',
    x: { min: 0, max: 8 }, y: { min: -1, max: 6 },
    points: [{ name: 'B', label: 'bend', x: 4, y: 3, drag: 'y', step: 1 }],
    shapes: [{ shape: 'segment', of: [[0, 0], 'B'] }, { shape: 'segment', of: ['B', [8, 0]] }],
  },
  'cm-8': {
    ...trip,
    caption: 'One trip, {D.x} along the path',
    x: { min: 0, max: 8 }, y: { min: -1, max: 5 },
    curves: [{ name: 'path', formula: 'min(3x / 4, 5 - x / 2)' }],
    points: [{ name: 'D', label: 'distance', x: 4, y: 3, on: 'path', step: 1 }],
  },
}

export function DesignedGraph({ id }: { id: keyof typeof GRAPHS }) {
  const input = useMemo<PlotInput>(() => plotInput.parse(GRAPHS[id]), [id])
  const [answer, setAnswer] = useState(EMPTY_ANSWER)
  return <Plot input={input} context={{ answer, setAnswer }} />
}
