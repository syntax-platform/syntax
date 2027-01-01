import { count, counted, sum, type Inside, type Simulation } from '../../../core/simulation/define.js'

type Terms = { coefficient: number; power: number }[]
const areaOf = ({ model }: Inside) => model.currentAreaProperty.value
/** The terms PhET has, as they are written: x^2 + 5x + 6. */
const written = (terms: Terms | undefined): string | null => terms?.length ? terms.map(({ coefficient, power }, i) => {
  const size = Math.abs(coefficient)
  const sign = coefficient < 0 ? (i ? ' - ' : '-') : i ? ' + ' : ''
  return `${sign}${size === 1 && power ? '' : size}${power ? 'x' : ''}${power > 1 ? `^${power}` : ''}`
}).join('') : null
/** Both parts of one side, once each has its number or term. */
const side = (place: 0 | 2) => (inside: Inside): Terms | undefined => {
  const parts = areaOf(inside).allPartitions.slice(place, place + 2).map((part: Inside['model']) => part.sizeProperty.value)
  return parts.every(Boolean) ? parts : undefined
}
const total = (inside: Inside): Terms | undefined => areaOf(inside).totalAreaProperty.value?.terms
const number = (terms: Terms | undefined) => (terms ? terms.reduce((all, { coefficient }) => all + coefficient, 0) : null)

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
        width: count(1, 20, 'the width', (inside, to) => { areaOf(inside).activeTotalProperties.horizontal.value = to }, { look: inside => areaOf(inside).activeTotalProperties.horizontal.value }),
        height: count(1, 20, 'the height', (inside, to) => { areaOf(inside).activeTotalProperties.vertical.value = to }, { look: inside => areaOf(inside).activeTotalProperties.vertical.value }),
      },
      tells: { area: counted(1, 400, 'the whole area', inside => number(total(inside))) },
    },
    generic: {
      n: 2, title: 'Generic',
      opens: 'an empty rectangle in four parts. Type a number for each side',
      tells: {
        width: counted(-198, 198, 'the whole width', inside => number(side(0)(inside))),
        height: counted(-198, 198, 'the whole height', inside => number(side(2)(inside))),
        area: counted(-39204, 39204, 'the whole area', inside => number(total(inside))),
      },
    },
    variables: {
      n: 3, title: 'Variables',
      opens: 'an empty rectangle in four parts. Type a term such as x or 3 for each side',
      tells: {
        width: sum('the whole width', inside => written(side(0)(inside))),
        height: sum('the whole height', inside => written(side(2)(inside))),
        area: sum('the whole area', inside => written(total(inside))),
      },
    },
  },
}
