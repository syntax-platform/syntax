import { renderHook } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { useMakes } from './useMakes'

const now = vi.hoisted(() => ({ account: { uid: 'one' }, status: 'loading' }))
vi.mock('../account/accountState', () => ({ useAccountState: () => ({ account: now.account, settled: true }) }))
vi.mock('../ai/aiStore', () => ({ useAi: () => ({ connections: { status: now.status, list: [] } }) }))

beforeEach(() => localStorage.clear())

it('keeps the page Create showed while it asks again, and forgets it for somebody else', () => {
  const { result, rerender } = renderHook(useMakes)
  expect(result.current).toBeNull()
  now.status = 'problem'
  rerender()
  expect(result.current).toBe(false)
  now.status = 'loading'
  rerender()
  expect(result.current).toBe(false)
  now.account = { uid: 'two' }
  rerender()
  expect(result.current).toBeNull()
})
