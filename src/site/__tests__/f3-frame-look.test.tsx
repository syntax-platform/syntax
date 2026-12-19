import { describe, expect, it } from 'vitest'
import { isSettingsAreaPath, settingsOriginWithoutTab } from '../frame/routeState'
import { getOrderLabel } from '../library/libraryModel'

describe('F3 frame and shared look (J2)', () => {
  it('reads the order as "In Progress First", never "Active first"', () => {
    expect(getOrderLabel('active')).toBe('In Progress First')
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
})
