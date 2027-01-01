import { list, oneOf, type Simulation } from '../define.js'

export const balancingChemicalEquations: Simulation = {
  title: 'Balancing Chemical Equations',
  file: { version: '1.2.26', sha256: '47e463dc6f43f779f0d75f185ba23ad2cb572113ca34660697731a760cba712b' },
  about: ['balancing', 'balanced', 'chemical equation', 'conservation of mass'],
  shows: 'the atoms on both sides of a reaction, counted as the numbers in front change',
  screens: {
    introduction: {
      n: 1, title: 'Introduction',
      opens: 'nitrogen and hydrogen making ammonia, every number 0. Raise the numbers until the atoms match; water and methane are beside it',
      set: {
        reaction: oneOf({ ammonia: '0', water: '1', methane: '2' }, 'the reaction: N2 + H2 to NH3, H2O to H2 + O2, or CH4 + O2 to CO2 + H2O', ({ model }, place) => { model.equationProperty.value = model.choices[Number(place)].equation }),
        numbers: list(0, 3, 4, 'the numbers in front, from left to right', ({ model }, numbers) => {
          const { reactants, products } = model.equationProperty.value
          for (const [i, one] of [...reactants, ...products].entries()) one.userCoefficientProperty.value = numbers[i] ?? 0
        }),
      },
    },
  },
}
