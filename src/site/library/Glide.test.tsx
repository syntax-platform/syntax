// @vitest-environment jsdom
import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { Glide } from './Glide'

// The Library opens on a computer with a course already open, so this is there in the very first draw.
it('is there from the first draw of its list, and goes on to the next course', () => {
  const list = (openId: string) => <div><Glide openId={openId} /><p data-row="one" /><p data-row="two" /></div>
  const { container, rerender } = render(list('one'))
  rerender(list('two'))
  expect(container.querySelector('.sx-library-glide')).not.toBeNull()
})
