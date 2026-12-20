import { expect, it } from 'vitest'
import { keptSegments, makeClip } from './feature-clip.mjs'

it('keeps each change with the glide before it and a little after, and cuts the rest', () => {
  expect(keptSegments([[0, 0], [2, 0.003], [2.2, 0.0005], [5, 0.00005], [9, 0.01]], 0.4)).toEqual([[1.65, 2.6], [8.65, 9.4]])
  expect(keptSegments([[0, 0], [1, 0.0001]], 0.4)).toEqual([])
})

it('says what is missing in words', async () => {
  await expect(makeClip({ recording: '/no/such.mp4' } as never)).rejects.toThrow('No recording at /no/such.mp4')
})
