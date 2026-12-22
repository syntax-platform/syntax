import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { fireEvent } from '@testing-library/dom'
import { onEscape, usePageEscape } from './escape'

const press = (target: Element = document.body, more = {}) => fireEvent.keyDown(target, { key: 'Escape', ...more })
const cleanups: (() => void)[] = []
const open = (close: () => void) => {
  const off = onEscape(close)
  cleanups.push(off)
  return off
}
afterEach(() => {
  cleanups.splice(0).forEach(off => off())
  document.body.replaceChildren()
})

describe('Escape takes one step out', () => {
  it('closes what was opened last, and only that', () => {
    const [menu, hint] = [vi.fn(), vi.fn()]
    open(hint)
    const off = open(menu)
    press()
    expect([menu.mock.calls.length, hint.mock.calls.length]).toEqual([1, 0])
    off()
    press()
    expect([menu.mock.calls.length, hint.mock.calls.length]).toEqual([1, 1])
  })

  it('goes from words in a search, to the window it is in, to the field, to the page', () => {
    const page = vi.fn()
    renderHook(() => usePageEscape(page))
    const field = document.body.appendChild(Object.assign(document.createElement('input'), { type: 'search', value: 'wave' }))
    field.focus()
    const close = vi.fn()
    const off = open(close)
    press(field)
    expect(field.value).toBe('')
    expect(close).not.toHaveBeenCalled()
    press(field)
    expect(close).toHaveBeenCalledOnce()
    off()
    press(field)
    expect(document.activeElement).toBe(document.body)
    expect(page).not.toHaveBeenCalled()
    press()
    expect(page).toHaveBeenCalledOnce()
  })

  it('leaves what was typed anywhere else', () => {
    const field = document.body.appendChild(Object.assign(document.createElement('textarea'), { value: 'my answer' }))
    field.focus()
    press(field)
    expect(field.value).toBe('my answer')
    expect(document.activeElement).toBe(document.body)
  })

  it('is one step however long it is held, and nothing while a word is still being composed', () => {
    const close = vi.fn()
    open(close)
    press(document.body, { repeat: true })
    press(document.body, { isComposing: true })
    expect(close).not.toHaveBeenCalled()
  })
})
