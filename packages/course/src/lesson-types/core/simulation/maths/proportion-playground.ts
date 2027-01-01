import { count, type Simulation } from '../define.js'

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
        red: count(0, 20, 'round red beads', ({ model }, many) => { model.necklaceScene.leftNecklace.roundBeadCountProperty.value = many }),
        blue: count(0, 20, 'square blue beads', ({ model }, many) => { model.necklaceScene.leftNecklace.squareBeadCountProperty.value = many }),
      },
    },
  },
}
