import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { Rich } from './Rich'

afterEach(cleanup)

it('keeps a comma or full stop on the line of the formula or code it closes, and loses no word', () => {
  const { container } = render(<Rich text="Your line makes $4$, and `len` gives `3`." />)
  const held = [...container.querySelectorAll<HTMLElement>('span')].filter(one => one.style.whiteSpace === 'nowrap')
  expect(held.map(one => one.lastChild!.textContent)).toEqual([',', '.'])
  expect(container.textContent).toMatch(/^Your line makes .*4, and len gives 3\.$/)
})

it('leaves no room between a code word and what touches it, and keeps it before a space', () => {
  const { container } = render(<Rich text="Stop in `Main.java`. Call `hit` (or `swing`), then **say `uses`**." />)
  const touched = Object.fromEntries([...container.querySelectorAll('code')].map(one => [one.textContent, [one.hasAttribute('data-touched-before'), one.hasAttribute('data-touched-after')]]))
  expect(touched).toEqual({ 'Main.java': [false, true], hit: [false, false], swing: [false, true], uses: [false, true] })
})

it('keeps the mark of a question with the equation it ends on', () => {
  const { container } = render(<Rich asks text="What are the roots of $x^2 - 6x + 7 = 0$?" />)
  expect(container.querySelector('.sx-maths-own')?.textContent?.endsWith('?')).toBe(true)
  expect(container.lastElementChild?.textContent).toBe('')
})

it('leaves the full stop of an equation out, and starts the next sentence under it', () => {
  const { container } = render(<Rich asks text="Solve $x^2 - 6x + 7 = 0$. Show both roots." />)
  expect(container.querySelector('.sx-maths-own')?.textContent?.endsWith('.')).toBe(false)
  expect(container.lastElementChild?.textContent).toBe('Show both roots.')
})

it('never breaks a word off the formula it goes on from', () => {
  const { container } = render(<Rich text="Find the $y$-value, then $x$ - and a well-known one." />)
  expect(container.textContent).toContain('-\u2060value, then')
  expect(container.textContent).toContain('well-known')
})
