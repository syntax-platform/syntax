import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { ErrorScreen } from '../components/ErrorScreen'
import { copyText } from '../core/copyText'
import { clearLogEntries, getLogEntries } from '../core/log'

// The previews are served over plain http, where browsers offer no Clipboard
// API. Copy Error used to skip the copy there and still say "Copied".

function useContext(opts: { secure: boolean; writeText?: (text: string) => Promise<void>; execCopy: boolean }) {
  Object.defineProperty(window, 'isSecureContext', { configurable: true, value: opts.secure })
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: opts.writeText ? { writeText: opts.writeText } : undefined,
  })
  const execCommand = vi.fn((command: string) => command === 'copy' && opts.execCopy)
  Object.defineProperty(document, 'execCommand', { configurable: true, value: execCommand })
  return execCommand
}

function renderScreen() {
  render(
    <ErrorScreen
      heading="This screen didn't load"
      error={new Error('Simulated crash on dev')}
      channel="dev"
      primaryLabel="Try Again"
      onPrimary={vi.fn()}
    />,
  )
  return screen.getByTestId('copy-error-button')
}

afterEach(() => {
  cleanup()
  clearLogEntries()
  vi.restoreAllMocks()
})

describe('copyText', () => {
  it('uses the Clipboard API on a secure page', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    const execCommand = useContext({ secure: true, writeText, execCopy: true })
    await expect(copyText('hello', 'test')).resolves.toBe('copied')
    expect(writeText).toHaveBeenCalledWith('hello')
    expect(execCommand).not.toHaveBeenCalled()
  })

  it('copies through a hidden text box on a plain http page, and leaves nothing behind', async () => {
    const execCommand = useContext({ secure: false, execCopy: true })
    await expect(copyText('hello', 'test')).resolves.toBe('copied')
    expect(execCommand).toHaveBeenCalledWith('copy')
    expect(document.querySelector('textarea')).toBeNull()
  })

  it('falls back when the Clipboard API refuses', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('Document is not focused'))
    useContext({ secure: true, writeText, execCopy: true })
    await expect(copyText('hello', 'test')).resolves.toBe('copied')
  })

  it('says it failed, and logs why, when every way is blocked', async () => {
    useContext({ secure: false, execCopy: false })
    await expect(copyText('hello', 'test')).resolves.toBe('failed')
    const entry = getLogEntries().find(e => e.event === 'copy.failed')
    expect(entry?.level).toBe('warn')
    expect(entry?.data).toMatchObject({ secureContext: false, clipboardApi: false })
  })
})

describe('Copy Error on the error screen', () => {
  it('really copies on a plain http page and says Copied', async () => {
    const execCommand = useContext({ secure: false, execCopy: true })
    const button = renderScreen()
    fireEvent.click(button)
    await waitFor(() => expect(button.textContent).toContain('Copied'))
    expect(execCommand).toHaveBeenCalledWith('copy')
    expect(button.getAttribute('data-state')).toBe('copied')
  })

  it('never claims Copied when copying is blocked: it selects the details and says which keys to press', async () => {
    useContext({ secure: false, execCopy: false })
    const button = renderScreen()
    fireEvent.click(button)
    await waitFor(() => expect(button.getAttribute('data-state')).toBe('failed'))
    expect(button.textContent).not.toContain('Copied')
    expect(button.textContent).toMatch(/Press (Ctrl\+C|\u2318C)/)
    const selection = window.getSelection()!
    expect(selection.rangeCount).toBe(1)
    const details = screen.getByLabelText('Error details')
    expect(details.textContent).toContain('Simulated crash on dev')
    expect(selection.getRangeAt(0).commonAncestorContainer).toBe(details)
  })
})
