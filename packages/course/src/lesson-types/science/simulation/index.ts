// Simulations for science: light, atoms, reactions and living things, changed until they show what was worked out.
import { simulationFor } from '../../core/simulation/index.js'
import { diffusion } from './biology/diffusion.js'
import { geneExpressionEssentials } from './biology/gene-expression-essentials.js'
import { membraneTransport } from './biology/membrane-transport.js'
import { naturalSelection } from './biology/natural-selection.js'
import { acidBaseSolutions } from './chemistry/acid-base-solutions.js'
import { balancingChemicalEquations } from './chemistry/balancing-chemical-equations.js'
import { buildAMolecule } from './chemistry/build-a-molecule.js'
import { buildAnAtom } from './chemistry/build-an-atom.js'
import { phScale } from './chemistry/ph-scale.js'
import { reactantsProductsAndLeftovers } from './chemistry/reactants-products-and-leftovers.js'
import { statesOfMatterBasics } from './chemistry/states-of-matter-basics.js'
import { greenhouseEffect } from './climate/greenhouse-effect.js'
import { moleculesAndLight } from './climate/molecules-and-light.js'
import { bendingLight } from './physics/bending-light.js'
import { colorVision } from './physics/color-vision.js'
import { geometricOptics } from './physics/geometric-optics.js'

export const scienceSimulation = simulationFor({
  kind: 'science-simulation',
  name: 'Science Simulation',
  purpose: 'The learner works out what will happen, or how much is needed, then sets it up and sees whether it does.',
  simulations: {
    // Physics
    'bending-light': bendingLight,
    'geometric-optics': geometricOptics,
    'color-vision': colorVision,
    // Climate
    'greenhouse-effect': greenhouseEffect,
    'molecules-and-light': moleculesAndLight,
    // Chemistry
    'reactants-products-and-leftovers': reactantsProductsAndLeftovers,
    'balancing-chemical-equations': balancingChemicalEquations,
    'build-an-atom': buildAnAtom,
    'build-a-molecule': buildAMolecule,
    'ph-scale': phScale,
    'acid-base-solutions': acidBaseSolutions,
    'states-of-matter-basics': statesOfMatterBasics,
    // Biology
    diffusion,
    'membrane-transport': membraneTransport,
    'natural-selection': naturalSelection,
    'gene-expression-essentials': geneExpressionEssentials,
  },
  example: {
    prompt: 'Aim the laser so that the light in the glass is 30° from the dashed line.',
    name: 'bending-light',
    screen: 'tools',
    set: { below: 'glass', angle: 30, angles: true, laser: true },
    hide: ['materials', 'tools'],
    steps: ['Glass has an index of 1.5, so $\\sin(\\text{air}) = 1.5 \\times \\sin(\\text{glass})$.', 'Put 30° in for the glass, and work out the angle in the air.', 'Drag the laser there.'],
    goal: { 'angle-under': 30 },
    hint: '1.5 × sin(30°) is 0.75. Which angle has that sine?',
    why: 'sin(30°) is 0.5, and 1.5 times that is 0.75. The angle with that sine is about 49°, so the light is nearer the dashed line in the glass than in the air.',
  },
  advice: 'Hide what the steps do not use, and "set" what stays the same, so that one thing is left to change.',
})
