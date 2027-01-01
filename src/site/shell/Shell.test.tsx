import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { resetAccountStoreForTest } from '../account'
import { SiteApp } from '../__tests__/site-app-warm'
import { SiteWithCourses } from '../__tests__/testCourses'
import { openHome, useSitePlace } from './place'

/** The whole site on the browser's own address, as people have it. */
function open(path: string, signedIn = true) {
  window.history.replaceState(null, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
  const App = signedIn ? SiteWithCourses : SiteApp
  render(<App channelOverride="dev" routerHook={useSitePlace} />)
}
const at = () => window.location.pathname
const marked = () => within(screen.getByRole('navigation', { name: 'Places' })).getAllByRole('link').filter(link => link.getAttribute('aria-current')).map(link => link.textContent)

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  resetAccountStoreForTest()
  window.scrollTo = vi.fn()
})
afterEach(() => {
  openHome(false)
  cleanup()
})

describe('The bar', () => {
  it('has the S, Home and the places on a page, and marks where you are', async () => {
    open('/library')
    expect(marked()).toEqual(['Library'])
    expect(within(screen.getByRole('navigation', { name: 'Places' })).getAllByRole('link').map(link => link.textContent)).toEqual(['', 'Library', 'Create'])
    fireEvent.click(screen.getByTestId('place-create'))
    expect(await screen.findByTestId('create-app')).toBeTruthy()
    expect(marked()).toEqual(['Create'])
    window.history.back()
    await waitFor(() => expect(at()).toBe('/library'))
    expect(screen.getByTestId('place-home').getAttribute('aria-label')).toBe('Home')
    expect(screen.getByTestId('page-library')).toBeTruthy()
    // Create stays, out of sight, so coming back does not build it again.
    expect(screen.getByTestId('create-app').closest('[hidden]')).toBeTruthy()
    fireEvent.click(screen.getByTestId('place-create'))
    expect(await screen.findByTestId('create-app')).toBeTruthy()
    expect(screen.getByTestId('create-app').closest('[hidden]')).toBeNull()
  })

  it('the house leads to an open Home and the S to a closed one', async () => {
    open('/library')
    fireEvent.click(screen.getByTestId('place-home'))
    await waitFor(() => expect(at()).toBe('/'))
    expect(screen.getByTestId('home-stage').hasAttribute('data-apart')).toBe(true)
    expect(screen.getByTestId('place-home').hasAttribute('inert')).toBe(true)
    cleanup()
    open('/library')
    fireEvent.click(screen.getByTestId('shell-mark'))
    await waitFor(() => expect(at()).toBe('/'))
    expect(screen.getByTestId('home-stage').hasAttribute('data-apart')).toBe(false)
  })

  it('Escape leads out one step at a time: a page of the row to an open Home, and that to a closed one', async () => {
    open('/library')
    const taken = (event: Event) => event.preventDefault()
    document.addEventListener('keydown', taken)
    fireEvent.keyDown(document.body, { key: 'Escape' })
    document.removeEventListener('keydown', taken)
    expect(at()).toBe('/library')
    fireEvent.keyDown(document.body, { key: 'Escape' })
    await waitFor(() => expect(at()).toBe('/'))
    expect(screen.getByTestId('home-stage').hasAttribute('data-apart')).toBe(true)
    fireEvent.keyDown(document.body, { key: 'Escape' })
    await waitFor(() => expect(screen.getByTestId('home-stage').hasAttribute('data-apart')).toBe(false))
  })

  it('is not there in a lesson, which has the window to itself', () => {
    open('/course/sample-boolean-circuits/lesson/when-is-a-wire-on')
    expect(screen.getByTestId('page-lesson-remake')).toBeTruthy()
    expect(screen.queryByTestId('shell-bar')).toBeNull()
  })

  it('signed out, every address is the sign-in screen', () => {
    for (const path of ['/library', '/community', '/community/course/sample-unit-circle', '/get/course/sample-unit-circle']) {
      open(path, false)
      expect(screen.getByTestId('welcome')).toBeTruthy()
      expect(screen.queryByTestId('shell-bar')).toBeNull()
      cleanup()
    }
  })

  it.each([
    ['/community', '/library'],
    ['/community/makers', '/library'],
    ['/community/by/Syntax', '/library'],
    ['/community/course/sample-unit-circle', '/get/course/sample-unit-circle'],
    ['/community/bundle/bundle-waves-motion', '/get/bundle/bundle-waves-motion'],
  ])('an old address %s leads to %s', async (from, to) => {
    open(from)
    await waitFor(() => expect(at()).toBe(to))
    expect(await screen.findByTestId(to === '/library' ? 'page-library' : 'get-page', {}, { timeout: 5000 })).toBeTruthy()
  })
})
