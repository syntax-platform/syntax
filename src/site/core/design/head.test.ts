import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DESIGN_KEY, liveBesideNew, openChosenDesign } from './head'

const native = { setItem: Storage.prototype.setItem, pushState: history.pushState, replaceState: history.replaceState }
const goTo = (path: string) => native.replaceState.call(history, null, '', path)

beforeEach(() => localStorage.clear())
afterEach(() => {
  Storage.prototype.setItem = native.setItem
  history.pushState = native.pushState
  history.replaceState = native.replaceState
  sessionStorage.clear()
  goTo('/')
})

describe('which design opens', () => {
  const opened = (path: string, hasClassic = true) => {
    goTo(path)
    const leave = vi.fn()
    openChosenDesign(DESIGN_KEY, hasClassic, leave)
    return leave.mock.calls[0]?.[0] ?? null
  }

  it('is the new one, unless Classic was chosen and is there', () => {
    expect(opened('/library')).toBeNull()
    localStorage.setItem(DESIGN_KEY, 'classic')
    expect(opened('/course/a?x=1#b')).toBe('/classic/course/a?x=1#b')
    expect(opened('/connect?client_id=1')).toBeNull()
    expect(opened('/library', false)).toBeNull()
  })

  it('reads a Classic address as its own when Classic is not served', () => {
    localStorage.setItem(DESIGN_KEY, 'classic')
    expect(opened('/classic/library?q=1')).toBeNull()
    expect(location.pathname + location.search).toBe('/library?q=1')
  })

  it('takes a shared Classic link to the same page of the new design', () => {
    goTo('/classic/course/a?x=1')
    const leave = vi.fn()
    liveBesideNew(DESIGN_KEY, leave)
    expect(leave).toHaveBeenCalledWith('/course/a?x=1')
  })
})

describe('Classic beside the new design', () => {
  beforeEach(() => {
    localStorage.setItem(DESIGN_KEY, 'classic')
    goTo('/classic/')
    liveBesideNew(DESIGN_KEY, vi.fn())
  })

  it('keeps what only the new design saves with progress', () => {
    const saved = (state: object) => localStorage.setItem('syntax.course.state.v1', JSON.stringify(state))
    saved({ version: 1, progress: {}, clearedCourses: { a: 5 } })
    saved({ version: 1, progress: { b: {} } })
    expect(JSON.parse(localStorage.getItem('syntax.course.state.v1')!)).toEqual({ version: 1, progress: { b: {} }, clearedCourses: { a: 5 } })
  })

  it('stays under its own address, and returns after signing in to a page it knows', () => {
    history.replaceState(null, '', '/library?q=1')
    expect(location.pathname + location.search).toBe('/classic/library?q=1')
    sessionStorage.setItem('syntax.welcome.return.v1', JSON.stringify({ route: '/classic/library', at: 1 }))
    sessionStorage.setItem('syntax.welcome.return.v1', JSON.stringify({ route: '/classic/', at: 2 }))
    expect(JSON.parse(sessionStorage.getItem('syntax.welcome.return.v1')!)).toEqual({ route: '/library', at: 1 })
  })
})
