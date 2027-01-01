import { counted, type Simulation } from '../../../core/simulation/define.js'

const rabbits = (which: string, says: string) => counted(0, 1000, `the number of ${says}`, ({ model }) => model.bunnyCollection.liveBunnies.countsProperty.value[`${which}Count`])
const fur = { rabbits: rabbits('total', 'rabbits'), white: rabbits('whiteFur', 'white rabbits'), brown: rabbits('brownFur', 'brown rabbits'), generations: counted(0, 1000, 'the number of generations', ({ model }) => Math.floor(model.populationModel.timeInGenerationsProperty.value)) }

export const naturalSelection: Simulation = {
  title: 'Natural Selection',
  file: { version: '1.5.13', sha256: '8d702ec0d4703e5dc42c13797765ed9f789d913789212a063ee6d4147a89b97f' },
  about: ['natural selection', 'evolution', 'mutation', 'adaptation'],
  shows: 'a population of rabbits changing over generations, with mutations, food and predators',
  screens: {
    intro: {
      n: 1, title: 'Intro',
      opens: 'one white rabbit on brown ground. Press Add a Mate, add the brown fur mutation, then wolves or limited food, and read the graph',
      tells: fur,
    },
    lab: {
      n: 2, title: 'Lab',
      opens: 'one rabbit, with mutations for fur, ears and teeth. Press Add a Mate, add one, then wolves, tough food or limited food',
      tells: { ...fur, 'floppy-ears': rabbits('floppyEars', 'rabbits with floppy ears'), 'long-teeth': rabbits('longTeeth', 'rabbits with long teeth') },
    },
  },
}
