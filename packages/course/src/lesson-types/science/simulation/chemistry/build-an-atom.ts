import { count, counted, oneOf, onOff, type Simulation } from '../../../core/simulation/define.js'

const hold = (particle: 'proton' | 'neutron' | 'electron', most: number) => count(0, most, `the number of ${particle}s in the atom`, ({ model }, many) => {
  model.adjustParticleCountInAtom(particle, many)
  for (const one of [...model.nucleons, ...model.electrons]) one.moveImmediatelyToDestination()
}, { look: ({ model }) => model.atom[`${particle}CountProperty`].value })
/** By its number of protons. */
const ELEMENTS = ['none', 'hydrogen', 'helium', 'lithium', 'beryllium', 'boron', 'carbon', 'nitrogen', 'oxygen', 'fluorine', 'neon']
const tells = {
  element: oneOf(Object.fromEntries(ELEMENTS.slice(1).map(name => [name, name])), 'the element', undefined, ({ model }) => ELEMENTS[model.atom.protonCountProperty.value] ?? null),
  charge: counted(-10, 10, 'the charge', ({ model }) => model.atom.chargeProperty.value),
  'mass-number': counted(0, 23, 'the mass number', ({ model }) => model.atom.massNumberProperty.value),
}
const atom = { protons: hold('proton', 10), neutrons: hold('neutron', 13), electrons: hold('electron', 10) }

export const buildAnAtom: Simulation = {
  title: 'Build an Atom',
  file: { version: '1.8.4', sha256: 'f94d5f4f82bf289cfc180fd9d85181668ad3d0a1312a1da5bf93989e3bce4a7c' },
  about: ['atom', 'proton', 'neutron', 'electron', 'element', 'isotope', 'ion', 'periodic table', 'bohr'],
  shows: 'protons, neutrons and electrons making an element, its charge and its mass',
  screens: {
    atom: {
      n: 1, title: 'Atom',
      opens: 'an empty atom and bowls of protons, neutrons and electrons. Drag them in; the element shows on the periodic table',
      set: {
        ...atom,
        'show-charge': onOff('the net charge is shown', ({ view }, on) => { view.netChargeAccordionBox.expandedProperty.value = on }),
        'show-mass': onOff('the mass number is shown', ({ view }, on) => { view.massNumberAccordionBox.expandedProperty.value = on }),
      },
      tells,
    },
    symbol: {
      n: 2, title: 'Symbol',
      opens: 'an empty atom beside its symbol. Drag particles in and watch the mass number, the charge and the atomic number change',
      set: {
        ...atom,
      },
      tells,
    },
  },
}
