import { expect, it, vi } from 'vitest'
import { closeCard, openCard } from './pile'
import { onceHistoryIsStill } from './pileHost'

const card = { id: 'menu', title: 'Menu', stacks: false, question: false, parent: null, opener: null, close: () => closeCard('menu') }

it('writes a new address only after a closed window has taken its step back, so that step cannot undo it', async () => {
  const told: string[] = []
  onceHistoryIsStill(() => told.push('at once'))
  expect(told).toEqual(['at once'])

  openCard(card)
  await vi.waitFor(() => expect(window.history.state).toMatchObject({ popups: 1 }))
  const go = window.history.go.bind(window.history)
  const asked = vi.spyOn(window.history, 'go').mockImplementation(by => { told.push('asked to go back'); go(by) })
  window.addEventListener('popstate', () => told.push('went back'), { once: true, capture: true })
  closeCard('menu')
  await vi.waitFor(() => expect(asked).toHaveBeenCalledWith(-1), { interval: 1 })
  onceHistoryIsStill(() => {
    told.push('new address')
    window.history.pushState({}, '', '/assignments')
  })
  await vi.waitFor(() => expect(told).toEqual(['at once', 'asked to go back', 'went back', 'new address']))
  expect(window.location.pathname).toBe('/assignments')
})
