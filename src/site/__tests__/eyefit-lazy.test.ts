import { describe, expect, it } from 'vitest'
import { POUR_TESTS, decalageDesYeux } from '../sema/bloub/eyefit'
import { EXPRESSIONS } from '../sema/bloub/expressions'
import { SHAPES } from '../sema/bloub/skins'
import { STATES } from '../sema/bloub/states'

describe('eye fit table', () => {
  it('gives, entry by entry on demand, the same offsets as the full table', () => {
    const table = POUR_TESTS.batir()
    for (const forme of SHAPES) {
      const par = table.get(forme.radii)!
      for (const def of STATES) {
        for (const expr of [null, 'not-an-expression', ...EXPRESSIONS.map(e => e.id)]) {
          const expected = !def.baseBody
            ? { x: 0, y: 0 }
            : par.get(`${def.id}|${expr ?? ''}`) ?? par.get(`${def.id}|`) ?? { x: 0, y: 0 }
          expect(decalageDesYeux(forme.radii, def.id, expr)).toEqual(expected)
        }
      }
    }
  })

  it('corrects nothing for an unknown shape or none', () => {
    expect(decalageDesYeux(null, STATES[0]!.id, null)).toEqual({ x: 0, y: 0 })
    expect(decalageDesYeux([1, 2, 3], STATES[0]!.id, null)).toEqual({ x: 0, y: 0 })
  })
})
