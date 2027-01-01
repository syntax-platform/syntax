import { count, counted, measured, oneOf, type Inside, type Simulation } from '../../../core/simulation/define.js'

const shop = ({ model }: Inside) => model.categoryProperty.value.shoppingSceneProperty.value
const FRUIT = ['apples', 'lemons', 'oranges', 'pears']
const fruit = oneOf(Object.fromEntries(FRUIT.map(name => [name, name])), 'the fruit that is sold', ({ model }, name) => { const sold = model.categoryProperty.value; sold.shoppingSceneProperty.value = sold.shoppingScenes[FRUIT.indexOf(name)] })
const items = counted(0, 50, 'the number on the scale', inside => shop(inside).scale.quantityProperty.value)
const cost = measured(0, 100, 'the cost of what is on the scale', inside => shop(inside).scale.costProperty.value, { unit: ' dollars' })

export const unitRates: Simulation = {
  title: 'Unit Rates',
  file: { version: '1.1.3', sha256: '20c1097c0603fc22a320db82cdbe86377f5cabdd6f1c76c67322a40867c2eb96' },
  about: ['unit rate', 'rate', 'ratio', 'proportion'],
  shows: 'prices and speeds as so much for each one',
  screens: {
    shopping: {
      n: 1, title: 'Shopping',
      opens: 'apples, a scale and a price for what is on it: 1 dollar for 2 apples, 1 for 4 lemons, 3 for 4 oranges, 2 for 5 pears. Put bags on and fill in the double number line',
      starts: { fruit: 'apples' },
      set: { fruit },
      tells: { items, cost },
    },
    lab: {
      n: 2, title: 'Shopping Lab',
      opens: 'apples at a rate you set, 1 dollar for 1. Change the rate and put some on the scale',
      tells: { items, cost, 'for-one': measured(0, 20, 'the cost of one', inside => shop(inside).rate.unitRateProperty.value, { unit: ' dollars' }) },
    },
    racing: {
      n: 3, title: 'Racing Lab',
      opens: 'a car at 50 miles in 2 hours and a flag at 150 miles. Change the rate and press go',
      set: {
        miles: count(5, 200, 'the distance of the red car', ({ model }, miles) => { model.car1.rate.numeratorProperty.value = miles }, { look: ({ model }) => model.car1.rate.numeratorProperty.value, unit: ' miles' }),
        hours: count(1, 10, 'the time of the red car', ({ model }, hours) => { model.car1.rate.denominatorProperty.value = hours }, { look: ({ model }) => model.car1.rate.denominatorProperty.value, unit: ' hours' }),
      },
      tells: { speed: measured(0, 200, 'the speed of the red car', ({ model }) => model.car1.rate.unitRateProperty.value, { unit: ' miles an hour' }) },
    },
  },
}
