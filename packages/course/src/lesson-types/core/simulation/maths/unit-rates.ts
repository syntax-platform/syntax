import { count, type Simulation } from '../define.js'

export const unitRates: Simulation = {
  title: 'Unit Rates',
  file: { version: '1.1.3', sha256: '20c1097c0603fc22a320db82cdbe86377f5cabdd6f1c76c67322a40867c2eb96' },
  about: ['unit rate', 'rate', 'ratio', 'proportion'],
  shows: 'prices and speeds as so much for each one',
  screens: {
    shopping: {
      n: 1, title: 'Shopping',
      opens: 'oranges, a scale and a price for what is on it. Put bags on and fill in the double number line',
    },
    lab: {
      n: 2, title: 'Shopping Lab',
      opens: 'apples at a rate you set, 1 dollar for 1. Change the rate and put some on the scale',
    },
    racing: {
      n: 3, title: 'Racing Lab',
      opens: 'a car at 50 miles in 2 hours and a flag at 150 miles. Change the rate and press go',
      set: {
        miles: count(5, 200, 'miles of the red car', ({ model }, miles) => { model.car1.rate.numeratorProperty.value = miles }),
        hours: count(1, 10, 'in so many hours', ({ model }, hours) => { model.car1.rate.denominatorProperty.value = hours }),
      },
    },
  },
}
