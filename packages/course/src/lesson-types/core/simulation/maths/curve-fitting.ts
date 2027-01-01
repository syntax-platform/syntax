import { type Simulation } from '../define.js'

export const curveFitting: Simulation = {
  title: 'Curve Fitting',
  file: { version: '1.0.18', sha256: '44c041ce6ce6293622d0674eb5a18a599acff51d9b98518980f38d6180b0b367' },
  about: ['line of best fit', 'curve of best fit', 'regression', 'scatter plot'],
  shows: 'a curve fitted to points the learner places, and how far off it is',
  screens: {
    fit: {
      n: 1, title: 'Curve Fitting',
      opens: 'an empty graph and a bowl of points. Drag points on, then tick Curve',
    },
  },
}
