import { oneOf, type Simulation } from '../define.js'

const substance = oneOf({ neon: 'NEON', argon: 'ARGON', oxygen: 'DIATOMIC_OXYGEN', water: 'WATER' }, 'what the particles are', ({ model, choose }, name) => choose(model.substanceProperty, name))

export const statesOfMatterBasics: Simulation = {
  title: 'States of Matter: Basics',
  file: { version: '1.2.21', sha256: 'e5f4d3697a52571191b4ce03ddd32410288d68abe240429eb8dcc6b37dcb5887' },
  about: ['particle', 'solid', 'liquid', 'gas', 'states of matter', 'melting', 'boiling'],
  shows: 'particles of a solid, a liquid and a gas as they are heated and cooled',
  screens: {
    states: {
      n: 1, title: 'States',
      opens: 'solid neon at 14 K in a box. Press Solid, Liquid or Gas, or heat and cool it; argon, oxygen and water are beside it',
      set: {
        substance,
        state: oneOf({ solid: 'SOLID', liquid: 'LIQUID', gas: 'GAS' }, 'its state', ({ model, names }, name) => model.setPhase(names.statesOfMatter.PhaseStateEnum[name])),
      },
    },
    changes: {
      n: 2, title: 'Phase Changes',
      opens: 'solid neon at 14 K in a closed box. Heat or cool it, press the lid down with the finger, pump more in',
      set: {
        substance,
      },
    },
  },
}
