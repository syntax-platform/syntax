// Science (Ontario SNC2D for now). It has no notation of its own to check yet: its words are checked as words, and a
// unit's own vocabulary is taught by its directions.
import { registerSubject } from './subject.js'

export const science = registerSubject({
  key: 'science',
  pages: [['passage', 'interpret evidence in a source'], ['keypad', 'calculate a measurement'], ['put-in-order', 'trace a process'], ['match-pairs', 'connect evidence to a cause'], ['fill-gaps', 'complete a relationship'], ['choose-one', 'predict an observation']],
  special: ['activation energy', 'aerobic', 'anaerobic', 'ATP', 'NADPH', 'NADP', 'catalyst', 'chlorophyll', 'chloroplast', 'covalent', 'diffusion', 'electronegativity', 'enzyme', 'equilibrium', 'glucose', 'homeostasis', 'inertia', 'ion', 'ionic', 'isotope', 'meiosis', 'mitochondria', 'mitosis', 'molecule', 'momentum', 'organelle', 'osmosis', 'oxidation', 'photolysis', 'photon', 'polymer', 'reactant', 'reagent', 'stomata', 'stroma', 'substrate', 'thylakoid', 'transpiration', 'turgor', 'valence', 'vector', 'voltage', 'xylem', 'phloem'],
  known: level => (level === 'professional' || level === 'advanced' || level === 'university' ? ['activation energy', 'aerobic', 'anaerobic', 'ATP', 'NADPH', 'NADP', 'catalyst', 'chlorophyll', 'chloroplast', 'covalent', 'diffusion', 'electronegativity', 'enzyme', 'equilibrium', 'glucose', 'homeostasis', 'inertia', 'ion', 'ionic', 'isotope', 'meiosis', 'mitochondria', 'mitosis', 'molecule', 'momentum', 'organelle', 'osmosis', 'oxidation', 'photolysis', 'photon', 'polymer', 'reactant', 'reagent', 'stomata', 'stroma', 'substrate', 'thylakoid', 'transpiration', 'turgor', 'valence', 'vector', 'voltage', 'xylem', 'phloem'] : level === 'high-school' || level === 'intermediate' ? ['chlorophyll', 'glucose', 'molecule', 'voltage'] : []),
})
