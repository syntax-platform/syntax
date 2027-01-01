import { list, onOff, type Simulation } from '../define.js'

const data = list(1, 15, 30, 'how far each ball went, such as [3, 4, 4, 5, 9]', ({ model }, metres) => model.selectedSceneModelProperty.value.setDataPoints([...metres]))
const shown = (label: string, says: string) => onOff(says, ({ tick }, on) => tick(label, on))

export const centerAndVariability: Simulation = {
  title: 'Center and Variability',
  file: { version: '1.2.3', sha256: 'c084114a7d0e16328adc1506cea37c9cec73d851e334e55073236634b81a0883' },
  about: ['median', 'mean', 'average', 'spread', 'standard deviation', 'statistics', 'interquartile range'],
  shows: 'the median, the mean and the spread of a set of data as its points move',
  screens: {
    median: {
      n: 1, title: 'Median',
      opens: 'a player and no kicks yet, on a number line from 1 to 15 metres. Press Kick 5, then tick Sort Data and Median',
      set: {
        data,
        sorted: shown('Sort Data', 'the numbers are in order'),
        median: shown('Median', 'the median is marked'),
      },
    },
    'mean-and-median': {
      n: 2, title: 'Mean & Median',
      opens: 'a player and no kicks yet, on a number line from 1 to 15 metres. Press Kick 5, tick Mean and Median, then drag one point',
      set: {
        data,
        mean: shown('Mean', 'the mean is marked'),
        median: shown('Median', 'the median is marked'),
      },
    },
    variability: {
      n: 3, title: 'Variability',
      opens: 'a player and no kicks yet, on a number line from 1 to 15 metres. Press Kick 5, then tick Range; four players kick differently',
      set: {
        data,
      },
    },
  },
}
