import { counted, isSo, list, oneOf, type Inside, type Simulation } from '../../../core/simulation/define.js'

const terms = ({ model }: Inside) => { const { reactants, products } = model.equationProperty.value; return [...reactants, ...products] }
const inFront = (place: number, which: string) => counted(0, 3, `the number in front of the ${which} formula`, inside => terms(inside)[place]?.userCoefficientProperty.value ?? null)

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
        reaction: oneOf({ ammonia: '0', water: '1', methane: '2' }, 'the reaction (N2 + H2 to NH3, H2O to H2 + O2, or CH4 + O2 to CO2 + H2O)', ({ model }, place) => { model.equationProperty.value = model.choices[Number(place)].equation }, ({ model }) => String(model.choices.findIndex(({ equation }: Inside['model']) => equation === model.equationProperty.value))),
        numbers: list(0, 3, 4, 'the numbers in front, from left to right', (inside, numbers) => {
          for (const [i, one] of terms(inside).entries()) one.userCoefficientProperty.value = numbers[i] ?? 0
        }),
      },
      tells: {
        balanced: isSo('the equation is balanced', ({ model }) => model.equationProperty.value.balancedProperty.value),
        first: inFront(0, 'first'), second: inFront(1, 'second'), third: inFront(2, 'third'), fourth: inFront(3, 'fourth'),
      },
    },
  },
}
