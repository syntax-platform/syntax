import { readFileSync } from 'node:fs'
import { act, fireEvent, render, screen } from '@testing-library/react'
import postcss from 'postcss'
import { describe, expect, it, vi } from 'vitest'
import { ProfileMenu } from '../frame/ProfileMenu'
import { SiteMenu } from '../frame/SiteMenu'

/** Every selector in sky.css whose rule changes one of the controls' own colours (--sx-...) or their shade. */
function controlSelectors(): string[] {
  const found: string[] = []
  postcss.parse(readFileSync('src/site/channelSky/sky.css', 'utf8')).walkRules(rule => {
    const recolours = rule.some(node => node.type === 'decl' && (node.prop.startsWith('--sx-') || node.prop === 'box-shadow'))
    if (recolours) found.push(...rule.selectors.map(selector => selector.replace(/::(before|after)$/, '')))
  })
  return found
}

describe('the sky and the menu that opens from its bar', () => {
  it('never recolours anything in the menu, whose Theme switch turned grey in light mode', () => {
    document.documentElement.dataset.channel = 'dev'
    render(
      <header className="sx-desk-bar">
        <SiteMenu colorMode="light" onColorMode={vi.fn()} soundOn onSound={vi.fn()} showSema={false} onShowSema={vi.fn()} onNavigate={vi.fn()} path="/" />
      </header>,
    )
    const trigger = screen.getByTestId('site-menu-trigger')
    fireEvent.click(trigger)
    const modes = document.querySelector('[data-menu-choices="mode"]')!
    const panel = modes.closest('.sx-menu-panel')!
    const selectors = controlSelectors()
    const reaching = (element: Element) => selectors.filter(selector => element.matches(selector))

    expect(reaching(trigger), 'the bar\'s own buttons wear the sky').not.toEqual([])
    for (const element of [panel, ...panel.querySelectorAll('*')]) expect(reaching(element), element.className.toString()).toEqual([])
    delete document.documentElement.dataset.channel
  })

  it('leaves the profile picture without a focus ring when the page changes and its menu was shut', async () => {
    const at = (path: string) => (
      <ProfileMenu account={{ displayName: 'Ada' }} path={path} onNavigate={vi.fn()} ariaLabel="Profile, Ada" picture="A" stats={{ lessons: 0, courses: 0 } as never} />
    )
    const view = render(at('/'))
    view.rerender(at('/library'))
    await act(() => new Promise(resolve => requestAnimationFrame(() => resolve(undefined))))
    expect(document.activeElement).toBe(document.body)
  })
})
