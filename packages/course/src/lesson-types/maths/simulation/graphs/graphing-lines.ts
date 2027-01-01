import { count, measured, type Inside, type Simulation } from '../../../core/simulation/define.js'

const through = (model: Inside['model'], x1: number, y1: number, x2: number, y2: number) => {
  const { constructor: Line, color } = model.interactiveLineProperty.value
  model.interactiveLineProperty.value = new Line(x1, y1, x2, y2, color)
}
const end = (place: 'x1' | 'y1' | 'x2' | 'y2', says: string) => count(-10, 10, says, ({ model }, to) => {
  const { x1, y1, x2, y2 } = Object.assign({ ...model.interactiveLineProperty.value }, { [place]: to })
  through(model, x1, y1, x2, y2)
}, { look: ({ model }) => model.interactiveLineProperty.value[place] })
const rise = count(-10, 10, 'the rise', ({ model }, rise) => { const { x1, y1, x2 } = model.interactiveLineProperty.value; through(model, x1, y1, x2, y1 + rise) }, { look: ({ model }) => model.interactiveLineProperty.value.rise })
const run = count(1, 10, 'the run', ({ model }, run) => { const { x1, y1, y2 } = model.interactiveLineProperty.value; through(model, x1, y1, x1 + run, y2) }, { look: ({ model }) => model.interactiveLineProperty.value.run })
/** The whole line goes up or across, and stays as steep. */
const moved = (along: 'x' | 'y', says: string) => count(-10, 10, says, ({ model }, to) => {
  const { x1, y1, x2, y2 } = model.interactiveLineProperty.value
  const [across, up] = along === 'x' ? [to - x1, 0] : [0, to - y1]
  through(model, x1 + across, y1 + up, x2 + across, y2 + up)
}, { look: ({ model }) => model.interactiveLineProperty.value[`${along}1`] })
const slope = measured(-20, 20, 'the slope', ({ model }) => { const { rise, run } = model.interactiveLineProperty.value; return run ? rise / run : null }, { near: 0.005 })
const crossing = measured(-200, 200, 'the y-intercept', ({ model }) => { const { x1, y1, rise, run } = model.interactiveLineProperty.value; return run ? y1 - (rise / run) * x1 : null }, { near: 0.005 })

export const graphingLines: Simulation = {
  title: 'Graphing Lines',
  file: { version: '1.4.6', sha256: 'c71829af19f619d9518ba322c0ef1189835513ee36d8a47bc2076ded12988624' },
  about: ['line', 'linear', 'slope', 'y-intercept', 'rise over run', 'slope-intercept'],
  shows: 'a line through two points that can be moved, and its slope and intercept',
  screens: {
    slope: {
      n: 1, title: 'Slope',
      opens: 'the line through (1, 2) and (3, 4), its rise and run marked. Drag either point and read the slope',
      set: {
        x1: end('x1', 'the x of the first point'),
        y1: end('y1', 'the y of the first point'),
        x2: end('x2', 'the x of the second point'),
        y2: end('y2', 'the y of the second point'),
      },
      tells: { slope },
    },
    'slope-intercept': {
      n: 2, title: 'Slope-Intercept',
      opens: 'y = 2/3 x + 1, its rise and run marked. Drag the points or change the numbers in the equation',
      set: {
        rise,
        run,
        intercept: moved('y', 'the y-intercept'),
      },
      tells: { slope },
    },
    'point-slope': {
      n: 3, title: 'Point-Slope',
      opens: 'y - 2 = 3/4 (x - 1), its rise and run marked. Drag the point or change the numbers',
      set: {
        rise,
        run,
        x1: moved('x', 'the x of the point'),
        y1: moved('y', 'the y of the point'),
      },
      tells: { slope, intercept: crossing },
    },
  },
}
