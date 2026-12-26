import { useEffect } from 'react'
import { act, cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { KeptPages } from './keptPages'

let quiet: Array<() => void> = []
vi.mock('../ui/ready', async load => ({ ...await load<object>(), STAYS_LAID_OUT: true, keepLaidOut: (_el: Element, _parts: unknown, _turn: unknown, laid?: () => void) => { quiet.push(() => laid?.()); return () => {} } }))
vi.mock('../core/whenIdle', () => {
  const whenIdle = (job: () => void) => {
    quiet.push(job)
    return () => { quiet = quiet.filter(other => other !== job) }
  }
  return { whenIdle, drawAhead: whenIdle }
})

const did: string[] = []
function Page({ name }: { name: string }) {
  useEffect(() => {
    did.push(`${name} runs`)
    return () => void did.push(`${name} stops`)
  }, [name])
  return <p>{name}</p>
}
const drawAt = (path: string) => ({ key: path.slice(1), page: <Page name={path.slice(1)} /> })
const site = (at: string | null, ahead: string[]) => (
  <KeptPages pageKey={at ?? 'home'} showing={at !== null} ahead={ahead.map(drawAt)} drawAt={drawAt}>{at && drawAt(`/${at}`).page}</KeptPages>
)

async function whenQuiet() {
  for (let i = 0; quiet.length && i < 40; i++) await act(async () => {
    quiet.shift()!()
    await vi.advanceTimersByTimeAsync(100)
  })
}

beforeEach(() => {
  vi.useFakeTimers()
  // jsdom has none.
  Element.prototype.getAnimations ??= () => []
})
afterEach(() => {
  cleanup()
  quiet = []
  did.length = 0
  vi.useRealTimers()
})

it('runs a page with much to do once out of sight, so the first press finds that done', async () => {
  const seen = render(site(null, ['/profile', '/settings']))
  expect(did).toEqual([])
  await whenQuiet()
  expect(did).toEqual(['profile runs', 'profile stops'])
  seen.rerender(site('profile', ['/profile', '/settings']))
  expect(did).toEqual(['profile runs', 'profile stops', 'profile runs'])
})

it('does not stop a page that is opened while it runs out of sight', async () => {
  const seen = render(site(null, ['/profile']))
  while (!did.length && quiet.length) await act(async () => { quiet.shift()!() })
  expect(did).toEqual(['profile runs'])
  seen.rerender(site('profile', ['/profile']))
  await whenQuiet()
  expect(did).toEqual(['profile runs'])
})
