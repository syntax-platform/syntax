import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import type { CourseDoc } from '@syntax-platform/course'
import { Made } from '../core/dev/page/Made'
import { devPlace } from '../core/dev/page/devPlace'

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

const doc = { id: 'lines', name: 'Lines', lessons: [{ id: 'one', name: 'Slope', pages: [{ id: 'a', kind: 'keypad', input: { prompt: 'How steep?' } }] }] } as unknown as CourseDoc
const answers = (status: number, body: object) => vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status })))

it('shows what each page teaches and uses, and marks what no page taught', async () => {
  answers(200, { plan: { knows: ['adding'], lessons: [{ steps: [{ teaches: 'slope', uses: ['adding', 'the y axis'], because: 'It comes first.' }] }] } })
  render(<Made id="lines" doc={doc} />)
  const lesson = await screen.findByTestId('dev-made-lesson-1')
  expect(within(lesson).getByText('Uses the y axis').closest('[data-bad]')).not.toBeNull()
  expect(within(lesson).getByText('Uses adding').closest('[data-bad]')).toBeNull()
  expect(within(lesson).getByText('It comes first.')).toBeTruthy()
  expect(screen.getByText('1 thing used that no page taught')).toBeTruthy()
})

it('says so when it cannot be read', async () => {
  answers(500, {})
  render(<Made id="lines" doc={doc} />)
  expect(await screen.findByText('This Could Not Be Read')).toBeTruthy()
})

it('has an address of its own under a course, and under nothing else', () => {
  expect(devPlace('/dev/courses/lines/made')).toEqual({ tab: 'courses', id: 'lines', made: true })
  expect(devPlace('/dev/logs/lines/made')).toBeNull()
  expect(devPlace('/dev/courses/lines/other')).toBeNull()
})
