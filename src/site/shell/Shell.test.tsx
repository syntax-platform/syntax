import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { MainMenu } from './MainMenu'
import { OsuShell } from './OsuShell'

describe('OsuShell, MainMenu, Toolbar, and SettingsOverlay', () => {
  it('opens ButtonArea when clicking the S logo, hides idle hint initially, and routes all actions', () => {
    const onNavigate = vi.fn()
    const onOpenSettings = vi.fn()
    render(<MainMenu featuredCourse={null} onNavigate={onNavigate} onOpenSettings={onOpenSettings} />)

    // No permanent "click the logo" text on initial render.
    expect(screen.queryByText(/click the logo/i)).toBeNull()

    const logo = screen.getByTestId('osu-logo-button')
    expect(logo.getAttribute('aria-expanded')).toBe('false')

    fireEvent.click(logo)
    expect(logo.getAttribute('aria-expanded')).toBe('true')

    fireEvent.click(screen.getByTestId('osu-menu-settings'))
    expect(onOpenSettings).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByTestId('osu-menu-learn'))
    expect(onNavigate).toHaveBeenCalledWith('/library')

    fireEvent.click(screen.getByTestId('osu-menu-community'))
    expect(onNavigate).toHaveBeenCalledWith('/settings/community')

    fireEvent.click(screen.getByTestId('osu-menu-create'))
    expect(onNavigate).toHaveBeenCalledWith('/create')

    fireEvent.click(screen.getByTestId('osu-menu-profile'))
    expect(onNavigate).toHaveBeenCalledWith('/profile')

    // Escape closes the ButtonArea back to the centered logo.
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(logo.getAttribute('aria-expanded')).toBe('false')
  })

  it('renders top Toolbar, opens slide-over SettingsOverlay from gear button, and shows Back on sub-screens', () => {
    const onNavigate = vi.fn()
    const { rerender } = render(
      <OsuShell
        path="/"
        featuredCourse={null}
        userName="Irene"
        colorMode="dark"
        soundOn
        onChangeColorMode={vi.fn()}
        onChangeSound={vi.fn()}
        onNavigate={onNavigate}
      >
        <div data-testid="sub-content">Sub</div>
      </OsuShell>,
    )

    expect(screen.getByTestId('osu-toolbar')).toBeTruthy()
    expect(screen.getByTestId('osu-main-menu')).toBeTruthy()
    expect(screen.queryByTestId('osu-shell-back')).toBeNull()

    // Open and close SettingsOverlay from the top Toolbar gear button.
    const overlay = screen.getByTestId('osu-settings-overlay')
    expect(overlay.hasAttribute('data-open')).toBe(false)
    fireEvent.click(screen.getByTestId('osu-tb-settings'))
    expect(overlay.hasAttribute('data-open')).toBe(true)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(overlay.hasAttribute('data-open')).toBe(false)

    rerender(
      <OsuShell
        path="/library"
        featuredCourse={null}
        userName="Irene"
        colorMode="dark"
        soundOn
        onChangeColorMode={vi.fn()}
        onChangeSound={vi.fn()}
        onNavigate={onNavigate}
      >
        <div data-testid="sub-content">Sub</div>
      </OsuShell>,
    )

    expect(screen.getByTestId('sub-content')).toBeTruthy()
    fireEvent.click(screen.getByTestId('osu-shell-back'))
    expect(onNavigate).toHaveBeenCalledWith('/')
  })
})
