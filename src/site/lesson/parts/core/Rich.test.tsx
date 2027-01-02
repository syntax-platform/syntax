import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { Rich } from './Rich'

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
