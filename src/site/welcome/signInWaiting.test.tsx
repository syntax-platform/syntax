import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { clerkLocalization, FORM_TITLES } from '../core/auth/clerkTheme'
import { FormShape } from './ClerkForm'

/*
 * What a signed-out person sees before the form arrives. The start-up screen (index.html) and the form's
 * shape (FormShape) draw the sign-in screen with the form's own words, so nothing on it changes but the
 * boxes filling in (plan/design/sign-in.md).
 */

const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8')
const bootScript = /<script>([\s\S]*?)<\/script>/.exec(html)![1]!

type Stored = Record<string, string>

/** Runs index.html's start-up script against a browser holding these values, and says what it chose. */
function boot({ local = {}, session = {}, hash = '', search = '' }: { local?: Stored; session?: Stored; hash?: string; search?: string }) {
  const store = (values: Stored) => ({ getItem: (key: string) => (key in values ? values[key]! : null) })
  const dataset: Record<string, string> = {}
  const fakeWindow = {
    location: { hash, search },
    matchMedia: () => ({ matches: false }),
  }
  const fakeDocument = {
    documentElement: { dataset, style: {} },
    querySelector: () => null,
  }
  new Function('window', 'document', 'localStorage', 'sessionStorage', bootScript)(
    fakeWindow,
    fakeDocument,
    store(local),
    store(session),
  )
  return { route: dataset.bootRoute, form: dataset.bootForm }
}

describe('the start-up screen for someone signed out', () => {
  it('draws the sign-in screen, never the inside of the app', () => {
    expect(boot({})).toEqual({ route: 'sign-in', form: 'sign-up' })
    expect(boot({ hash: '#/library' })).toEqual({ route: 'sign-in', form: 'sign-up' })
  })

  it('opens the same form the sign-in screen will', () => {
    expect(boot({ local: { 'syntax.device.owner.v1': 'user_1' } }).form).toBe('sign-in')
    expect(boot({ session: { 'syntax.welcome.tab.v1': 'sign-in' } }).form).toBe('sign-in')
    expect(boot({ local: { 'syntax.device.owner.v1': 'user_1' }, session: { 'syntax.welcome.tab.v1': 'sign-up' } }).form).toBe('sign-up')
    expect(boot({ hash: '#/sign-in/factor-one' }).form).toBe('sign-in')
  })

  it('draws the app for someone signed in, in the demo, or on a sample Home', () => {
    const account = { 'syntax.account.v3': '{"id":"a"}', 'syntax.site.had-course.v1': '1' }
    expect(boot({ local: account }).route).toBe('home')
    expect(boot({ local: account, hash: '#/library' }).route).toBe('library')
    expect(boot({ local: { 'syntax.demo.active.v1': '1', 'syntax.site.had-course.v1': '1' } }).route).toBe('home')
    expect(boot({ search: '?homePreview=forty-samples' }).route).toBe('home')
  })

  it('carries the form’s own words', () => {
    for (const words of [
      FORM_TITLES['sign-up'],
      FORM_TITLES['sign-in'],
      clerkLocalization.signUp?.start?.subtitle,
      clerkLocalization.signIn?.start?.subtitle,
      clerkLocalization.formFieldLabel__username,
      clerkLocalization.formFieldLabel__emailAddress,
      clerkLocalization.formFieldLabel__password,
      clerkLocalization.formFieldLabel__emailAddress_username,
      'Have an account?',
      'New to Syntax?',
      'Back to Landing',
    ]) {
      expect(html).toContain(`>${words}<`)
    }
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
