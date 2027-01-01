import { amount, measured, oneOf, type Inside, type Simulation } from '../../../core/simulation/define.js'

/** PhET's short name for it, as it is in its list. */
const nameOf = (solute: Inside['model']): string | null => solute?.tandemName ?? null
const volume = measured(0, 1.2, 'the amount in the beaker', ({ model }) => model.solution.totalVolumeProperty.value, { unit: ' litres', near: 0.02 })
const ph = ({ model }: Inside): number | null => model.solution.pHProperty.value
const tells = { ph: measured(-1, 15, 'the pH', ph, { near: 0.1 }), volume }
const liquid = oneOf({ 'battery acid': 'batteryAcid', blood: 'blood', 'chicken soup': 'chickenSoup', coffee: 'coffee', 'drain cleaner': 'drainCleaner', 'hand soap': 'handSoap', milk: 'milk', 'orange juice': 'orangeJuice', soda: 'soda', water: 'water' }, 'the liquid in the beaker', ({ model, choose }, name) => choose(model.solution.soluteProperty, name), ({ model }) => nameOf(model.solution.soluteProperty.value))

export const phScale: Simulation = {
  title: 'pH Scale',
  file: { version: '1.7.3', sha256: 'd9be499a402f7369a55aa9f64ae48d8a7e54710d0348bc525589b95314b2b115' },
  about: ['ph', 'acid', 'base', 'neutralization', 'neutralisation', 'indicator'],
  shows: 'the pH of everyday liquids, and what water does to it',
  screens: {
    macro: {
      n: 1, title: 'Macro',
      opens: 'a beaker of water and a pH probe. Pick another liquid, drag the probe in, open the tap to add water',
      set: {
        liquid,
      },
      tells,
    },
    micro: {
      n: 2, title: 'Micro',
      opens: 'a beaker of water at pH 7 with its H3O+ and OH- on a scale. Pick another liquid or add water',
      set: {
        liquid,
      },
      tells,
    },
    'my-solution': {
      n: 3, title: 'My Solution',
      opens: 'half a litre at pH 7. Change the pH or drag H3O+ and OH- on their scale',
      set: {
        ph: amount(-1, 15, 'the pH', ({ model }, ph) => { model.solution.pHProperty.value = ph }, { look: ph, near: 0.1 }),
      },
      tells: { volume },
    },
  },
}
