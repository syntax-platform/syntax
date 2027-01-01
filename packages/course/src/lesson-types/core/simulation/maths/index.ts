import type { Simulations } from '../define.js'
import { areaModelAlgebra } from './area-model-algebra.js'
import { centerAndVariability } from './center-and-variability.js'
import { curveFitting } from './curve-fitting.js'
import { equalityExplorer } from './equality-explorer.js'
import { equalityExplorerTwoVariables } from './equality-explorer-two-variables.js'
import { functionBuilder } from './function-builder.js'
import { graphingLines } from './graphing-lines.js'
import { graphingQuadratics } from './graphing-quadratics.js'
import { leastSquaresRegression } from './least-squares-regression.js'
import { plinkoProbability } from './plinko-probability.js'
import { proportionPlayground } from './proportion-playground.js'
import { quadrilateral } from './quadrilateral.js'
import { trigTour } from './trig-tour.js'
import { unitRates } from './unit-rates.js'

export const MATHS_SIMULATIONS: Simulations = {
  'graphing-lines': graphingLines,
  'graphing-quadratics': graphingQuadratics,
  'equality-explorer': equalityExplorer,
  'equality-explorer-two-variables': equalityExplorerTwoVariables,
  'area-model-algebra': areaModelAlgebra,
  'function-builder': functionBuilder,
  'trig-tour': trigTour,
  quadrilateral,
  'center-and-variability': centerAndVariability,
  'least-squares-regression': leastSquaresRegression,
  'unit-rates': unitRates,
  'curve-fitting': curveFitting,
  'plinko-probability': plinkoProbability,
  'proportion-playground': proportionPlayground,
}
