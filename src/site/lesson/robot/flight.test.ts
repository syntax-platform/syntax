import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { fallIn, inHand, whoComes } from './flight'
import { moverOf } from './moves'

const flying = () => document.querySelectorAll('.sx-robot-flies').length
const frames = (ms: number) => vi.advanceTimersByTime(ms)
const at = (kind: string, x: number, y: number) => Object.assign(new MouseEvent(kind, { clientX: x, clientY: y, bubbles: true, cancelable: true }), { pointerId: 1 })
let press: HTMLButtonElement, place: HTMLCanvasElement

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance'] })
  press = document.createElement('button'); place = document.createElement('canvas')
  press.append(place); document.body.replaceChildren(press)
  place.getBoundingClientRect = () => new DOMRect(40, 600, 300, 150)
  HTMLCanvasElement.prototype.getContext = (() => null) as never
})
afterEach(() => { vi.useRealTimers(); document.body.replaceChildren() })

function lifted() {
  const moves = moverOf(), lends = vi.fn(), away = vi.fn(), clicked = vi.fn()
  press.addEventListener('click', clicked)
  return { lends, away, clicked, ends: inHand(press, place, { stand: { moves, lends }, away, hits: () => {} }) }
}

it('a short press is a press, and it stays where it is', () => {
  const { away, clicked } = lifted()
  press.dispatchEvent(at('pointerdown', 100, 650)); frames(80); window.dispatchEvent(at('pointerup', 100, 650)); press.click()
  frames(600)
  expect(away).not.toHaveBeenCalled()
  expect(clicked).toHaveBeenCalledOnce()
})

it('held, it is picked up; thrown, it always comes home, and that is no press', () => {
  const { lends, away, clicked } = lifted()
  press.dispatchEvent(at('pointerdown', 100, 650))
  frames(300)
  expect([flying(), away.mock.lastCall]).toEqual([1, [true]])
  for (let n = 1; n < 9; n++) { frames(16); window.dispatchEvent(at('pointermove', 100 + n * 30, 650 - n * 30)) }
  window.dispatchEvent(at('pointerup', 340, 410)); press.click()
  expect(clicked).not.toHaveBeenCalled()
  frames(12_000)
  expect([flying(), away.mock.lastCall, lends.mock.lastCall]).toEqual([0, [false], [false]])
})

it('falls until the lesson has a place for it, and lands there once', () => {
  const coming = fallIn(new DOMRect(500, 300, 200, 40)), there = vi.fn()
  whoComes()!.lands(place, there)
  frames(3000)
  expect([flying(), there.mock.calls.length]).toEqual([1, 0])
  coming.goes()
  frames(900)
  expect([flying(), there.mock.calls.length]).toEqual([0, 1])
})
