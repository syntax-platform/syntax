import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { FORM_TITLES } from '../core/auth/clerkTheme'
import { FormShape } from './ClerkForm'

/*
 * The first frame (index.html) knows only what this device remembers: which screen the address leads to and the colours.
 * It draws the S for a screen that starts with it, the bar for a page, and the ground alone for a page without one.
 */

const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8')
const bootScript = /<script>([\s\S]*?)<\/script>/.exec(html)![1]!

type Stored = Record<string, string>

/** Runs index.html's first script against a browser holding these values, and says what it chose. */
function boot(pathname: string, local: Stored = {}, dark = false) {
  const dataset: Record<string, string> = {}
  new Function('window', 'document', 'localStorage', bootScript)(
    { addEventListener: () => {}, location: { pathname }, matchMedia: () => ({ matches: dark }) },
    { documentElement: { dataset, style: {}, toggleAttribute: (name: string, on: boolean) => { dataset[name] = String(on) } }, querySelector: () => null },
    { getItem: (key: string) => local[key] ?? null },
  )
  return dataset
}

const signedIn = { 'syntax.account.v3': '{"id":"a"}' }

describe('the first frame', () => {
  it('signed out is the S in the middle, never the inside of the app', () => {
    for (const path of ['/', '/library', '/course/a/lesson/1']) expect(boot(path).boot).toBe('middle')
  })

  it('signed in is what the address leads to', () => {
    expect(boot('/', signedIn).boot).toBe('middle')
    expect(boot('/library', signedIn).boot).toBe('bar')
    expect(boot('/course/a/lesson/1', signedIn).boot).toBe('alone')
    expect(boot('/create/edit/a', signedIn).boot).toBe('alone')
  })

  it('has the arrow only on a page there is something to go back from, and Community also signed out', () => {
    expect(boot('/community', signedIn)['data-boot-back']).toBe('false')
    expect(boot('/settings', signedIn)['data-boot-back']).toBe('true')
    expect(boot('/community')).toMatchObject({ boot: 'bar', 'data-boot-out': 'true' })
  })

  it('has the colours chosen in Settings, else the device’s', () => {
    expect(boot('/', { 'syntax.color-mode.v1': 'dark' }).theme).toBe('dark')
    expect(boot('/', { 'syntax.color-mode.v1': 'light' }, true).theme).toBe('light')
    expect(boot('/', { 'syntax.color-mode.v1': 'system' }, true).theme).toBe('dark')
    expect(boot('/').theme).toBe('light')
  })
})

describe('the form’s shape while it loads', () => {
  it('shows the real heading and one field box per field', () => {
    const { container, unmount } = render(<FormShape form="sign-up" />)
    expect(screen.getByRole('heading').textContent).toBe(FORM_TITLES['sign-up'])
    expect(container.querySelectorAll('.sx-wel-shape-field')).toHaveLength(3)
    unmount()
    const signIn = render(<FormShape form="sign-in" />)
    expect(screen.getByRole('heading').textContent).toBe(FORM_TITLES['sign-in'])
    expect(signIn.container.querySelectorAll('.sx-wel-shape-field')).toHaveLength(1)
  })
})
