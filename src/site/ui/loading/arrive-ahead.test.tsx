import { render, screen } from '@testing-library/react'
import { Activity } from 'react'
import { expect, it } from 'vitest'
import { Arrive } from './Arrive'

it('shows a page drawn ahead at once, without the wait nobody saw', () => {
  const page = (shown: boolean, state: 'coming' | 'here') => (
    <Activity mode={shown ? 'visible' : 'hidden'}>
      <Arrive state={state} testId="wait" shape={<i />}><p>Your courses</p></Arrive>
    </Activity>
  )
  const { rerender } = render(page(false, 'coming'))
  rerender(page(false, 'here'))
  rerender(page(true, 'here'))
  expect(screen.queryByTestId('wait')).toBeNull()
  expect(screen.getByText('Your courses')).toBeTruthy()
})
