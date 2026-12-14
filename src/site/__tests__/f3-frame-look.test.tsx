import { describe, expect, it } from 'vitest'
import { syncAgentationTabStops } from '../core/dev/AgentationOverlay'
import { isSettingsAreaPath, settingsOriginWithoutTab } from '../frame/routeState'
import { LIBRARY_ORDERS } from '../library/faces'

describe('F3 frame and shared look (J2)', () => {
  it('reads the order as "In Progress First", never "Active first"', () => {
    expect(LIBRARY_ORDERS.find(item => item.id === 'in-progress')?.label).toBe('In Progress First')
  })

  it('knows the settings area and marks Profile when no tab led there', () => {
    expect(isSettingsAreaPath('/add')).toBe(true)
    expect(isSettingsAreaPath('/settings/extensions?x=1')).toBe(true)
    expect(isSettingsAreaPath('/library')).toBe(false)
    const fromLibrary = { path: '/library', label: 'Library', phoneTab: 'library' as const }
    expect(settingsOriginWithoutTab(fromLibrary)).toEqual({ ...fromLibrary, phoneTab: 'profile' })
    const already = { ...fromLibrary, phoneTab: 'profile' as const }
    expect(settingsOriginWithoutTab(already)).toBe(already)
  })

  it('takes the closed feedback button out of the Tab order and gives it back when open', () => {
    const root = document.createElement('div')
    root.innerHTML = '<button aria-expanded="false">Start feedback mode</button>'
    const toggle = root.querySelector('button')!
    syncAgentationTabStops(root)
    expect(toggle.tabIndex).toBe(-1)
    toggle.setAttribute('aria-expanded', 'true')
    syncAgentationTabStops(root)
    expect(toggle.hasAttribute('tabindex')).toBe(false)
  })
})
