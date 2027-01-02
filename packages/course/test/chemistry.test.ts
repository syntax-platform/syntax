import { describe, expect, it } from 'vitest'
import { chemistryAloud, chemistryDrawn } from '../src/parts/core/chemistry.js'

const upright = (latex: string) => chemistryDrawn(latex) !== latex

describe('chemistry in maths', () => {
  it.each(['2H_2 + O_2 \\to 2H_2O', 'H_2O', 'CO_2', 'C_6H_{12}O_6', 'NaCl', 'Ca(OH)_2', 'CH_4 + 2O_2 \\rightarrow CO_2 + 2H_2O', 'Na^+', 'SO_4^{2-}', 'O_2', '\\mark{2}H_2 + O_2 \\to 2H_2O', 'HCl(aq) + NaOH(aq) \\to NaCl(aq) + H_2O(l)'])('%s stands upright', latex => {
    expect(upright(latex)).toBe(true)
  })
  it.each(['x_1 + x_2', 'P_1V_1 = P_2V_2', 'P_2V_2', 'PV', 'F_2', 'I_2', 'V = IR', 'y = 2x + 1', 'A \\to B', 'B \\to C', 'C', '2', 'x \\to 3', 'K^2', 'S_n', 'B(2, 3)', '(3, 7)', 'F = ma'])('%s stays maths', latex => {
    expect(upright(latex)).toBe(false)
  })
  it('takes the way chemists write it', () => {
    expect(chemistryDrawn('\\ce{2H2 + O2 -> 2H2O}')).toBe('\\mathrm{2H_{2} + O_{2} \\to  2H_{2}O}')
    expect(chemistryDrawn('\\ce{SO4^2-}')).toBe('\\mathrm{SO_{4}^{2-}}')
    expect(chemistryDrawn('\\ce{Na+ + Cl-}')).toBe('\\mathrm{Na^{+} + Cl^{-}}')
  })
  it('is read letter by letter', () => {
    expect(chemistryAloud('2H_2 + O_2 \\to 2H_2O')).toBe('2 H 2 plus O 2 gives 2 H 2 O')
    expect(chemistryAloud('\\ce{NaCl}')).toBe('N A C L')
    expect(chemistryAloud('y = 2x')).toBeNull()
  })
})
