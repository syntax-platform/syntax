import { useState } from 'react'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { clearLogEntries, getLogEntries } from '../core/log'
import { SettingsV3 } from '../settings/v3/SettingsV3'
import { DEFAULT_SITE_PREFS, loadSitePrefs, PREFS_STORAGE_KEY, type SitePrefs } from '../settings/settingsModel'

// The choice is closed for now (N78). These tests open it, so it still works when it comes back.
const choice = vi.hoisted(() => ({ open: true }))
vi.mock('../course/courseLayout', async load => {
  const real = await load<typeof import('../course/courseLayout')>()
  return {
    ...real,
    get COURSE_LAYOUT_CHOICE_OPEN() { return choice.open },
    shownCourseLayout: (saved: Parameters<typeof real.shownCourseLayout>[0]) => (choice.open ? saved : real.DEFAULT_COURSE_LAYOUT),
  }
})

function renderSettings(initial: SitePrefs = DEFAULT_SITE_PREFS) {
  const onPatchPrefs = vi.fn()
  function Settings() {
    const [prefs, setPrefs] = useState(initial)
    return (
      <SettingsV3
        section="general"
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
        addSheet={null}
        addOpen={false}
        onAddOpen={vi.fn()}
      />
    )
  }
  render(<Settings />)
  return { onPatchPrefs }
}

function openLayoutSheet() {
  fireEvent.click(screen.getByTestId('settings-course-layout'))
  const group = screen.getByRole('radiogroup', { name: 'Course Layout' })
  return within(group).getAllByRole('radio')
}

describe('Course Layout setting', () => {
  beforeEach(() => {
    choice.open = true
    localStorage.clear()
    clearLogEntries()
  })

  it('shows the four layouts in its sheet with Map chosen and tabbable', () => {
    renderSettings()
    expect(screen.getByTestId('settings-course-layout-value').textContent).toBe('Map')
    const radios = openLayoutSheet()
    expect(radios.map(radio => radio.textContent)).toEqual(['Map', 'Board', 'Shelf', 'Next Lesson'])
    expect(radios.map(radio => radio.getAttribute('aria-checked'))).toEqual(['true', 'false', 'false', 'false'])
    expect(radios.map(radio => radio.tabIndex)).toEqual([0, -1, -1, -1])
  })

  it('saves Board, closes the sheet and shows it on the row', () => {
    const { onPatchPrefs } = renderSettings()
    fireEvent.click(openLayoutSheet()[1]!)
    expect(onPatchPrefs).toHaveBeenCalledWith({ courseLayout: 'board' })
    expect(screen.queryByTestId('settings-sheet-layout')).toBeNull()
    expect(screen.getByTestId('settings-course-layout-value').textContent).toBe('Board')
    expect(getLogEntries()).toContainEqual(expect.objectContaining({ area: 'settings', event: 'settings.changed' }))
  })

  it('arrow keys move between layouts, wrapping at the ends, without choosing', () => {
    const { onPatchPrefs } = renderSettings()
    const [map, board, , next] = openLayoutSheet()
    map!.focus()
    fireEvent.keyDown(map!, { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(next)
    fireEvent.keyDown(next!, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(map)
    fireEvent.keyDown(map!, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(board)
    expect(onPatchPrefs).not.toHaveBeenCalled()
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

  it('while closed, Settings does not offer it', () => {
    choice.open = false
    renderSettings({ ...DEFAULT_SITE_PREFS, courseLayout: 'shelf' })
    expect(screen.queryByTestId('settings-course-layout')).toBeNull()
  })

  it('reads a known saved layout', () => {
    localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify({ courseLayout: 'shelf' }))
    expect(loadSitePrefs().courseLayout).toBe('shelf')
    expect(getLogEntries()).toHaveLength(0)
  })
})
