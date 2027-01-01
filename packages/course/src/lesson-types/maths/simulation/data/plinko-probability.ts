import { amount, count, counted, measured, type Simulation } from '../../../core/simulation/define.js'

const balls = counted(0, 10000, 'the number of balls that have landed', ({ model }) => model.histogram.landedBallsNumber)

export const plinkoProbability: Simulation = {
  title: 'Plinko Probability',
  file: { version: '1.1.34', sha256: '65407d3d385e54a3d15115a5e71d9cb9aa71e8dd88c9cbd2b78a05e8346dde38' },
  about: ['probability', 'binomial distribution', 'normal distribution'],
  shows: 'balls falling left or right by chance, and the shape many of them make',
  screens: {
    intro: {
      n: 1, title: 'Intro',
      opens: 'a board of pegs and no balls yet. Press the green button to drop 1, 10 or all',
      tells: { balls },
    },
    lab: {
      n: 2, title: 'Lab',
      opens: 'a board of 12 rows, an even chance, and a graph. Change the rows or the chance, then drop balls',
      set: {
        rows: count(1, 26, 'the number of rows', ({ model }, rows) => { model.numberOfRowsProperty.value = rows }, { look: ({ model }) => model.numberOfRowsProperty.value }),
        chance: amount(0, 1, 'the chance of going right at each peg', ({ model }, chance) => { model.probabilityProperty.value = chance }, { look: ({ model }) => model.probabilityProperty.value }),
      },
      tells: { balls, average: measured(0, 26, 'the average', ({ model }) => (model.histogram.landedBallsNumber ? model.histogram.average : null), { near: 0.1 }) },
    },
  },
}
