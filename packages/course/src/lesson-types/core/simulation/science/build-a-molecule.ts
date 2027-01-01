import { type Simulation } from '../define.js'

export const buildAMolecule: Simulation = {
  title: 'Build a Molecule',
  file: { version: '1.0.23', sha256: '9796baf83e895997913c4b34355e29da562e01fee01603ef76eb1fa57d6f37a9' },
  about: ['molecule', 'molecular', 'compound', 'covalent', 'chemical formula'],
  shows: 'atoms joining into the molecules a formula names',
  screens: {
    single: {
      n: 1, title: 'Single',
      opens: 'hydrogen and oxygen atoms in bowls, and five molecules to make, water first. Drag atoms together',
    },
    multiple: {
      n: 2, title: 'Multiple',
      opens: 'atoms in bowls and goals of several molecules, two carbon dioxide first. Drag atoms together',
    },
    playground: {
      n: 3, title: 'Playground',
      opens: 'bowls of hydrogen, oxygen, carbon, nitrogen and chlorine, and no goal. Drag atoms together',
    },
  },
}
