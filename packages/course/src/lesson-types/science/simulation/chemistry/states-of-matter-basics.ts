import { measured, oneOf, type Simulation } from '../../../core/simulation/define.js'

const substance = oneOf({ neon: 'NEON', argon: 'ARGON', oxygen: 'DIATOMIC_OXYGEN', water: 'WATER' }, 'the substance', ({ model, choose }, name) => choose(model.substanceProperty, name), ({ model }) => model.substanceProperty.value.name)
const temperature = measured(0, 2000, 'the temperature', ({ model }) => model.getTemperatureInKelvin(), { unit: ' K', near: 3 })

export const statesOfMatterBasics: Simulation = {
  title: 'States of Matter: Basics',
  file: { version: '1.2.21', sha256: 'e5f4d3697a52571191b4ce03ddd32410288d68abe240429eb8dcc6b37dcb5887' },
  about: ['particle', 'solid', 'liquid', 'gas', 'states of matter', 'melting', 'boiling'],
  shows: 'particles of a solid, a liquid and a gas as they are heated and cooled',
  screens: {
    states: {
      n: 1, title: 'States',
      opens: 'solid neon at 14 K in a box. Press Solid, Liquid or Gas, or heat and cool it; argon, oxygen and water are beside it. As a solid, a liquid and a gas neon is at 14, 28 and 56 K, argon at 43, 86 and 189, oxygen at 27, 57 and 113, water at 146, 286 and 430',
      set: {
        substance,
        state: oneOf({ solid: 'SOLID', liquid: 'LIQUID', gas: 'GAS' }, 'its state', ({ model, names }, name) => model.setPhase(names.statesOfMatter.PhaseStateEnum[name])),
      },
      tells: { temperature },
    },
    changes: {
      n: 2, title: 'Phase Changes',
      opens: 'solid neon at 14 K in a closed box. Heat or cool it, press the lid down with the finger, pump more in',
      set: {
        substance,
      },
      tells: { temperature, pressure: measured(0, 2000, 'the pressure', ({ model }) => model.getModelPressure(), { near: 0.05 }) },
    },
  },
}
