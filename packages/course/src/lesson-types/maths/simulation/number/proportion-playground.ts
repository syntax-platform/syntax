import { count, measured, type Inside, type Simulation } from '../../../core/simulation/define.js'

const beads = ({ model }: Inside) => model.necklaceScene.leftNecklace

export const proportionPlayground: Simulation = {
  title: 'Proportion Playground',
  file: { version: '1.0.31', sha256: '1b3924ad6d89a0a282323a24c12e8e591ef369cf61f0c703a7b905be6598f542' },
  about: ['ratio', 'proportion'],
  shows: 'two amounts kept in the same ratio, as beads, paint or a recipe',
  screens: {
    explore: {
      n: 1, title: 'Explore',
      opens: 'a necklace with no beads. Raise the red and the blue beads; paint, a table and apples are beside it',
      set: {
        red: count(0, 20, 'the number of round red beads', (inside, many) => { beads(inside).roundBeadCountProperty.value = many }, { look: inside => beads(inside).roundBeadCountProperty.value }),
        blue: count(0, 20, 'the number of square blue beads', (inside, many) => { beads(inside).squareBeadCountProperty.value = many }, { look: inside => beads(inside).squareBeadCountProperty.value }),
      },
      tells: {
        ratio: measured(0, 20, 'the number of red beads for each blue one', inside => { const { roundBeadCountProperty: red, squareBeadCountProperty: blue } = beads(inside); return blue.value ? red.value / blue.value : null }, { near: 0.005 }),
      },
    },
  },
}
