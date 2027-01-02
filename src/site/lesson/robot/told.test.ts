import { expect, it, vi } from 'vitest'
import { onNote, openNote, tellNote } from './told'

it('a note drawn ahead is not read until its page is here', () => {
  const hears = vi.fn(), off = onNote(hears)
  document.body.innerHTML = '<div data-stand="ready"><p></p></div>'
  const closes = tellNote('It stores 7.', document.querySelector('p')!)
  expect(hears).not.toHaveBeenCalled()
  expect(openNote()).toBeUndefined()
  document.querySelector('div')!.dataset.stand = 'here'
  expect(openNote()).toBe('It stores 7.')
  closes()
  expect(openNote()).toBeUndefined()
  off()
})
