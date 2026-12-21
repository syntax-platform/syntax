// A refused AI sign-in never ends on a dead page: it says what happened and gives a way on.
import { render, screen } from '@testing-library/react'
import { Router } from 'wouter'
import { memoryLocation } from 'wouter/memory-location'
import { describe, expect, it } from 'vitest'
import { ConnectPage } from '../connect/ConnectPage'

function open(search: string) {
  const { hook, searchHook } = memoryLocation({ path: `/connect?${search}` })
  render(
    <Router hook={hook} searchHook={searchHook}>
      <ConnectPage />
    </Router>,
  )
}

describe('the connect screen when the request was refused', () => {
  it('names an unknown app in plain words and offers Go to Syntax', () => {
    open('problem=invalid_client')
    expect(screen.getByTestId('connect-failed').textContent).toContain('add Syntax again')
    expect(screen.getByTestId('connect-home').textContent).toBe('Go to Syntax')
  })
  it('gives any other problem the same way forward', () => {
    open('problem=invalid_request')
    expect(screen.getByTestId('connect-failed').textContent).toContain('connect again')
    expect(screen.queryByTestId('connect-retry')).toBeNull()
  })
})
