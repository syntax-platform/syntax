import { counted, type Inside, type Simulation } from '../../../core/simulation/define.js'

const made = counted(0, 10, 'the number of molecules in the boxes', ({ model }) =>
  model.currentCollectionProperty.value.collectionBoxes.reduce((all: number, box: Inside['model']) => all + box.quantityProperty.value, 0))

export const buildAMolecule: Simulation = {
  title: 'Build a Molecule',
  file: { version: '1.0.23', sha256: '9796baf83e895997913c4b34355e29da562e01fee01603ef76eb1fa57d6f37a9' },
  about: ['molecule', 'molecular', 'compound', 'covalent', 'chemical formula'],
  shows: 'atoms joining into the molecules a formula names',
  screens: {
    single: {
      n: 1, title: 'Single',
      opens: 'hydrogen and oxygen atoms in bowls, and five molecules to make, water first. Drag atoms together, then the molecule into its box',
      tells: { made },
    },
    multiple: {
      n: 2, title: 'Multiple',
      opens: 'atoms in bowls and goals of several molecules, two carbon dioxide first. Drag atoms together, then each molecule into its box',
      tells: { made },
    },
  },
}
