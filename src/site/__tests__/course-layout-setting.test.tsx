import { useState } from 'react'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { clearLogEntries, getLogEntries } from '../core/log'
import { SettingsPage } from '../settings/SettingsPage'
import { DEFAULT_SITE_PREFS, loadSitePrefs, PREFS_STORAGE_KEY } from '../settings/settingsModel'

function renderSettings() {
  const onPatchPrefs = vi.fn()
  function Settings() {
    const [prefs, setPrefs] = useState(DEFAULT_SITE_PREFS)
    return (
      <SettingsPage
        colorMode="system"
        soundOn
        prefs={prefs}
        onPatchPrefs={patch => {
          onPatchPrefs(patch)
          setPrefs(previous => ({ ...previous, ...patch }))
        }}
        onChangeColorMode={vi.fn()}
        onChangeSound={vi.fn()}
        onResetAllSettings={vi.fn()}
        onNavigate={vi.fn()}
      />
    )
  }

  render(<Settings />)
  const group = screen.getByRole('radiogroup', { name: 'Course Page Layout' })
  return { radios: within(group).getAllByRole('radio'), onPatchPrefs }
}

describe('Course Page Layout setting', () => {
  beforeEach(() => {
    localStorage.clear()
    clearLogEntries()
  })

  it('shows the four layouts with Map checked and tabbable by default', () => {
    const { radios } = renderSettings()
    expect(radios.map(radio => radio.getAttribute('aria-label'))).toEqual(['Map', 'Board', 'Shelf', 'Next Lesson'])
    expect(radios.map(radio => radio.getAttribute('aria-checked'))).toEqual(['true', 'false', 'false', 'false'])
    expect(radios.map(radio => radio.tabIndex)).toEqual([0, -1, -1, -1])
  })

  it('saves and logs when Board is chosen', () => {
    const { radios: [, board], onPatchPrefs } = renderSettings()
    fireEvent.click(board)
    expect(onPatchPrefs).toHaveBeenCalledWith({ courseLayout: 'board' })
    expect(board.getAttribute('aria-checked')).toBe('true')
    expect(screen.getByRole('status').textContent).toBe('Saved')
    expect(getLogEntries()).toContainEqual(expect.objectContaining({
      level: 'info',
      area: 'settings',
      event: 'settings.course_layout_changed',
      message: 'Course page layout set to Board.',
      data: { courseLayout: 'board' },
    }))
  })

  it('moves focus and selection with all four arrows, wrapping at the ends', () => {
    const { radios: [map, board, shelf, next], onPatchPrefs } = renderSettings()
    map.focus()
    for (const [from, key, to, layout] of [
      [map, 'ArrowLeft', next, 'next'],
      [next, 'ArrowRight', map, 'map'],
      [map, 'ArrowDown', board, 'board'],
      [board, 'ArrowDown', shelf, 'shelf'],
      [shelf, 'ArrowUp', board, 'board'],
    ] as const) {
      fireEvent.keyDown(from, { key })
      expect(document.activeElement).toBe(to)
      expect(to.getAttribute('aria-checked')).toBe('true')
      expect(to.tabIndex).toBe(0)
      expect(from.tabIndex).toBe(-1)
      expect(onPatchPrefs).toHaveBeenLastCalledWith({ courseLayout: layout })
    }
  })

  it('falls back to Map and logs an unknown saved layout', () => {
    localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify({ courseLayout: 'spiral' }))
    expect(loadSitePrefs().courseLayout).toBe('map')
    expect(getLogEntries()).toContainEqual(expect.objectContaining({
      level: 'warn',
      area: 'settings',
      event: 'settings.course_layout_unknown',
      data: { saved: 'spiral' },
    }))
  })

  it('reads a known saved layout', () => {
    localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify({ courseLayout: 'shelf' }))
    expect(loadSitePrefs().courseLayout).toBe('shelf')
    expect(getLogEntries()).toHaveLength(0)
  })
})
