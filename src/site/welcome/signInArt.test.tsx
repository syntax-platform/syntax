import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PixelStage } from '../pixelCards/stage'
import { DEFAULT_PROFILE_CARD, PROFILE_CARD_KEY, saveProfileCard, tryOnProfileCard, useProfileCard } from '../profile/profileCard'
import { SignInArt } from './SignInArt'
import { renderSignInScene, SIGN_IN_SCENES } from './signInScenes'
import { WelcomeLayout } from './WelcomeLayout'

describe('the sign-in pictures', () => {
  it('draws every picture, light and dark, at many moments, with no empty pixel', () => {
    for (const scene of SIGN_IN_SCENES) {
      for (const dark of [false, true]) {
        const stage = new PixelStage(176, 217)
        for (const t of [0, 2.9]) {
          renderSignInScene(stage, scene.id, t, dark)
          let empty = 0
          for (let i = 3; i < stage.pixels.length; i += 4) if (stage.pixels[i] !== 255) empty++
          expect(empty).toBe(0)
        }
      }
    }
  })

  it('a press shows the next picture, and round again', () => {
    render(<SignInArt dark={false} />)
    const art = screen.getByTestId('sign-in-art')
    expect(art.dataset.shown).toBe('throw')
    const next = screen.getByRole('button', { name: 'Show the Next Picture' })
    fireEvent.click(next)
    expect(art.dataset.shown).toBe('orbit')
    fireEvent.click(next)
    fireEvent.click(next)
    expect(art.dataset.shown).toBe('throw')
  })
})

describe('the sign-in screen', () => {
  it('has a way back to the website', () => {
    render(<WelcomeLayout channelLabel={null}>form</WelcomeLayout>)
    const back = screen.getByTestId('welcome-back')
    expect(back.textContent).toBe('Back to Website')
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
