import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Voice } from '../core/dev/page/Voice'

const asked: { words: string[]; with: unknown }[] = []
let there = true
beforeEach(() => {
  asked.length = 0
  there = true
  vi.stubGlobal('fetch', async (_at: string, init?: RequestInit) => {
    if (!there) return new Response('{}', { status: 404 })
    if (init?.method !== 'POST') return Response.json({ profile: { version: 3, voice: 'af_heart', speed: 0.85, breaths: { ',': 180 } } })
    asked.push(JSON.parse(String(init.body)))
    return Response.json({ audio: '' })
  })
  vi.stubGlobal('Audio', class { onended?: () => void; play = async () => { this.onended?.() }; pause = () => {} })
})
afterEach(() => vi.unstubAllGlobals())

it('says each sentence with the settings that were changed, and only those', async () => {
  render(<Voice />)
  fireEvent.change(await screen.findByLabelText('Say'), { target: { value: 'Take **3** away.' } })
  fireEvent.change(screen.getByLabelText('speed'), { target: { value: '0.7' } })
  fireEvent.change(screen.getByLabelText('breaths ,'), { target: { value: '400' } })
  fireEvent.click(screen.getByText('Hear It'))
  await waitFor(() => expect(asked).toEqual([{ words: ['Take', '*3*', 'away.'], with: { speed: 0.7, breaths: { ',': 400 } } }]))
  await screen.findByText('Hear It')
  expect(screen.queryByLabelText('version')).toBeNull()
})

it('says what to do when no voice answers', async () => {
  there = false
  render(<Voice />)
  expect(await screen.findByText(/No voice answers/)).toBeTruthy()
})
