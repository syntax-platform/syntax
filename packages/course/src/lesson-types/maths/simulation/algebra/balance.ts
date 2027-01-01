// The balance of the two Equality Explorers.
import { count, isSo, measured, type Inside, type Thing } from '../../../core/simulation/define.js'

/** So many of one thing on a pan. `place` is where it stands among the things under that pan. */
export const pan = (side: 'left' | 'right', place: number, what: string): Thing => count(-9, 9, `the number of ${what} on the ${side}`, ({ model, names }, many) => {
  const scene = model.sceneProperty.value
  const maker = scene[`${side}TermCreators`][place]
  const put = (of: object, cell: number) => maker.putTermOnPlate(maker.createTerm(of), cell)
  if (many && maker.combineLikeTermsEnabled) {
    const all = new names.phetcommon.Fraction(many, 1)
    put({ coefficient: all, constantValue: all, diameter: maker.plate.grid.cellHeight }, maker.likeTermsCell)
  } else for (let i = 0; i < Math.abs(many); i++) put({ sign: Math.sign(many) }, maker.plate.getBestEmptyCell(maker.positivePosition))
  // The pans have gone up or down, and what stands on them goes with them.
  for (const { plate, termsOnPlate } of scene.allTermCreators) for (const term of termsOnPlate) term.positionProperty.value = plate.getPositionOfCell(plate.getCellForTerm(term))
}, { look: ({ model }) => {
  const maker = model.sceneProperty.value[`${side}TermCreators`][place]
  if (maker.combineLikeTermsEnabled) return (maker.sumCoefficientsOnPlate?.() ?? maker.sumConstantsOnPlate()).value
  return [...maker.termsOnPlate].reduce((all: number, { sign }: { sign: number }) => all + sign, 0)
} })
export const valueOf = (place: number, letter: string): Thing => count(-40, 40, `the value of ${letter}`, ({ model }, value) => { model.sceneProperty.value.variables[place].valueProperty.value = value }, { look: ({ model }) => model.sceneProperty.value.variables[place].valueProperty.value })

const scale = ({ model }: Inside) => model.sceneProperty.value.scale
/** What the balance itself shows. */
export const BALANCE = {
  balanced: isSo('the two sides are equal', inside => scale(inside).relationalOperatorProperty.value === '='),
  'left-value': measured(-400, 400, 'the value of the left side', inside => scale(inside).leftPlate.weightProperty.value.value),
  'right-value': measured(-400, 400, 'the value of the right side', inside => scale(inside).rightPlate.weightProperty.value.value),
}
