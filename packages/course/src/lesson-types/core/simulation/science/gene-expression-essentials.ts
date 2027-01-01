import { type Simulation } from '../define.js'

export const geneExpressionEssentials: Simulation = {
  title: 'Gene Expression Essentials',
  file: { version: '1.0.34', sha256: '37d31ba11bf75e7c04ca973db0e6dcafe6b9dcfe73f80b8059eed9fe18cbbcc0' },
  about: ['gene', 'dna', 'protein', 'transcription', 'translation'],
  shows: 'a cell reading a gene and making a protein from it',
  screens: {
    expression: {
      n: 1, title: 'Expression',
      opens: 'a strand of DNA with one gene, and a toolbox. Drag RNA polymerase and transcription factors onto the gene, then a ribosome onto the RNA',
    },
  },
}
