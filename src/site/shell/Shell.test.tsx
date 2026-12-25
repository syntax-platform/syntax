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
    fireEvent.click(screen.getByTestId('place-community'))
    expect(await screen.findByTestId('page-community')).toBeTruthy()
    expect(marked()).toEqual(['Community'])
    window.history.back()
    await waitFor(() => expect(at()).toBe('/library'))
    expect(screen.getByTestId('place-home').getAttribute('aria-label')).toBe('Home')
    expect(screen.getByTestId('page-library')).toBeTruthy()
    // Community stays, out of sight, so coming back does not build its pictures again.
    expect(screen.getByTestId('page-community').closest('[hidden]')).toBeTruthy()
    fireEvent.click(screen.getByTestId('place-community'))
    expect(await screen.findByTestId('page-community')).toBeTruthy()
    expect(screen.getByTestId('page-community').closest('[hidden]')).toBeNull()
  })

  it('Home leads to an open Home and the name of Syntax to a closed one, which it is from Home too', async () => {
    open('/library')
    fireEvent.click(screen.getByTestId('place-home'))
    await waitFor(() => expect(at()).toBe('/'))
    expect(screen.getByTestId('home-stage').hasAttribute('data-apart')).toBe(true)
    expect(marked()).toEqual(['Home'])
    fireEvent.click(screen.getByTestId('shell-word'))
    await waitFor(() => expect(screen.getByTestId('home-stage').hasAttribute('data-apart')).toBe(false))
    expect(at()).toBe('/')
    cleanup()
    open('/library')
    fireEvent.click(screen.getByTestId('shell-word'))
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

  it('ends where the last of many quick presses leads, with one place marked, also after Back and Forward', async () => {
    open('/library')
    for (const id of ['home', 'community', 'home', 'library', 'create', 'home', 'community']) fireEvent.click(screen.getByTestId(`place-${id}`))
    await waitFor(() => expect(at()).toBe('/community'))
    expect(marked()).toEqual(['Community'])
    expect(screen.getByTestId('row').dataset.at).toBe('page')
    window.history.back()
    await waitFor(() => expect(marked()).toEqual(['Home']))
    expect(screen.getByTestId('row').dataset.at).toBe('open')
    window.history.forward()
    await waitFor(() => expect(marked()).toEqual(['Community']))
    expect(screen.getByTestId('row').dataset.at).toBe('page')
    expect(document.documentElement.dataset.travel).toBeUndefined()
  })

  it('is not there in a lesson, which has the window to itself', () => {
    open('/course/sample-boolean-circuits/lesson/when-is-a-wire-on')
    expect(screen.getByTestId('page-lesson-remake')).toBeTruthy()
    expect(screen.queryByTestId('shell-bar')).toBeNull()
  })

  it('signed out, Community is open to everyone with a way to sign in, and every other address is the sign-in screen', () => {
    open('/community', false)
    expect(screen.getByTestId('page-community')).toBeTruthy()
    fireEvent.click(screen.getByTestId('shell-sign-in'))
    expect(screen.getByTestId('welcome')).toBeTruthy()
    cleanup()
    open('/library', false)
    expect(screen.getByTestId('welcome')).toBeTruthy()
    expect(screen.queryByTestId('shell-bar')).toBeNull()
  })
})
