import { count, onOff, type Simulation } from '../define.js'

const hold = (particle: 'proton' | 'neutron' | 'electron', most: number) => count(0, most, `how many ${particle}s are in the atom already`, ({ model }, many) => {
  model.adjustParticleCountInAtom(particle, many)
  for (const one of [...model.nucleons, ...model.electrons]) one.moveImmediatelyToDestination()
})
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
        charge: onOff('the net charge is shown', ({ view }, on) => { view.netChargeAccordionBox.expandedProperty.value = on }),
        mass: onOff('the mass number is shown', ({ view }, on) => { view.massNumberAccordionBox.expandedProperty.value = on }),
      },
    },
    symbol: {
      n: 2, title: 'Symbol',
      opens: 'an empty atom beside its symbol. Drag particles in and watch the mass number, the charge and the atomic number change',
      set: {
        ...atom,
      },
    },
  },
}
