import { readFileSync, statSync } from 'node:fs'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { PYTHON_SIZE } from '../lesson/parts/code/engine/python'
import { fetchWin, playWin, winMakesSounds } from '../lesson/wins'
import { WINS } from '../lesson/wins/win'

const broken = vi.hoisted(() => ({ on: false }))
vi.mock('../lesson/wins/program', () => ({ win: { sounds: true, play: async (stage: { mark(el: Element, name: string): void; page: HTMLElement }) => {
  stage.mark(stage.page, 'data-winning')
  if (broken.on) throw new Error('broken')
} } }))

let frame: HTMLElement
beforeEach(() => {
  broken.on = false
  frame = document.createElement('div')
  frame.innerHTML = '<div class="sx-lesson-stage" data-stand="here"><div class="sx-lesson-page"></div></div>'
  frame.querySelector<HTMLElement>('.sx-lesson-page')!.animate = vi.fn()
})
afterEach(() => vi.restoreAllMocks())

it('leaves the page as it was, also when a win breaks', async () => {
  for (const fails of [false, true]) {
    broken.on = fails
    const before = frame.innerHTML
    await fetchWin('program')
    await playWin('program', frame, false)!.done
    expect(frame.innerHTML).toBe(before)
  }
})

it('is the plain Correct where a win is not here, or none is named', async () => {
  await fetchWin('plain')
  expect(playWin('plain', frame, true)).toBeNull()
  expect(winMakesSounds('plain')).toBe(false)
})

it('has a file for every win', () => {
  for (const name of WINS) if (name !== 'plain') expect(readFileSync(`src/site/lesson/wins/${name}.ts`, 'utf8')).toContain('export const win')
})

it('knows how much Python there is to fetch', () => {
  const { exports } = JSON.parse(readFileSync('packages/course/package.json', 'utf8')) as { exports: Record<string, string> }
  expect(statSync(`packages/course/${exports['./python.wasm']}`).size).toBe(PYTHON_SIZE)
})
