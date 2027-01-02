// What a course document is built on and imports nothing: its version, and the graphs that were designed by hand.
export const SCHEMA_VERSION = 1

export const DESIGNED_GRAPHS = {
  'cm-1': 'Distance over time: drag a point along the line',
  'cm-2': 'Average speed: distance over a stretch of time',
  'cm-3': 'Steeper curves: rise for the same step across',
  'cm-4': 'Turning points: drag the peak of a path',
  'cm-5': 'Area under a path',
  'cm-6': 'Acceleration',
  'cm-7': 'Curved trajectories',
  'cm-8': 'Putting motion together',
} as const

export type DesignedGraph = keyof typeof DESIGNED_GRAPHS
