import { count, type Simulation } from '../define.js'

export const areaModelAlgebra: Simulation = {
  title: 'Area Model Algebra',
  file: { version: '1.3.7', sha256: '04897017097798bc35433f8667fb2d26cde93b72b7440edaab97671c19431299' },
  about: ['expanding', 'factoring', 'factorising', 'area model', 'binomial', 'polynomial', 'distributive'],
  shows: 'multiplying expressions as the area of a rectangle cut into parts',
  screens: {
    explore: {
      n: 1, title: 'Explore',
      opens: 'a 10 by 10 square cut into 5 and 5. Drag its corner and the cut',
      set: {
        width: count(1, 20, 'how wide it is', ({ model }, to) => { model.currentAreaProperty.value.activeTotalProperties.horizontal.value = to }),
        height: count(1, 20, 'how high it is', ({ model }, to) => { model.currentAreaProperty.value.activeTotalProperties.vertical.value = to }),
      },
    },
    generic: {
      n: 2, title: 'Generic',
      opens: 'an empty rectangle in four parts. Type a number for each side',
    },
    variables: {
      n: 3, title: 'Variables',
      opens: 'an empty rectangle in four parts. Type a term such as x or 3 for each side',
    },
  },
}
