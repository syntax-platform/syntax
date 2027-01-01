import type { Simulations } from '../define.js'
import { acidBaseSolutions } from './acid-base-solutions.js'
import { balancingChemicalEquations } from './balancing-chemical-equations.js'
import { bendingLight } from './bending-light.js'
import { buildAMolecule } from './build-a-molecule.js'
import { buildAnAtom } from './build-an-atom.js'
import { colorVision } from './color-vision.js'
import { diffusion } from './diffusion.js'
import { geneExpressionEssentials } from './gene-expression-essentials.js'
import { geometricOptics } from './geometric-optics.js'
import { greenhouseEffect } from './greenhouse-effect.js'
import { membraneTransport } from './membrane-transport.js'
import { moleculesAndLight } from './molecules-and-light.js'
import { naturalSelection } from './natural-selection.js'
import { phScale } from './ph-scale.js'
import { reactantsProductsAndLeftovers } from './reactants-products-and-leftovers.js'
import { statesOfMatterBasics } from './states-of-matter-basics.js'

export const SCIENCE_SIMULATIONS: Simulations = {
  'bending-light': bendingLight,
  'geometric-optics': geometricOptics,
  'color-vision': colorVision,
  'greenhouse-effect': greenhouseEffect,
  'molecules-and-light': moleculesAndLight,
  'reactants-products-and-leftovers': reactantsProductsAndLeftovers,
  'balancing-chemical-equations': balancingChemicalEquations,
  'build-an-atom': buildAnAtom,
  'build-a-molecule': buildAMolecule,
  'ph-scale': phScale,
  'acid-base-solutions': acidBaseSolutions,
  'states-of-matter-basics': statesOfMatterBasics,
  diffusion,
  'membrane-transport': membraneTransport,
  'natural-selection': naturalSelection,
  'gene-expression-essentials': geneExpressionEssentials,
}
