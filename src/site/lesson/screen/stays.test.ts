import { afterEach, describe, expect, it } from 'vitest'
import { allBut, pictureStays, sameLines } from './stays'

describe('the lines that stay', () => {
  it('finds each old line again round what is new', () => {
    expect(sameLines(['a', 'b', 'c'], ['a', 'new', 'b', 'c', 'more'])).toEqual([0, -1, 1, 2, -1])
  })
  it('does not take a line that has changed for the old one', () => {
    expect(sameLines(['savings = 50', 'print(savings)'], ['savings = 80', 'print(savings)'])).toEqual([-1, 1])
  })
  it('pairs the same line only once', () => {
    expect(sameLines(['x', 'x'], ['x', 'x', 'x']).filter(at => at >= 0)).toEqual([0, 1])
  })
})

const moved: Element[] = []
const page = (html: string) => {
  const el = document.createElement('div')
  el.innerHTML = html
  document.body.append(el)
  for (const part of el.querySelectorAll('*')) part.animate = () => { moved.push(part); return {} as Animation }
  return el
}
const program = (...lines: string[]) => `<h2>Question</h2><section><div class="sx-console-body">${lines.map(line => `<div class="sx-run-line"><code>${line}</code></div>`).join('')}</div><aside></aside></section>`
const graph = (plane: string, curves: number) => `<svg data-plane="${plane}">${'<path class="sx-plot-curve"/>'.repeat(curves)}</svg>`
afterEach(() => { moved.length = 0; document.body.innerHTML = '' })

describe('the picture a page goes on with', () => {
  it('stays, and only its new line comes in', () => {
    const [before, after] = [page(program('a', 'b')), page(program('a', 'new', 'b'))]
    const kept = pictureStays(before, after, false)!
    expect(kept.className).toBe('sx-console-body')
    expect(moved.map(part => part.textContent)).toEqual(['new'])
    expect(before.querySelector<HTMLElement>('.sx-console-body')!.style.visibility).toBe('hidden')
    expect(allBut(kept, after).map(part => part.tagName)).toEqual(['ASIDE', 'H2'])
  })
  it('is another picture when the program or the axes are others', () => {
    expect(pictureStays(page(program('a', 'b', 'c')), page(program('d', 'e', 'c')), false)).toBeNull()
    expect(pictureStays(page(graph('0 6 0 12 1 2 3 4', 1)), page(graph('0 6 0 10 1 2 3 4', 1)), false)).toBeNull()
    expect(moved).toEqual([])
  })
  it('brings in the curve that a graph did not have', () => {
    const after = page(graph('0 6 0 12 0 1 0 1', 2))
    expect(pictureStays(page(graph('0 6 0 12 0 1 0 1', 1)), after, true)).toBe(after.querySelector('svg'))
    expect(moved).toEqual([after.querySelectorAll('path')[1]])
  })
})
