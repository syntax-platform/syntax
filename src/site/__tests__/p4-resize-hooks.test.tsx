import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import { createRef, type RefObject } from 'react'
import fs from 'node:fs'
import path from 'node:path'
import { DesktopBar, type DesktopBarProps } from '../frame/DesktopBar'
import { DEFAULT_SETTINGS_ORIGIN, parseSiteRoute } from '../frame/routeState'
import { resetAccountStoreForTest } from '../account'
import { isDemoActive, leaveDemo, resetAccountStateForTest, setAccountChannel, startDemo } from '../account/accountState'

/**
 * P4: resizing the window across the 640px phone breakpoint crashed the page
 * (React error 300, "rendered fewer hooks than expected"). The desk bar
 * called a hook after `if (isPhone) return null`, so the desk render ran one
 * more hook than the phone render. These tests resize back and forth and
 * scan the site for the same pattern anywhere else.
 */

type Listener = () => void
let phone = false
const listeners = new Set<Listener>()

function mockResizableMatchMedia() {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => {
      const isPhoneQuery = query.includes('max-width: 639px')
      return {
        get matches() {
          if (isPhoneQuery) return phone
          return query.includes('min-width: 1024px') ? !phone : false
        },
        media: query,
        onchange: null,
        addListener: (fn: Listener) => listeners.add(fn),
        removeListener: (fn: Listener) => listeners.delete(fn),
        addEventListener: (_: string, fn: Listener) => listeners.add(fn),
        removeEventListener: (_: string, fn: Listener) => listeners.delete(fn),
        dispatchEvent: vi.fn(),
      }
    }),
  })
}

function resizeTo(nextPhone: boolean) {
  act(() => {
    phone = nextPhone
    for (const fn of [...listeners]) fn()
  })
}

function barProps(): DesktopBarProps {
  return {
    route: parseSiteRoute('/profile'),
    settingsOrigin: DEFAULT_SETTINGS_ORIGIN,
    searchRef: createRef<HTMLInputElement>() as RefObject<HTMLInputElement>,
    searchValue: '',
    onSearchChange: vi.fn(),
    onNavigate: vi.fn(),
    onTabScrollTop: vi.fn(),
    account: null,
    channel: 'dev',
    logoTargetPath: '/',
  }
}

beforeEach(() => {
  phone = false
  listeners.clear()
  mockResizableMatchMedia()
  localStorage.clear()
  resetAccountStoreForTest()
  resetAccountStateForTest()
  setAccountChannel('dev')
})

afterEach(() => {
  cleanup()
  if (isDemoActive()) leaveDemo('test')
  resetAccountStoreForTest()
  resetAccountStateForTest()
})

describe('P4 resize across the phone breakpoint', () => {
  for (const mode of ['signed out', 'demo'] as const) {
    it(`the desk bar hides and comes back without a hooks error (${mode})`, () => {
      if (mode === 'demo') startDemo('test')
      const errors: unknown[] = []
      const spy = vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
        errors.push(args[0])
      })
      try {
        render(<DesktopBar {...barProps()} />)
        expect(screen.getByTestId('desktop-bar')).toBeTruthy()
        for (let i = 0; i < 4; i += 1) {
          resizeTo(true)
          expect(screen.queryByTestId('desktop-bar')).toBeNull()
          resizeTo(false)
          expect(screen.getByTestId('desktop-bar')).toBeTruthy()
        }
      } finally {
        spy.mockRestore()
      }
      const hookErrors = errors.filter(e => /hook|Rendered (fewer|more)/i.test(String(e)))
      expect(hookErrors).toEqual([])
    })

    it(`starting on a phone and growing to a desk works too (${mode})`, () => {
      if (mode === 'demo') startDemo('test')
      phone = true
      render(<DesktopBar {...barProps()} />)
      expect(screen.queryByTestId('desktop-bar')).toBeNull()
      resizeTo(false)
      expect(screen.getByTestId('desktop-bar')).toBeTruthy()
      resizeTo(true)
      expect(screen.queryByTestId('desktop-bar')).toBeNull()
    })
  }
})

/**
 * A plain text scan (the repo has no lint step): inside a component or hook
 * body, an early `return` at the top level followed by a top-level hook call.
 * Crude, but it finds the exact shape that crashed, and it must stay empty.
 */
export function hooksAfterEarlyReturn(source: string): string[] {
  const lines = source.split('\n')
  const found: string[] = []
  let inBody = false
  let early = -1
  const opens = /^(export )?(default )?(async )?function [A-Zu]\w*\(|^(export )?const [A-Z]\w* = (memo|forwardRef)\(function/
  const hook = /^ {2}(?:(?:const|let)\s[^=]*=\s*|)(?:React\.)?use[A-Z]\w*\(/
  lines.forEach((line, i) => {
    if (opens.test(line)) {
      inBody = true
      early = -1
      return
    }
    if (!inBody) return
    if (/^\}\)?;?\s*$/.test(line)) {
      inBody = false
      return
    }
    if (early < 0 && /^ {2}if \(.*\) return\b/.test(line)) early = i
    if (early < 0 && /^ {2}if \(.*\) \{\s*$/.test(line) && /^ {4}return\b/.test(lines[i + 1] ?? '')) early = i
    if (early >= 0 && hook.test(line)) found.push(`line ${i + 1}: ${line.trim()} (after the return on line ${early + 1})`)
  })
  return found
}

describe('P4 no hook after an early return', () => {
  it('the scan finds the shape that crashed', () => {
    const crashed = [
      'export const DesktopBar = memo(function DesktopBar({',
      '  route,',
      '}: DesktopBarProps) {',
      '  const isPhone = useIsPhoneViewport()',
      '  if (isPhone) return null',
      "  const isDemo = useAccountMode() === 'demo'",
      '  return <header />',
      '})',
    ].join('\n')
    expect(hooksAfterEarlyReturn(crashed)).toHaveLength(1)
    const fine = crashed.replace(
      "  if (isPhone) return null\n  const isDemo = useAccountMode() === 'demo'",
      "  const isDemo = useAccountMode() === 'demo'\n  if (isPhone) return null",
    )
    expect(hooksAfterEarlyReturn(fine)).toEqual([])
  })

  it('no component or hook under src/ calls a hook after an early return', () => {
    const root = path.resolve(__dirname, '../..')
    const walk = (dir: string): string[] =>
      fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
        const full = path.join(dir, entry.name)
        if (entry.isDirectory()) return entry.name === '__tests__' ? [] : walk(full)
        return /\.tsx?$/.test(entry.name) && !entry.name.endsWith('.d.ts') ? [full] : []
      })
    const problems: string[] = []
    for (const file of walk(root)) {
      for (const hit of hooksAfterEarlyReturn(fs.readFileSync(file, 'utf8'))) {
        problems.push(`${path.relative(root, file)} ${hit}`)
      }
    }
    expect(problems).toEqual([])
  })
})
