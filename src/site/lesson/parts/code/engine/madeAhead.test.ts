import { expect, it, vi } from 'vitest'
import { madeAhead } from './madeAhead'

it('makes a thing once, also while it is being made, and again only when it failed or is long past', async () => {
  const make = vi.fn(async (from: string) => (from === 'bad' ? null : from.toUpperCase()))
  const made = madeAhead(make, one => one !== null)
  expect(await Promise.all([made('a'), made('a')])).toEqual(['A', 'A'])
  expect(make).toHaveBeenCalledTimes(1)
  await made('bad')
  await made('bad')
  expect(make).toHaveBeenCalledTimes(3)
  for (const other of ['b', 'c', 'd', 'e']) await made(other)
  await made('a')
  expect(make).toHaveBeenCalledTimes(8)
})

it('makes one at a time, and goes on after one that failed', async () => {
  let now = 0, most = 0
  const made = madeAhead(async (from: string) => {
    most = Math.max(most, ++now)
    await new Promise(resolve => setTimeout(resolve, 5))
    now--
    if (from === 'bad') throw new Error('bad')
    return from
  }, () => true)
  expect(await Promise.allSettled([made('a'), made('bad'), made('b')])).toMatchObject([{ value: 'a' }, { status: 'rejected' }, { value: 'b' }])
  expect(most).toBe(1)
})
