// The balance of the two Equality Explorers.
import { count, type Setting } from '../define.js'

/** So many of one thing on a pan. `place` is where it stands among the things under that pan. */
export const pan = (side: 'left' | 'right', place: number, what: string): Setting => count(-9, 9, `${what} on the ${side}`, ({ model, names }, many) => {
  const scene = model.sceneProperty.value
  const maker = scene[`${side}TermCreators`][place]
  const put = (of: object, cell: number) => maker.putTermOnPlate(maker.createTerm(of), cell)
  if (many && maker.combineLikeTermsEnabled) {
    const all = new names.phetcommon.Fraction(many, 1)
    put({ coefficient: all, constantValue: all, diameter: maker.plate.grid.cellHeight }, maker.likeTermsCell)
  } else for (let i = 0; i < Math.abs(many); i++) put({ sign: Math.sign(many) }, maker.plate.getBestEmptyCell(maker.positivePosition))
  // The pans have gone up or down, and what stands on them goes with them.
  for (const { plate, termsOnPlate } of scene.allTermCreators) for (const term of termsOnPlate) term.positionProperty.value = plate.getPositionOfCell(plate.getCellForTerm(term))
})
export const valueOf = (place: number, letter: string): Setting => count(-40, 40, `the value of ${letter}`, ({ model }, value) => { model.sceneProperty.value.variables[place].valueProperty.value = value })
