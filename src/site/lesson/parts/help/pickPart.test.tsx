import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useEffect, useRef, useState } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { PageDoc, PageHelp } from '@syntax-platform/course'
import { farFrom, PickPart, tagFor } from './PickPart'

beforeEach(() => vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} }))
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

const line = (from: [number, number], to: [number, number]) => ({ box: { x: 0, y: 0, w: 100, h: 100 }, along: Array.from({ length: 21 }, (_, n) => ({ x: from[0] + (to[0] - from[0]) * n / 20, y: from[1] + (to[1] - from[1]) * n / 20 })) })

it('puts the number of a line away from where it crosses another, and knows which of two is meant', () => {
  const up = line([0, 100], [100, 0]), flat = line([0, 50], [100, 50])
  const at = tagFor(up, [flat], 400)
  expect(farFrom(flat, at)).toBeGreaterThan(30)
  expect(farFrom(up, at)).toBe(0)
  expect(farFrom(up, { x: 80, y: 22 })).toBeLessThan(farFrom(flat, { x: 80, y: 22 }))
})

it('keeps the number of a long line of code on the page', () => {
  expect(tagFor({ box: { x: 10, y: 20, w: 380, h: 20 } }, [], 390)).toEqual({ x: 375, y: 30 })
  expect(tagFor({ box: { x: 92, y: 92, w: 16, h: 16 } }, [], 390)).toEqual({ x: 122, y: 78 })
})

const page: PageDoc = { id: 'p', kind: 'choose-one', before: [{ figure: { type: 'code', language: 'python', code: 'a = 1\nb = 2' } }], input: { prompt: 'What is b?' } } as never
const pick: NonNullable<PageHelp['pick']> = [{ on: 'line 2' }, { on: 'line 1', say: 'That one makes a.' }]
function Lesson({ parts = pick }: { parts?: typeof pick }) {
  const lesson = useRef<HTMLElement>(null), [tried, setTried] = useState<number[]>([]), [there, setThere] = useState(false)
  useEffect(() => setThere(true), [])
  return (
    <section ref={lesson}>
      <div data-stand="here"><div className="sx-lesson-page"><div className="sx-code-panel"><div className="sx-code-line">a = 1</div><div className="sx-code-line">b = 2</div></div></div></div>
      {there ? <PickPart lesson={lesson} page={page} pick={parts} tried={tried} answer={null} onPress={at => setTried([...tried, at])} /> : null}
    </section>
  )
}

it('lets a wrong part go and stops asking at the right one', () => {
  Range.prototype.getClientRects = () => [new DOMRect(10, 10, 60, 20)] as unknown as DOMRectList
  render(<Lesson />)
  const tag = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement
  expect(screen.getAllByRole('button')).toHaveLength(2)
  fireEvent.click(tag('2, line 1'))
  expect([tag('2, line 1').disabled, tag('1, line 2').disabled]).toEqual([true, false])
  fireEvent.click(tag('1, line 2'))
  expect(tag('1, line 2').dataset.right).toBe('true')
  expect(document.querySelector('.sx-help-sheet')).toBeNull()
})

it('asks nothing of the picture when a part of it is not there', () => {
  render(<Lesson parts={[{ on: 'line 2' }, { on: 'blue line', say: 'Not that.' }]} />)
  expect(screen.queryByTestId('help-parts')).toBeNull()
})
