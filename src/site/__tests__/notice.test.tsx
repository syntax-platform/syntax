import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearLogEntries, getLogEntries } from '../core/log'
import { SiteToaster } from '../notice/SiteToaster'
import { dismissNotice, notify } from '../notice/notify'

afterEach(() => {
  act(() => dismissNotice())
  clearLogEntries()
})

describe('Site notices on Sonner (L1)', () => {
  it('shows a notice, writes one structured log line, and closes from its close button', async () => {
    render(<SiteToaster />)
    act(() => {
      notify('Backup downloaded', { source: 'settings' })
    })
    const notice = await screen.findByTestId('site-notice')
    expect(notice.textContent).toContain('Backup downloaded')

    const shown = getLogEntries().filter(e => e.event === 'notice.shown')
    expect(shown).toHaveLength(1)
    expect(shown[0]).toMatchObject({ area: 'notice', level: 'info', message: 'Backup downloaded', data: { source: 'settings' } })

    // The live region is named, so a screen reader hears "Notices".
    expect(document.querySelector('section[aria-label^="Notices"]')).not.toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByText('Backup downloaded')).toBeNull())
  })

  it('runs its one action, logs the press, and a new notice replaces the last one', async () => {
    render(<SiteToaster />)
    const onUndo = vi.fn()
    act(() => {
      notify('Dark mode is on', { action: { label: 'Undo', onPress: onUndo } })
    })
    await screen.findByText('Dark mode is on')

    act(() => {
      notify('Sounds are off', { action: { label: 'Undo', onPress: onUndo } })
    })
    await screen.findByText('Sounds are off')
    await waitFor(() => expect(screen.queryByText('Dark mode is on')).toBeNull())

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(onUndo).toHaveBeenCalledTimes(1)
    const pressed = getLogEntries().find(e => e.event === 'notice.action_pressed')
    expect(pressed?.data).toMatchObject({ message: 'Sounds are off', action: 'Undo' })
  })

  it('updates a notice with the same id in place', async () => {
    render(<SiteToaster />)
    act(() => {
      notify('Turning points didn\'t open', { id: 'lead', testId: 'home-lesson-notice' })
    })
    await screen.findByText("Turning points didn't open")
    act(() => {
      notify('Orbits didn\'t open', { id: 'lead', testId: 'home-lesson-notice' })
    })
    await screen.findByText("Orbits didn't open")
    expect(screen.getAllByTestId('home-lesson-notice')).toHaveLength(1)
  })
})
