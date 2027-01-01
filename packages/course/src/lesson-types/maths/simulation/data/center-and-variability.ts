import { counted, list, measured, onOff, type Inside, type Simulation } from '../../../core/simulation/define.js'

const data = list(1, 15, 30, 'how far each ball went, such as [3, 4, 4, 5, 9]', ({ model }, metres) => model.selectedSceneModelProperty.value.setDataPoints([...metres]))
const shown = (label: string, says: string) => onOff(says, ({ tick }, on) => tick(label, on))
const read = (name: string) => ({ model }: Inside): number | null => model.selectedSceneModelProperty.value[`${name}Property`].value ?? null
const balls = counted(0, 30, 'the number of balls', read('numberOfDataPoints'))
const middle = measured(1, 15, 'the median', read('medianValue'))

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
        'show-median': shown('Median', 'the median is marked'),
      },
      tells: { balls, median: middle },
    },
    'mean-and-median': {
      n: 2, title: 'Mean & Median',
      opens: 'a player and no kicks yet, on a number line from 1 to 15 metres. Press Kick 5, tick Mean and Median, then drag one point',
      set: {
        data,
        'show-mean': shown('Mean', 'the mean is marked'),
        'show-median': shown('Median', 'the median is marked'),
      },
      tells: { balls, median: middle, mean: measured(1, 15, 'the mean', read('meanValue'), { near: 0.05 }) },
    },
    variability: {
      n: 3, title: 'Variability',
      opens: 'a player and no kicks yet, on a number line from 1 to 15 metres. Press Kick 5, then tick Range; four players kick differently',
      set: {
        data,
      },
      tells: {
        balls,
        range: counted(0, 14, 'the range', read('rangeValue')),
        iqr: measured(0, 14, 'the interquartile range', read('iqrValue')),
        mad: measured(0, 7, 'the mean absolute deviation', read('madValue'), { near: 0.05 }),
      },
    },
  },
}
