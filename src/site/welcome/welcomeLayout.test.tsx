import { act, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DEFAULT_PROFILE_CARD, PROFILE_CARD_KEY, saveProfileCard, tryOnProfileCard, useProfileCard } from '../profile/profileCard'
import { WelcomeLayout } from './WelcomeLayout'

describe('the sign-in screen', () => {
  it('has a way back to the website', () => {
    render(<WelcomeLayout>form</WelcomeLayout>)
    const back = screen.getByTestId('welcome-back')
    expect(back.textContent).toBe('Back to Landing')
    expect(back.getAttribute('href')).toBeTruthy()
  })
})

describe('Edit Profile tries a change on without saving it', () => {
  function Shown() {
    return <p data-testid="banner">{useProfileCard().banner}</p>
  }

  it('shows what is tried on, puts the saved one back, and keeps only what is saved', () => {
    localStorage.removeItem(PROFILE_CARD_KEY)
    render(<Shown />)
    expect(screen.getByTestId('banner').textContent).toBe('blue')
    act(() => tryOnProfileCard({ ...DEFAULT_PROFILE_CARD, banner: 'green' }))
    expect(screen.getByTestId('banner').textContent).toBe('green')
    expect(localStorage.getItem(PROFILE_CARD_KEY)).toBeNull()
    act(() => tryOnProfileCard(null))
    expect(screen.getByTestId('banner').textContent).toBe('blue')
    act(() => {
      saveProfileCard({ ...DEFAULT_PROFILE_CARD, banner: 'rose' })
      tryOnProfileCard(null)
    })
    expect(screen.getByTestId('banner').textContent).toBe('rose')
  })
})
