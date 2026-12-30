// Science (Ontario SNC2D for now). It has no notation of its own to check yet: its words are checked as words, and a
// unit's own vocabulary is taught by its directions.
import { registerSubject } from './subject.js'

export const science = registerSubject({
  key: 'science',
  pages: [['plot', 'draw or move a ray, a line or a point on a diagram, checked where it lands'], ['passage', 'interpret evidence in a source'], ['keypad', 'calculate a measurement'], ['put-in-order', 'trace a process'], ['match-pairs', 'connect evidence to a cause'], ['fill-gaps', 'complete a relationship'], ['choose-one', 'predict an observation']],
  firstTry: 'a diagram they move or mark (plot), or a quick prediction of what they will see, before any term is named',
  ending: 'a new diagram or case the learner has not seen: they draw or place what the rule predicts (plot), work out the value (keypad), and say which rule or reference they used (choose-one). Feedback names the mistake each wrong answer comes from.',
  special: ['activation energy', 'aerobic', 'anaerobic', 'ATP', 'NADPH', 'NADP', 'catalyst', 'chlorophyll', 'chloroplast', 'covalent', 'diffusion', 'electronegativity', 'enzyme', 'equilibrium', 'glucose', 'homeostasis', 'inertia', 'ion', 'ionic', 'isotope', 'meiosis', 'mitochondria', 'mitosis', 'molecule', 'momentum', 'organelle', 'osmosis', 'oxidation', 'photolysis', 'photon', 'polymer', 'reactant', 'reagent', 'stomata', 'stroma', 'substrate', 'thylakoid', 'transpiration', 'turgor', 'valence', 'vector', 'voltage', 'xylem', 'phloem'],
  known: level => (level === 'professional' || level === 'advanced' || level === 'university' ? ['activation energy', 'aerobic', 'anaerobic', 'ATP', 'NADPH', 'NADP', 'catalyst', 'chlorophyll', 'chloroplast', 'covalent', 'diffusion', 'electronegativity', 'enzyme', 'equilibrium', 'glucose', 'homeostasis', 'inertia', 'ion', 'ionic', 'isotope', 'meiosis', 'mitochondria', 'mitosis', 'molecule', 'momentum', 'organelle', 'osmosis', 'oxidation', 'photolysis', 'photon', 'polymer', 'reactant', 'reagent', 'stomata', 'stroma', 'substrate', 'thylakoid', 'transpiration', 'turgor', 'valence', 'vector', 'voltage', 'xylem', 'phloem'] : level === 'high-school' || level === 'intermediate' ? ['chlorophyll', 'glucose', 'molecule', 'voltage'] : []),
})
