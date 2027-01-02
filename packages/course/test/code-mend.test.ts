import { describe, expect, it } from 'vitest'
import { codeMended, holesMended, linesMended } from '../src/code-mend.js'

describe('mending a program that can mean only one thing', () => {
  it('makes \\n outside strings a line end, only in a program sent on one line', () => {
    expect(linesMended('scores = {"ana": 91}\\nprint(scores["ana"])')).toBe('scores = {"ana": 91}\nprint(scores["ana"])')
    expect(linesMended('for i in range(2):\\n\\tprint(i)')).toBe('for i in range(2):\n\tprint(i)')
    expect(linesMended('print("a\\nb")')).toBe('print("a\\nb")')
    expect(linesMended('x = 1\\ny = "it\'s"\\nprint(x)')).toBe('x = 1\ny = "it\'s"\nprint(x)')
    expect(linesMended('x = 1\nprint("a\\nb")')).toBe('x = 1\nprint("a\\nb")')
    expect(linesMended('s = """a\\nb"""\\nprint(s)')).toBe('s = """a\\nb"""\nprint(s)')
    expect(linesMended('print("open\\n')).toBe('print("open\\n')
  })

  it('writes holes as ___ only when there is one for each hole and none written so', () => {
    expect(holesMended('x = __HOLE__\nprint(x)', 1)).toBe('x = ___\nprint(x)')
    expect(holesMended('x = __HOLE__ + [BLANK]', 2)).toBe('x = ___ + ___')
    expect(holesMended('x = __HOLE__', 2)).toBe('x = __HOLE__')
    expect(holesMended('x = ___ + __HOLE__', 2)).toBe('x = ___ + __HOLE__')
  })

  it('mends every program on a page, in its files too', () => {
    const mended = codeMended({ code: 'a = __HOLE__\\nprint(a)', holes: [{ answer: '1' }], files: [{ name: 'main.py', code: 'print(1)\\nprint(2)' }] })
    expect(mended).toEqual({ code: 'a = ___\nprint(a)', holes: [{ answer: '1' }], files: [{ name: 'main.py', code: 'print(1)\nprint(2)' }] })
  })
})
