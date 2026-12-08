import { describe, expect, it } from 'vitest'
import { syncAgentationTabStops } from '../dev/AgentationOverlay'
import { isSettingsAreaPath, settingsOriginWithoutTab } from '../frame/routeState'
import {
  activeStripKey,
  getOrderLabel,
  stripKeyLabel,
  subjectFromStripKey,
  subjectStripKey,
} from '../library/libraryModel'

describe('F3 frame and shared look (J2)', () => {
  it('names strip choices for states and subjects, and a subject wins the mark', () => {
    expect(stripKeyLabel('in-progress')).toBe('In progress')
    expect(stripKeyLabel(subjectStripKey('Math'))).toBe('Math')
    expect(subjectFromStripKey('finished')).toBeNull()
    expect(subjectFromStripKey(subjectStripKey('Computer science'))).toBe('Computer science')
    expect(activeStripKey('finished', null)).toBe('finished')
    expect(activeStripKey('finished', 'Math')).toBe('subject:Math')
  })

  it('reads the order as "In progress first", never "Active first"', () => {
    expect(getOrderLabel('active')).toBe('In progress first')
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
