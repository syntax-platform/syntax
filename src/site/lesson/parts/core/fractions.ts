const FRACTION = /^([-\u2212]?)(?:(\d{1,3}) )?(\d{1,3}) ?\/ ?(\d{1,3})$/
const NUMBER = /^[-\u2212]?[\d.,]+ ?%?$/
const FORMULA = /^\$[^$]+\$$/

/** Written as a fraction, so it may be drawn as one. A screen reader reads the drawing as "1 2", so it is given the words. */
export const isFraction = (label: string) => FRACTION.test(label.trim())

/** Answers with "1/2" among them, with that drawn as one number over the other. Only where every answer is a number or
 *  a formula: among words "24/7" or "9/11" is a name. */
export function stacked(labels: readonly string[]): readonly string[] {
  const said = labels.map(label => label.trim())
  if (!said.some(label => FRACTION.test(label))) return labels
  if (!said.every(label => FRACTION.test(label) || NUMBER.test(label) || FORMULA.test(label))) return labels
  return labels.map((label, i) => {
    const [, sign, whole = '', over, under] = FRACTION.exec(said[i]!) ?? []
    return over ? `$${sign ? '-' : ''}${whole}\\frac{${over}}{${under}}$` : label
  })
}
