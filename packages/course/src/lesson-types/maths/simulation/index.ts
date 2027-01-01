// Simulations for maths: a line, a balance or a set of data that is changed until it shows what was worked out.
import { simulationFor } from '../../core/simulation/index.js'
import { areaModelAlgebra } from './algebra/area-model-algebra.js'
import { equalityExplorer } from './algebra/equality-explorer.js'
import { equalityExplorerTwoVariables } from './algebra/equality-explorer-two-variables.js'
import { functionBuilder } from './algebra/function-builder.js'
import { centerAndVariability } from './data/center-and-variability.js'
import { curveFitting } from './data/curve-fitting.js'
import { leastSquaresRegression } from './data/least-squares-regression.js'
import { plinkoProbability } from './data/plinko-probability.js'
import { quadrilateral } from './geometry/quadrilateral.js'
import { trigTour } from './geometry/trig-tour.js'
import { graphingLines } from './graphs/graphing-lines.js'
import { graphingQuadratics } from './graphs/graphing-quadratics.js'
import { proportionPlayground } from './number/proportion-playground.js'
import { unitRates } from './number/unit-rates.js'

export const mathsSimulation = simulationFor({
  kind: 'maths-simulation',
  name: 'Maths Simulation',
  purpose: 'The learner works a value out on paper, then changes a line, a balance or a set of data until it has that value.',
  simulations: {
    // Graphs
    'graphing-lines': graphingLines,
    'graphing-quadratics': graphingQuadratics,
    // Algebra
    'equality-explorer': equalityExplorer,
    'equality-explorer-two-variables': equalityExplorerTwoVariables,
    'area-model-algebra': areaModelAlgebra,
    'function-builder': functionBuilder,
    // Geometry
    'trig-tour': trigTour,
    quadrilateral,
    // Data
    'center-and-variability': centerAndVariability,
    'least-squares-regression': leastSquaresRegression,
    'curve-fitting': curveFitting,
    'plinko-probability': plinkoProbability,
    // Number
    'unit-rates': unitRates,
    'proportion-playground': proportionPlayground,
  },
  example: {
    prompt: 'Make the line half as steep. Move only the yellow point.',
    name: 'graphing-lines',
    screen: 'slope',
    set: { x1: 0, y1: 0, x2: 2, y2: 6 },
    steps: ['Work out the slope now: how far up, divided by how far across.', 'Work out half of that.', 'Drag the yellow point to where the slope is that.'],
    goal: { x1: 0, y1: 0, slope: 1.5 },
    hint: 'Up 6 over 2 across is a slope of 3.',
    why: 'The slope was 6 over 2, which is 3. Half of 3 is 1.5, which is up 3 over 2.',
  },
  advice: '"goal" also holds what may not change: here, where the other point stands.',
})
