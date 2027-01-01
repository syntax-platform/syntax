import { counted, measured, type Simulation } from '../../../core/simulation/define.js'

export const curveFitting: Simulation = {
  title: 'Curve Fitting',
  file: { version: '1.0.18', sha256: '44c041ce6ce6293622d0674eb5a18a599acff51d9b98518980f38d6180b0b367' },
  about: ['line of best fit', 'curve of best fit', 'regression', 'scatter plot'],
  shows: 'a curve fitted to points the learner places, and how far off it is',
  screens: {
    fit: {
      n: 1, title: 'Curve Fitting',
      opens: 'an empty graph and a bowl of points. Drag points on, then tick Curve',
      tells: {
        points: counted(0, 50, 'the number of points', ({ model }) => model.points.length),
        degree: counted(1, 3, 'the degree of the curve', ({ model }) => model.orderProperty.value),
        'r-squared': measured(0, 1, 'r squared', ({ model }) => (model.points.length > model.orderProperty.value ? model.curve.rSquaredProperty.value : null), { near: 0.02 }),
      },
    },
  },
}
