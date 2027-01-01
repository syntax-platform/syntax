import { counted, measured, oneOf, onOff, type Inside, type Simulation } from '../../../core/simulation/define.js'

export const leastSquaresRegression: Simulation = {
  title: 'Least-Squares Regression',
  file: { version: '1.2.3', sha256: 'e29372b31b34aa844aa9701855b679bdc7cb80321943c62d0abce19ccaa62869' },
  about: ['regression', 'line of best fit', 'scatter plot', 'correlation'],
  shows: 'a line of best fit through scattered points, and how far each one is from it',
  screens: {
    fit: {
      n: 1, title: 'Least-Squares Regression',
      opens: 'an empty graph and a bowl of points. Drag points on, then set a line with a and b and tick Residuals; Best-Fit Line shows the true one',
      set: {
        data: oneOf({ 'height and shoe size': 'Height vs. Shoe Size', 'internet users': 'Internet Users vs. Time', 'life expectancy and TVs': 'Life Expectancy vs. TVs', 'temperature and latitude': 'Temperature (˚C) vs. Latitude' }, 'the points that are there', ({ model }, name) => { model.selectedDataSetProperty.value = model.dataSets.find((set: Inside['model']) => String(set.name?.value ?? set.name).includes(name)) }),
        'best-fit': onOff('the line of best fit is drawn', ({ model }, on) => { model.graph.bestFitLineVisibleProperty.value = on }),
      },
      tells: {
        points: counted(0, 50, 'the number of points', ({ model }) => model.graph.dataPointsOnGraph.length),
        slope: measured(-40, 40, 'the slope of My Line', ({ model }) => model.graph.slope(model.graph.angleProperty.value) * model.graph.slopeFactor, { near: 0.05 }),
        intercept: measured(-200, 200, 'the intercept of My Line', ({ model }) => model.graph.interceptProperty.value * model.graph.interceptFactor + model.graph.interceptOffset, { near: 0.5 }),
      },
    },
  },
}
