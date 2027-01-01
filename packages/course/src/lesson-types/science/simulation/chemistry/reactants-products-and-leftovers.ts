import { count, counted, oneOf, type Inside, type Simulation } from '../../../core/simulation/define.js'

const start = (place: number, says: string) => count(0, 8, says, ({ model }, many) => { model.reactionProperty.value.reactants[place].quantityProperty.value = many }, { look: ({ model }) => model.reactionProperty.value.reactants[place].quantityProperty.value })
const end = (of: 'products' | 'leftovers', place: number, says: string) => counted(0, 8, says, ({ model }) => model.reactionProperty.value[of][place].quantityProperty.value)

export const reactantsProductsAndLeftovers: Simulation = {
  title: 'Reactants, Products and Leftovers',
  file: { version: '1.3.3', sha256: 'dfba39f0829323bf9b03304873ccde13e19d9bed0d78dfcc90fb830066055686' },
  about: ['reactant', 'product', 'chemical reaction', 'conservation of mass', 'balancing equation', 'chemical equation'],
  shows: 'how much of each reactant is used and what is left over',
  screens: {
    sandwiches: {
      n: 1, title: 'Sandwiches',
      opens: '2 slices of bread and 1 of cheese make a sandwich, with none of either yet. Raise each and see the leftovers',
      set: {
        bread: start(0, 'the number of slices of bread to begin with'),
        cheese: start(1, 'the number of slices of cheese to begin with'),
      },
      tells: { made: end('products', 0, 'the number of sandwiches made'), 'bread-left': end('leftovers', 0, 'the number of slices of bread left over'), 'cheese-left': end('leftovers', 1, 'the number of slices of cheese left over') },
    },
    molecules: {
      n: 2, title: 'Molecules',
      opens: '2 hydrogen and 1 oxygen make 2 water, with none of either yet. Raise each and see the leftovers; ammonia and methane are beside it',
      set: {
        reaction: oneOf({ water: '0', ammonia: '1', methane: '2' }, 'the reaction (H2 and O2 to water, N2 and H2 to ammonia, or methane and O2 burning)', ({ model }, place) => { model.reactionProperty.value = model.reactions[Number(place)] }, ({ model }) => String(model.reactions.indexOf(model.reactionProperty.value))),
        first: start(0, 'the amount of the first reactant'),
        second: start(1, 'the amount of the second reactant'),
      },
      tells: { made: end('products', 0, 'the number of molecules made'), 'first-left': end('leftovers', 0, 'the amount of the first reactant left over'), 'second-left': end('leftovers', 1, 'the amount of the second reactant left over') },
    },
  },
}
