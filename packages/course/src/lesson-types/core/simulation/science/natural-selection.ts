import { type Simulation } from '../define.js'

export const naturalSelection: Simulation = {
  title: 'Natural Selection',
  file: { version: '1.5.13', sha256: '8d702ec0d4703e5dc42c13797765ed9f789d913789212a063ee6d4147a89b97f' },
  about: ['natural selection', 'evolution', 'mutation', 'adaptation'],
  shows: 'a population of rabbits changing over generations, with mutations, food and predators',
  screens: {
    intro: {
      n: 1, title: 'Intro',
      opens: 'one white rabbit on brown ground. Press Add a Mate, add the brown fur mutation, then wolves or limited food, and read the graph',
    },
    lab: {
      n: 2, title: 'Lab',
      opens: 'one rabbit, with mutations for fur, ears and teeth. Press Add a Mate, add one, then wolves, tough food or limited food',
    },
  },
}
