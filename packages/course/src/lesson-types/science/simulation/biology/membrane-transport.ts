import { count, counted, type Simulation } from '../../../core/simulation/define.js'

const put = (solute: string, called: string, side: 'outside' | 'inside') => count(0, 50, `the number of ${called} ${side} the cell`, ({ model }, many) => { if (many) model.addSolutes(solute, side, many) }, { look: ({ model }) => model[`${side}SoluteCountProperties`][solute].value })
const both = (solute: string, name: string, called: string) => ({ [`${name}-outside`]: put(solute, called, 'outside'), [`${name}-inside`]: put(solute, called, 'inside') })
const gases = { ...both('oxygen', 'oxygen', 'oxygen molecules'), ...both('carbonDioxide', 'carbon-dioxide', 'carbon dioxide molecules') }
const ions = { ...both('sodiumIon', 'sodium', 'sodium ions'), ...both('potassiumIon', 'potassium', 'potassium ions') }
const glucose = both('glucose', 'glucose', 'glucose molecules')

const tells = { channels: counted(0, 7, 'the number of channels and pumps in the membrane', ({ model }) => model.transportProteinCountProperty.value) }

export const membraneTransport: Simulation = {
  title: 'Membrane Transport',
  file: { version: '1.0.3', sha256: '76b5b7bc9ee445032bed2600a87156b3d266076c94159619c6d76599f0197f8b' },
  about: ['diffusion', 'osmosis', 'cell membrane', 'active transport', 'cell'],
  shows: 'particles crossing a cell membrane, on their own, through channels, or pumped with energy',
  screens: {
    simple: {
      n: 1, title: 'Simple Diffusion',
      opens: 'a cell membrane with nothing round it. Add oxygen, carbon dioxide, ions or glucose outside or inside, and see which cross',
      set: {
        ...gases,
        ...ions,
        ...glucose,
      },
    },
    facilitated: {
      n: 2, title: 'Facilitated Diffusion',
      opens: 'a membrane with channels to drag in for sodium and potassium. Add the ions, then a channel',
      set: {
        ...ions,
      },
      tells,
    },
    active: {
      n: 3, title: 'Active Transport',
      opens: 'a membrane with pumps to drag in. Add sodium, potassium and ATP',
      set: {
        ...ions,
        ...glucose,
      },
      tells,
    },
    playground: {
      n: 4, title: 'Playground',
      opens: 'a membrane with every channel and pump',
      set: {
        ...gases,
        ...ions,
        ...glucose,
      },
      tells,
    },
  },
}
