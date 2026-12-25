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
