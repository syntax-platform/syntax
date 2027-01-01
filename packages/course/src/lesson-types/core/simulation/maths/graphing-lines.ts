import { count, type Inside, type Simulation } from '../define.js'

const through = (model: Inside['model'], x1: number, y1: number, x2: number, y2: number) => {
  const { constructor: Line, color } = model.interactiveLineProperty.value
  model.interactiveLineProperty.value = new Line(x1, y1, x2, y2, color)
}
const end = (place: 'x1' | 'y1' | 'x2' | 'y2', says: string) => count(-10, 10, says, ({ model }, to) => {
  const { x1, y1, x2, y2 } = Object.assign({ ...model.interactiveLineProperty.value }, { [place]: to })
  through(model, x1, y1, x2, y2)
})
const rise = count(-10, 10, 'how far the line goes up over its run', ({ model }, rise) => { const { x1, y1, x2 } = model.interactiveLineProperty.value; through(model, x1, y1, x2, y1 + rise) })
const run = count(1, 10, 'how far it goes across', ({ model }, run) => { const { x1, y1, y2 } = model.interactiveLineProperty.value; through(model, x1, y1, x1 + run, y2) })
/** The whole line goes up or across, and stays as steep. */
const moved = (along: 'x' | 'y', says: string) => count(-10, 10, says, ({ model }, to) => {
  const { x1, y1, x2, y2 } = model.interactiveLineProperty.value
  const [across, up] = along === 'x' ? [to - x1, 0] : [0, to - y1]
  through(model, x1 + across, y1 + up, x2 + across, y2 + up)
})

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
        x1: end('x1', 'x of the first point'),
        y1: end('y1', 'y of the first point'),
        x2: end('x2', 'x of the second point'),
        y2: end('y2', 'y of the second point'),
      },
    },
    'slope-intercept': {
      n: 2, title: 'Slope-Intercept',
      opens: 'y = 2/3 x + 1, its rise and run marked. Drag the points or change the numbers in the equation',
      set: {
        rise,
        run,
        intercept: moved('y', 'where the line crosses the y-axis'),
      },
    },
    'point-slope': {
      n: 3, title: 'Point-Slope',
      opens: 'y - 2 = 3/4 (x - 1), its rise and run marked. Drag the point or change the numbers',
      set: {
        rise,
        run,
        x1: moved('x', 'x of the point'),
        y1: moved('y', 'y of the point'),
      },
    },
  },
}
