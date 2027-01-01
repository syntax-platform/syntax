import { amount, measured, oneOf, type Inside, type Simulation } from '../../../core/simulation/define.js'

const KINDS = { 'strong acid': 'strongAcid', 'weak acid': 'weakAcid', 'strong base': 'strongBase', 'weak base': 'weakBase' }

const named = ({ model }: Inside) => ['water', ...Object.values(KINDS)].find(name => model[name] && model[name] === model.solutionProperty.value) ?? null
const ph = measured(0, 14, 'the pH', ({ model }) => model.pHProperty.value, { near: 0.1 })

export const acidBaseSolutions: Simulation = {
  title: 'Acid-Base Solutions',
  file: { version: '1.3.13', sha256: '6e71774cd87cfa59a86f896f49ca2380c89da28e32384dcc0a5ac451763cc673' },
  about: ['acid', 'base', 'ion', 'acid strength'],
  shows: 'strong and weak acids and bases, and the ions in them',
  screens: {
    intro: {
      n: 1, title: 'Intro',
      opens: 'water under a magnifier. Pick a strong or weak acid or base, dip the pH meter, paper or a light bulb',
      set: {
        solution: oneOf({ water: 'water', ...KINDS }, 'the solution in the beaker', ({ model }, name) => { model.solutionProperty.value = model[name] }, named),
        tool: oneOf({ 'ph meter': 'pHMeter', 'ph paper': 'pHPaper', 'light bulb': 'conductivityTester' }, 'the tool beside it', ({ view, choose }, name) => choose(view.viewProperties.toolModeProperty, name)),
      },
      tells: { ph },
    },
    'my-solution': {
      n: 2, title: 'My Solution',
      opens: 'a weak acid under a magnifier, 0.010 mol/L. Change how strong and how concentrated it is, or make it a base',
      set: {
        solution: oneOf(KINDS, 'the solution in the beaker', ({ model }, name) => { model.solutionProperty.value = model[name] }, named),
        concentration: amount(0.001, 1, 'the concentration', ({ model }, amount) => { model.concentrationProperty.value = amount }, { look: ({ model }) => model.concentrationProperty.value, unit: ' mol/L', near: 0.0005 }),
      },
      tells: { ph },
    },
  },
}
