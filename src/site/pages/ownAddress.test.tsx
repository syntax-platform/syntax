import { act, render } from '@testing-library/react'
import { Profiler, type ReactNode } from 'react'
import { expect, it } from 'vitest'
import { Router } from 'wouter'
import { memoryLocation } from 'wouter/memory-location'
import { CreateApp } from '../create/CreateApp'
import { LibraryPage } from '../library/LibraryPage'

/** How often a page is drawn while somebody goes somewhere else and comes back. */
function drawnMeanwhile(path: string, page: ReactNode): number {
  const { hook, searchHook, navigate } = memoryLocation({ path })
  let drawn = 0
  render(<Router hook={hook} searchHook={searchHook}><Profiler id="page" onRender={() => { drawn += 1 }}>{page}</Profiler></Router>)
  drawn = 0
  act(() => navigate('/community'))
  act(() => navigate(path))
  return drawn
}

it('draws no page again because somebody went somewhere else', () => {
  expect(drawnMeanwhile('/library', <LibraryPage search="" onNavigate={() => {}} />)).toBe(0)
  expect(drawnMeanwhile('/create', <CreateApp location="/create" search="" onNavigate={() => {}} />)).toBe(0)
})
