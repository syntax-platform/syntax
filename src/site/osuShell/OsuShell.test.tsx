import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { MainMenu } from './MainMenu'
import { OsuShell } from './OsuShell'

describe('OsuShell and MainMenu', () => {
  it('fans out slanted menu buttons when clicking the S logo and routes each destination', () => {
    const onNavigate = vi.fn()
    render(<MainMenu featuredCourse={null} onNavigate={onNavigate} />)

    const logo = screen.getByTestId('osu-logo-button')
    expect(logo.getAttribute('aria-expanded')).toBe('false')

    fireEvent.click(logo)
    expect(logo.getAttribute('aria-expanded')).toBe('true')

    fireEvent.click(screen.getByTestId('osu-menu-learn'))
    expect(onNavigate).toHaveBeenCalledWith('/library')

    fireEvent.click(screen.getByTestId('osu-menu-community'))
    expect(onNavigate).toHaveBeenCalledWith('/settings/community')

    fireEvent.click(screen.getByTestId('osu-menu-create'))
    expect(onNavigate).toHaveBeenCalledWith('/create')

    fireEvent.click(screen.getByTestId('osu-menu-profile'))
    expect(onNavigate).toHaveBeenCalledWith('/profile')

    fireEvent.click(screen.getByTestId('osu-menu-settings'))
    expect(onNavigate).toHaveBeenCalledWith('/settings')

    // Escape closes the fanned buttons back to the centered logo.
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(logo.getAttribute('aria-expanded')).toBe('false')
  })

  it('shows MainMenu on / and a Back button on sub-screens that returns to /', () => {
    const onNavigate = vi.fn()
    const { rerender } = render(
      <OsuShell path="/" featuredCourse={null} onNavigate={onNavigate}>
        <div data-testid="sub-content">Sub</div>
      </OsuShell>,
    )

    expect(screen.getByTestId('osu-main-menu')).toBeTruthy()
    expect(screen.queryByTestId('osu-shell-back')).toBeNull()

    rerender(
      <OsuShell path="/library" featuredCourse={null} onNavigate={onNavigate}>
        <div data-testid="sub-content">Sub</div>
      </OsuShell>,
    )

    expect(screen.getByTestId('sub-content')).toBeTruthy()
    fireEvent.click(screen.getByTestId('osu-shell-back'))
    expect(onNavigate).toHaveBeenCalledWith('/')
  })
})
